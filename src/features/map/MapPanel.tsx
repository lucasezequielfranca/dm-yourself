/**
 * Visualizador tático de mapas (com mapas regionais multi-capítulo), moldura quente e 5 camadas:
 *  1) Imagem do mapa (Blob do IndexedDB)
 *  2) Fog of War manual (canvas PNG — revelação inicial automática, círculo suave, Guia suave, Undo)
 *  3) Rabiscos S Pen independentes (SVG vetorial normalizado)
 *  4) Marcadores rápidos e Régua de distância calibrável (m / pés / q.)
 *  5) Medalhão arrastável do grupo
 *
 * Interface com controles flutuantes limpos (glass-dock inferior + cápsulas superiores compactas).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CloudFog,
  Crosshair,
  Crown,
  Eraser,
  Eye,
  Flag,
  Hand,
  ImagePlus,
  KeyRound,
  Maximize2,
  PenTool,
  RotateCcw,
  Ruler,
  StickyNote,
  SunMedium,
  Trash2,
  TriangleAlert,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import {
  assetKey,
  db,
  mapKey,
  type MarcadorMapa,
  type PontoSPen,
  type TipoMarcadorMapa,
  type TracoSPen,
} from '../../data/db'
import { anexarImagemMapa } from '../../data/pacoteImporter'
import { baseName } from '../../domain/validation/validarPacote'
import { useAppStore } from '../../stores/useAppStore'

type ModoMapa = 'mover' | 'apagar_nevoa' | 'cobrir_nevoa' | 'rabiscar' | 'marcador' | 'regua'

const CORES_CANETA = ['#dca44c', '#f2ece1', '#d05c55', '#6fa0d6', '#64a37b'] as const
const FOG_COLOR = '#0c0b09'
const MAX_FOG_W = 1024
const MAX_FOG_UNDO = 10
const PADRAO_PX_POR_QUADRADO = 40

const TIPOS_MARCADOR: readonly {
  id: TipoMarcadorMapa
  rotulo: string
  cor: string
  icon: typeof KeyRound
}[] = [
  { id: 'porta_trancada', rotulo: 'Trancada', cor: '#dca44c', icon: KeyRound },
  { id: 'armadilha', rotulo: 'Armadilha', cor: '#d05c55', icon: TriangleAlert },
  { id: 'tesouro', rotulo: 'Tesouro', cor: '#64a37b', icon: Crown },
  { id: 'nota', rotulo: 'Nota', cor: '#6fa0d6', icon: StickyNote },
]

function furarCirculoSuave(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  raioPx: number
) {
  const r = Math.max(12, raioPx)
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  const grad = ctx.createRadialGradient(cx, cy, r * 0.78, cx, cy, r)
  grad.addColorStop(0, 'rgba(0,0,0,1)')
  grad.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export function MapPanel() {
  const {
    campanha,
    capitulos,
    capituloAtivo,
    progresso,
    definirMapaAtivo,
    atualizarPinoMapa,
    adicionarMarcadorMapa,
    removerMarcadorMapa,
    definirReguaPx,
    marcarSalaReveladaNoMapa,
    atualizarConfig,
    setToast,
  } = useAppStore()

  const [modo, setModo] = useState<ModoMapa>('mover')
  const [tamanhoPincel, setTamanhoPincel] = useState(52)
  const [corCaneta, setCorCaneta] = useState<string>(CORES_CANETA[0])
  const [espessuraCaneta, setEspessuraCaneta] = useState(0.0045)
  const [borrachaRabisco, setBorrachaRabisco] = useState(false)
  const [confirmacaoNevoa, setConfirmacaoNevoa] = useState<'cobrir' | 'revelar' | null>(null)
  const [tipoMarcador, setTipoMarcador] = useState<TipoMarcadorMapa>('porta_trancada')
  const [rotuloMarcador, setRotuloMarcador] = useState('')
  const [fogUndoQtd, setFogUndoQtd] = useState(0)
  const [regua, setRegua] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)
  const [mostrarGuiaInicial, setMostrarGuiaInicial] = useState(false)
  const [guiaDispensada, setGuiaDispensada] = useState(false)

  const [imgUrl, setImgUrl] = useState<string | null>(null)
  const [imgSize, setImgSize] = useState<{ w: number; h: number }>({ w: 1200, h: 900 })
  const [fogDim, setFogDim] = useState<{ w: number; h: number }>({ w: 1024, h: 768 })
  const [tracos, setTracos] = useState<TracoSPen[]>([])
  const [tracoAtual, setTracoAtual] = useState<TracoSPen | null>(null)
  const [tx, setTx] = useState(0)
  const [ty, setTy] = useState(0)
  const [scale, setScale] = useState(1)
  const [assetVersao, setAssetVersao] = useState(0)

  const viewportRef = useRef<HTMLDivElement | null>(null)
  const fogCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const fogHistoryRef = useRef<ImageData[]>([])
  const fogReadyKeyRef = useRef<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const saveFogTimerRef = useRef<number | null>(null)
  const activeKeyRef = useRef<string | null>(null)
  const lastPtRef = useRef<{ x: number; y: number } | null>(null)
  const drawingRef = useRef(false)
  const eraserOverrideRef = useRef(false)
  const panStartRef = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null)
  const pinStartRef = useRef(false)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchDistRef = useRef<number | null>(null)

  const mapasDisponiveis = useMemo(() => {
    const lista: {
      mapa_id: string
      nome: string
      imagem_arquivo: string
      fog_inicial_ativa: boolean
      capituloId: string
      regional: boolean
      px_por_quadrado?: number
      ponto_inicial?: { x: number; y: number; raio?: number } | null
    }[] = []
    if (capituloAtivo) {
      for (const m of capituloAtivo.pacote.mapas) {
        lista.push({
          ...m,
          capituloId: capituloAtivo.capituloId,
          regional: Boolean(m.mapa_regional),
        })
      }
    }
    for (const cap of capitulos) {
      if (capituloAtivo && cap.capituloId === capituloAtivo.capituloId) continue
      for (const m of cap.pacote.mapas) {
        if (!m.mapa_regional) continue
        if (lista.some((x) => x.mapa_id === m.mapa_id)) continue
        lista.push({ ...m, capituloId: cap.capituloId, regional: true })
      }
    }
    return lista
  }, [capituloAtivo, capitulos])

  const mapaAtual = useMemo(
    () => mapasDisponiveis.find((m) => m.mapa_id === progresso?.mapaAtivoId) ?? mapasDisponiveis[0] ?? null,
    [mapasDisponiveis, progresso?.mapaAtivoId]
  )

  const cartaoAtual = useMemo(
    () => capituloAtivo?.pacote.cartoes.find((c) => c.id === progresso?.salaAtualId) ?? null,
    [capituloAtivo, progresso?.salaAtualId]
  )

  const chaveMapa =
    campanha && mapaAtual
      ? mapKey(campanha.id, mapaAtual.capituloId, mapaAtual.mapa_id)
      : null

  const pxPorQuadrado =
    (mapaAtual && progresso?.reguaPxPorMapa?.[mapaAtual.mapa_id]) ??
    mapaAtual?.px_por_quadrado ??
    PADRAO_PX_POR_QUADRADO

  const posPadraoMapa = useMemo(() => {
    if (cartaoAtual && mapaAtual && cartaoAtual.mapa_id === mapaAtual.mapa_id && cartaoAtual.posicao_mapa) {
      return cartaoAtual.posicao_mapa
    }
    if (mapaAtual?.ponto_inicial) return mapaAtual.ponto_inicial
    return null
  }, [cartaoAtual, mapaAtual])

  const pinoPos = (mapaAtual && progresso?.pinosPorMapa[mapaAtual.mapa_id]) ?? {
    x: posPadraoMapa?.x ?? 0.5,
    y: posPadraoMapa?.y ?? 0.5,
  }

  const ajustarTela = useCallback((w: number, h: number) => {
    const vp = viewportRef.current
    if (!vp || w <= 0 || h <= 0) return
    const rect = vp.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const s = Math.min(rect.width / w, rect.height / h) * 0.92
    setScale(Math.max(0.25, Math.min(2.5, s)))
    setTx((rect.width - w * s) / 2)
    setTy((rect.height - h * s) / 2)
  }, [])

  const focarPonto = useCallback(
    (nx: number, ny: number, raioNorm = 0.12, wO?: number, hO?: number) => {
      const vp = viewportRef.current
      const w = wO ?? imgSize.w
      const h = hO ?? imgSize.h
      if (!vp || w <= 0 || h <= 0) return
      const rect = vp.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      const diamPx = Math.max(120, raioNorm * w * 2)
      const ideal = Math.min(rect.width, rect.height) / (diamPx * 2.05)
      const ns = Math.max(0.55, Math.min(1.7, ideal))
      setScale(ns)
      setTx(rect.width / 2 - nx * w * ns)
      setTy(rect.height / 2 - ny * h * ns)
    },
    [imgSize.w, imgSize.h]
  )

  // Carrega imagem do mapa do IndexedDB
  useEffect(() => {
    let url: string | null = null
    let cancelled = false
    async function load() {
      if (!campanha || !mapaAtual) {
        setImgUrl(null)
        return
      }
      const key = assetKey(campanha.id, mapaAtual.capituloId, baseName(mapaAtual.imagem_arquivo))
      const rec = await db.assets.get(key)
      if (cancelled) return
      if (!rec) {
        setImgUrl(null)
        return
      }
      url = URL.createObjectURL(rec.blob)
      setImgUrl(url)
    }
    void load()
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [campanha, mapaAtual, assetVersao])

  const salvarFogAgora = useCallback(
    async (key: string | null) => {
      const canvas = fogCanvasRef.current
      if (!canvas || !key || !campanha) return
      if (saveFogTimerRef.current !== null) {
        window.clearTimeout(saveFogTimerRef.current)
        saveFogTimerRef.current = null
      }
      const campId = campanha.id
      await new Promise<void>((resolve) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve()
              return
            }
            void db.fog
              .put({
                key,
                campanhaId: campId,
                blob,
                width: canvas.width,
                height: canvas.height,
                updatedAt: Date.now(),
              })
              .then(() => resolve())
          },
          'image/png'
        )
      })
    },
    [campanha]
  )

  const agendarSalvarFog = useCallback(() => {
    const key = chaveMapa
    if (!key) return
    if (saveFogTimerRef.current !== null) window.clearTimeout(saveFogTimerRef.current)
    saveFogTimerRef.current = window.setTimeout(() => {
      void salvarFogAgora(key)
    }, 550)
  }, [chaveMapa, salvarFogAgora])

  const empilharUndoFog = () => {
    const canvas = fogCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height)
      fogHistoryRef.current = [...fogHistoryRef.current.slice(-(MAX_FOG_UNDO - 1)), snap]
      setFogUndoQtd(fogHistoryRef.current.length)
    } catch {
      // ignora se ainda não pronto
    }
  }

  const desfazerFog = async () => {
    const canvas = fogCanvasRef.current
    if (!canvas || fogHistoryRef.current.length === 0) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const snap = fogHistoryRef.current.pop()!
    setFogUndoQtd(fogHistoryRef.current.length)
    ctx.putImageData(snap, 0, 0)
    await salvarFogAgora(chaveMapa)
    setToast('Última alteração na névoa desfeita.')
  }

  const revelarOndeEstou = async () => {
    const canvas = fogCanvasRef.current
    if (!canvas || !mapaAtual) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    empilharUndoFog()
    const raioPx = Math.max(tamanhoPincel * 1.45, canvas.width * 0.11)
    furarCirculoSuave(ctx, pinoPos.x * canvas.width, pinoPos.y * canvas.height, raioPx)
    setMostrarGuiaInicial(false)
    await salvarFogAgora(chaveMapa)
    setToast('Área ao redor do seu grupo revelada.')
  }

  // Carrega ou inicializa névoa e rabiscos quando o mapa, imagem ou dimensão muda
  useEffect(() => {
    if (!chaveMapa || !mapaAtual || !capituloAtivo || !imgUrl) return
    activeKeyRef.current = chaveMapa
    fogReadyKeyRef.current = null
    fogHistoryRef.current = []
    setFogUndoQtd(0)
    setRegua(null)
    let cancelled = false
    const isCidadeSegura = capituloAtivo.pacote.tipo_regiao === 'cidade_segura' && !mapaAtual.regional

    const canvasIni = fogCanvasRef.current
    if (canvasIni) {
      const ctxIni = canvasIni.getContext('2d')
      if (ctxIni) {
        ctxIni.globalCompositeOperation = 'source-over'
        if (mapaAtual.fog_inicial_ativa && !isCidadeSegura) {
          ctxIni.fillStyle = FOG_COLOR
          ctxIni.fillRect(0, 0, canvasIni.width, canvasIni.height)
        } else {
          ctxIni.clearRect(0, 0, canvasIni.width, canvasIni.height)
        }
      }
    }

    async function loadLayers() {
      const [fogRec, doodleRec] = await Promise.all([
        db.fog.get(chaveMapa!),
        db.doodles.get(chaveMapa!),
      ])
      if (cancelled) return
      setTracos(doodleRec?.tracos ?? [])

      const canvas = fogCanvasRef.current
      if (!canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      if (fogRec) {
        const u = URL.createObjectURL(fogRec.blob)
        const img = new Image()
        img.onload = () => {
          if (!cancelled) {
            ctx.globalCompositeOperation = 'source-over'
            ctx.clearRect(0, 0, canvas.width, canvas.height)
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            fogReadyKeyRef.current = chaveMapa
            setMostrarGuiaInicial(false)
          }
          URL.revokeObjectURL(u)
        }
        img.onerror = () => {
          fogReadyKeyRef.current = chaveMapa
          URL.revokeObjectURL(u)
        }
        img.src = u
      } else if (mapaAtual!.fog_inicial_ativa && !isCidadeSegura) {
        ctx.globalCompositeOperation = 'source-over'
        ctx.fillStyle = FOG_COLOR
        ctx.fillRect(0, 0, canvas.width, canvas.height)

        const startPt =
          (cartaoAtual?.mapa_id === mapaAtual!.mapa_id ? cartaoAtual.posicao_mapa : null) ??
          mapaAtual!.ponto_inicial

        if (startPt) {
          const rNorm = startPt.raio ?? 0.12
          furarCirculoSuave(ctx, startPt.x * canvas.width, startPt.y * canvas.height, rNorm * canvas.width)
          fogReadyKeyRef.current = chaveMapa
          setMostrarGuiaInicial(false)
          await salvarFogAgora(chaveMapa)
          const temPinoSalvo = Boolean(progresso?.pinosPorMapa[mapaAtual!.mapa_id])
          if (!temPinoSalvo) {
            void atualizarPinoMapa(mapaAtual!.mapa_id, { x: startPt.x, y: startPt.y })
          }
          if (cartaoAtual?.mapa_id === mapaAtual!.mapa_id) {
            void marcarSalaReveladaNoMapa(cartaoAtual.id)
          }
          focarPonto(startPt.x, startPt.y, rNorm)
        } else {
          fogReadyKeyRef.current = chaveMapa
          setMostrarGuiaInicial(true)
          ajustarTela(imgSize.w, imgSize.h)
        }
      } else {
        fogReadyKeyRef.current = chaveMapa
        setMostrarGuiaInicial(false)
      }
    }

    void loadLayers()
    return () => {
      cancelled = true
      if (saveFogTimerRef.current !== null && activeKeyRef.current) {
        void salvarFogAgora(activeKeyRef.current)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveMapa, imgUrl, fogDim.w, fogDim.h, mapaAtual?.mapa_id, capituloAtivo?.capituloId])

  // Auto-revela círculo suave quando o jogador entra em uma sala com posicao_mapa ainda não revelada
  useEffect(() => {
    if (!cartaoAtual || !mapaAtual || !chaveMapa || !progresso) return
    if (cartaoAtual.mapa_id !== mapaAtual.mapa_id) return
    if (!cartaoAtual.posicao_mapa) return
    if (fogReadyKeyRef.current !== chaveMapa) return
    const jaRevelada = (progresso.salasReveladasNoMapa ?? []).includes(cartaoAtual.id)
    if (jaRevelada) return

    const canvas = fogCanvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return

    const pos = cartaoAtual.posicao_mapa
    const rNorm = pos.raio ?? 0.12
    const isCidadeSegura = capituloAtivo?.pacote.tipo_regiao === 'cidade_segura' && !mapaAtual.regional
    if (mapaAtual.fog_inicial_ativa && !isCidadeSegura) {
      empilharUndoFog()
      furarCirculoSuave(ctx, pos.x * canvas.width, pos.y * canvas.height, rNorm * canvas.width)
      void salvarFogAgora(chaveMapa)
    }
    void marcarSalaReveladaNoMapa(cartaoAtual.id)
    focarPonto(pos.x, pos.y, rNorm)
  }, [
    cartaoAtual,
    mapaAtual,
    chaveMapa,
    progresso,
    capituloAtivo,
    salvarFogAgora,
    marcarSalaReveladaNoMapa,
    focarPonto,
  ])

  const persistirTracos = useCallback(
    async (novos: TracoSPen[]) => {
      if (!chaveMapa || !campanha) return
      setTracos(novos)
      await db.doodles.put({
        key: chaveMapa,
        campanhaId: campanha.id,
        tracos: novos,
        updatedAt: Date.now(),
      })
    },
    [chaveMapa, campanha]
  )

  const handleImgLoad = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const el = e.currentTarget
    const nw = el.naturalWidth || 1200
    const nh = el.naturalHeight || 900
    setImgSize({ w: nw, h: nh })
    const fw = Math.min(MAX_FOG_W, nw)
    const fh = Math.round((nh / nw) * fw)
    setFogDim({ w: fw, h: fh })
    if (posPadraoMapa) {
      focarPonto(posPadraoMapa.x, posPadraoMapa.y, posPadraoMapa.raio ?? 0.12, nw, nh)
    } else {
      ajustarTela(nw, nh)
    }
  }

  const paraMapa = (clientX: number, clientY: number) => {
    const vp = viewportRef.current
    if (!vp) return { x: 0, y: 0, nx: 0, ny: 0 }
    const rect = vp.getBoundingClientRect()
    const x = (clientX - rect.left - tx) / scale
    const y = (clientY - rect.top - ty) / scale
    return {
      x,
      y,
      nx: Math.max(0, Math.min(1, x / imgSize.w)),
      ny: Math.max(0, Math.min(1, y / imgSize.h)),
    }
  }

  const pintarNevoa = (
    from: { x: number; y: number } | null,
    to: { x: number; y: number },
    apagar: boolean
  ) => {
    const canvas = fogCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    const rx = canvas.width / imgSize.w
    const ry = canvas.height / imgSize.h
    ctx.save()
    ctx.globalCompositeOperation = apagar ? 'destination-out' : 'source-over'
    ctx.strokeStyle = apagar ? '#000' : FOG_COLOR
    ctx.fillStyle = apagar ? '#000' : FOG_COLOR
    ctx.lineWidth = tamanhoPincel * rx
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    if (from) {
      ctx.beginPath()
      ctx.moveTo(from.x * rx, from.y * ry)
      ctx.lineTo(to.x * rx, to.y * ry)
      ctx.stroke()
    } else {
      ctx.beginPath()
      ctx.arc(to.x * rx, to.y * ry, (tamanhoPincel * rx) / 2, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  const apagarTracoProximo = (nx: number, ny: number) => {
    const tol = 0.025
    const idx = tracos.findIndex((t) => t.pontos.some((p) => Math.hypot(p.x - nx, p.y - ny) < tol))
    if (idx >= 0) void persistirTracos(tracos.filter((_, i) => i !== idx))
  }

  const deveUsarPan = (e: React.PointerEvent) => {
    if (modo === 'mover') return true
    if (campanha?.config.modoSPenExclusivo && e.pointerType === 'touch') return true
    return false
  }

  const isSPenEraser = (e: React.PointerEvent) =>
    e.pointerType === 'pen' && ((e.buttons & 32) === 32 || e.button === 5)

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinStartRef.current) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    e.currentTarget.setPointerCapture?.(e.pointerId)

    if (pointersRef.current.size === 2) {
      drawingRef.current = false
      setTracoAtual(null)
      panStartRef.current = null
      const pts = Array.from(pointersRef.current.values())
      pinchDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      return
    }

    if (deveUsarPan(e)) {
      panStartRef.current = { x: e.clientX, y: e.clientY, tx, ty }
      return
    }

    const pt = paraMapa(e.clientX, e.clientY)
    eraserOverrideRef.current = isSPenEraser(e)

    if (modo === 'marcador' && mapaAtual) {
      void adicionarMarcadorMapa(mapaAtual.mapa_id, {
        x: pt.nx,
        y: pt.ny,
        tipo: tipoMarcador,
        rotulo: rotuloMarcador.trim() || undefined,
      })
      setRotuloMarcador('')
      setToast('Marcador adicionado ao mapa (toque nele para remover).')
      return
    }

    if (modo === 'regua') {
      drawingRef.current = true
      setRegua({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y })
      return
    }

    drawingRef.current = true
    if (modo === 'apagar_nevoa' || modo === 'cobrir_nevoa') {
      empilharUndoFog()
      const apagar = eraserOverrideRef.current ? modo === 'cobrir_nevoa' : modo === 'apagar_nevoa'
      lastPtRef.current = { x: pt.x, y: pt.y }
      pintarNevoa(null, { x: pt.x, y: pt.y }, apagar)
      agendarSalvarFog()
    } else if (modo === 'rabiscar') {
      if (borrachaRabisco || eraserOverrideRef.current) {
        apagarTracoProximo(pt.nx, pt.ny)
      } else {
        setTracoAtual({
          id: `tr_${Date.now()}`,
          cor: corCaneta,
          largura: espessuraCaneta,
          pontos: [{ x: pt.nx, y: pt.ny, p: e.pressure || 0.5 }],
        })
      }
    }
  }

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinStartRef.current) {
      const pt = paraMapa(e.clientX, e.clientY)
      if (mapaAtual) void atualizarPinoMapa(mapaAtual.mapa_id, { x: pt.nx, y: pt.ny })
      return
    }

    if (pointersRef.current.has(e.pointerId)) {
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    }

    if (pointersRef.current.size === 2 && pinchDistRef.current !== null) {
      const pts = Array.from(pointersRef.current.values())
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      if (dist > 10) {
        const factor = dist / pinchDistRef.current
        const vp = viewportRef.current?.getBoundingClientRect()
        const midX = (pts[0].x + pts[1].x) / 2 - (vp?.left ?? 0)
        const midY = (pts[0].y + pts[1].y) / 2 - (vp?.top ?? 0)
        const newScale = Math.max(0.25, Math.min(4, scale * factor))
        const ratio = newScale / scale
        setTx(midX - (midX - tx) * ratio)
        setTy(midY - (midY - ty) * ratio)
        setScale(newScale)
        pinchDistRef.current = dist
      }
      return
    }

    if (panStartRef.current) {
      setTx(panStartRef.current.tx + (e.clientX - panStartRef.current.x))
      setTy(panStartRef.current.ty + (e.clientY - panStartRef.current.y))
      return
    }

    if (!drawingRef.current) return
    const pt = paraMapa(e.clientX, e.clientY)
    if (modo === 'regua') {
      setRegua((prev) => (prev ? { ...prev, x2: pt.x, y2: pt.y } : null))
    } else if (modo === 'apagar_nevoa' || modo === 'cobrir_nevoa') {
      const apagar = eraserOverrideRef.current ? modo === 'cobrir_nevoa' : modo === 'apagar_nevoa'
      pintarNevoa(lastPtRef.current, { x: pt.x, y: pt.y }, apagar)
      lastPtRef.current = { x: pt.x, y: pt.y }
      agendarSalvarFog()
    } else if (modo === 'rabiscar') {
      if (borrachaRabisco || eraserOverrideRef.current) {
        apagarTracoProximo(pt.nx, pt.ny)
      } else if (tracoAtual) {
        setTracoAtual((prev) =>
          prev
            ? { ...prev, pontos: [...prev.pontos, { x: pt.nx, y: pt.ny, p: e.pressure || 0.5 }] }
            : null
        )
      }
    }
  }

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size < 2) pinchDistRef.current = null
    panStartRef.current = null
    pinStartRef.current = false
    lastPtRef.current = null
    eraserOverrideRef.current = false

    if (drawingRef.current) {
      drawingRef.current = false
      if (modo === 'rabiscar' && tracoAtual && tracoAtual.pontos.length > 0) {
        const final = tracoAtual
        setTracoAtual(null)
        void persistirTracos([...tracos, final])
      }
    }
  }

  const zoomBotao = (fator: number) => {
    const vp = viewportRef.current?.getBoundingClientRect()
    const cx = (vp?.width ?? 400) / 2
    const cy = (vp?.height ?? 300) / 2
    const ns = Math.max(0.25, Math.min(4, scale * fator))
    const r = ns / scale
    setTx(cx - (cx - tx) * r)
    setTy(cy - (cy - ty) * r)
    setScale(ns)
  }

  const aplicarAcaoNevoa = async (acao: 'cobrir' | 'revelar') => {
    const canvas = fogCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    empilharUndoFog()
    ctx.globalCompositeOperation = 'source-over'
    if (acao === 'cobrir') {
      ctx.fillStyle = FOG_COLOR
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height)
    }
    setConfirmacaoNevoa(null)
    await salvarFogAgora(chaveMapa)
    setToast(acao === 'cobrir' ? 'Névoa restaurada em todo o mapa.' : 'Névoa removida de todo o mapa.')
  }

  const handleUploadImagem = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !campanha || !mapaAtual) return
    await anexarImagemMapa(campanha.id, mapaAtual.capituloId, mapaAtual.imagem_arquivo, file)
    setAssetVersao((v) => v + 1)
    setToast('Imagem do mapa anexada.')
  }

  const renderPolyline = (t: TracoSPen) => {
    if (t.pontos.length === 1) {
      const p = t.pontos[0]
      return (
        <circle
          key={t.id}
          cx={p.x * imgSize.w}
          cy={p.y * imgSize.h}
          r={Math.max(2, (t.largura * imgSize.w) / 2)}
          fill={t.cor}
        />
      )
    }
    const pts = t.pontos
      .map((p: PontoSPen) => `${(p.x * imgSize.w).toFixed(1)},${(p.y * imgSize.h).toFixed(1)}`)
      .join(' ')
    return (
      <polyline
        key={t.id}
        points={pts}
        fill="none"
        stroke={t.cor}
        strokeWidth={Math.max(1.5, t.largura * imgSize.w)}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )
  }

  if (!campanha || !capituloAtivo || !progresso) return null

  if (!mapaAtual) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#0b0a08] p-6 text-center text-sm text-[var(--text-secondary)]">
        <CloudFog className="mb-2 h-10 w-10 text-[var(--text-muted)]" />
        Este capítulo não possui mapas cadastrados.
      </div>
    )
  }

  const marcadores: MarcadorMapa[] = progresso.marcadoresPorMapa?.[mapaAtual.mapa_id] ?? []
  const guiaSuaveAtiva = Boolean(campanha.config.nevoaGuiaSuave)

  const distPx = regua ? Math.hypot(regua.x2 - regua.x1, regua.y2 - regua.y1) : 0
  const distQuadrados = distPx / pxPorQuadrado
  const distMetros = distQuadrados * 1.5
  const distPes = distQuadrados * 5

  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-[#0b0a08]">
      {/* Viewport interativo preenchendo 100% */}
      <div
        ref={viewportRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={(e) => zoomBotao(e.deltaY < 0 ? 1.12 : 0.89)}
        className={`no-select relative flex-1 overflow-hidden touch-none ${
          modo === 'mover' ? 'cursor-grab active:cursor-grabbing' : 'cursor-crosshair'
        }`}
      >
        {!imgUrl ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
            <ImagePlus className="h-10 w-10 text-[var(--text-muted)]" />
            <div className="folio-title text-base font-semibold text-[var(--text-primary)]">
              Imagem do mapa "{mapaAtual.nome}" não encontrada
            </div>
            <p className="max-w-xs text-xs text-[var(--text-secondary)]">
              Anexe o arquivo de imagem localmente ({baseName(mapaAtual.imagem_arquivo)}).
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleUploadImagem}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#11100d]"
            >
              Anexar imagem do mapa
            </button>
          </div>
        ) : (
          <div
            style={{
              width: imgSize.w,
              height: imgSize.h,
              transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
              transformOrigin: '0 0',
            }}
            className="relative bg-[#14120f] shadow-[0_16px_48px_rgba(0,0,0,0.85)] ring-1 ring-[#3d352a]"
          >
            {/* 1. Imagem */}
            <img
              src={imgUrl}
              alt={mapaAtual.nome}
              draggable={false}
              onLoad={handleImgLoad}
              className="pointer-events-none block h-full w-full select-none"
            />

            {/* 2. Fog of War manual (PNG) */}
            <canvas
              ref={fogCanvasRef}
              width={fogDim.w}
              height={fogDim.h}
              data-testid="map-fog-canvas"
              style={{ opacity: guiaSuaveAtiva ? 0.86 : 1 }}
              className="pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-200"
            />

            {/* 3. Rabiscos S Pen independentes (SVG) */}
            <svg
              viewBox={`0 0 ${imgSize.w} ${imgSize.h}`}
              data-testid="map-doodle-svg"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              {tracos.map(renderPolyline)}
              {tracoAtual && renderPolyline(tracoAtual)}
              {regua && (
                <g>
                  <line
                    x1={regua.x1}
                    y1={regua.y1}
                    x2={regua.x2}
                    y2={regua.y2}
                    stroke="#dca44c"
                    strokeWidth={Math.max(2, 3 / scale)}
                    strokeDasharray="8 6"
                  />
                  <circle cx={regua.x1} cy={regua.y1} r={Math.max(4, 6 / scale)} fill="#dca44c" />
                  <circle cx={regua.x2} cy={regua.y2} r={Math.max(4, 6 / scale)} fill="#dca44c" />
                </g>
              )}
            </svg>

            {/* 4. Marcadores rápidos */}
            {marcadores.map((mk) => {
              const meta = TIPOS_MARCADOR.find((t) => t.id === mk.tipo) ?? TIPOS_MARCADOR[3]
              const Icon = meta.icon
              return (
                <button
                  key={mk.id}
                  type="button"
                  data-testid="map-marker"
                  onPointerDown={(e) => {
                    e.stopPropagation()
                    void removerMarcadorMapa(mapaAtual.mapa_id, mk.id)
                    setToast(`Marcador "${mk.rotulo || meta.rotulo}" removido.`)
                  }}
                  title={`${mk.rotulo || meta.rotulo} (toque para remover)`}
                  style={{
                    left: `${mk.x * 100}%`,
                    top: `${mk.y * 100}%`,
                    transform: `translate(-50%, -50%) scale(${Math.max(0.75, Math.min(1.45, 1 / scale))})`,
                    borderColor: meta.cor,
                  }}
                  className="absolute flex h-8 w-8 items-center justify-center rounded-full border-2 bg-[#171512]/95 shadow-lg"
                >
                  <Icon className="h-4 w-4" style={{ color: meta.cor }} />
                </button>
              )
            })}

            {/* 5. Medalhão arrastável do grupo */}
            <button
              type="button"
              data-testid="map-party-pin"
              aria-label="Pino do grupo (arraste para mover)"
              title="Arraste para posicionar o grupo"
              onPointerDown={(e) => {
                e.stopPropagation()
                pinStartRef.current = true
                viewportRef.current?.setPointerCapture?.(e.pointerId)
              }}
              style={{
                left: `${pinoPos.x * 100}%`,
                top: `${pinoPos.y * 100}%`,
                transform: `translate(-50%, -50%) scale(${Math.max(0.8, Math.min(1.25, 1 / scale))})`,
              }}
              className="absolute flex h-9 w-9 cursor-move items-center justify-center rounded-full border-2 border-[#f2ece1] bg-[var(--accent-amber)] text-[#11100d] shadow-[0_0_0_4px_rgba(220,164,76,0.28),0_6px_16px_rgba(0,0,0,0.85)]"
            >
              <Crosshair className="h-4 w-4 stroke-[2.4]" />
            </button>
          </div>
        )}
      </div>

      {/* Cápsula flutuante superior esquerda: nome/seletor de mapa + zoom */}
      <div className="glass-dock pointer-events-auto absolute top-3 left-3 z-10 flex items-center gap-2 rounded-xl border border-[var(--border-strong)] px-2.5 py-1.5 text-xs shadow-lg">
        {mapasDisponiveis.length > 1 ? (
          <select
            value={mapaAtual.mapa_id}
            onChange={(e) => void definirMapaAtivo(e.target.value)}
            aria-label="Selecionar mapa"
            className="bg-transparent font-medium text-[var(--text-primary)] focus:outline-none"
          >
            {mapasDisponiveis.map((m) => (
              <option key={m.mapa_id} value={m.mapa_id} className="bg-[var(--bg-surface)]">
                {m.regional ? `${m.nome} (Regional)` : m.nome}
              </option>
            ))}
          </select>
        ) : (
          <span className="font-medium text-[var(--text-primary)]">{mapaAtual.nome}</span>
        )}
        <span className="tabular-nums text-[11px] text-[var(--text-muted)]">
          {Math.round(scale * 100)}%
        </span>
        {tracos.length > 0 && (
          <span className="hidden items-center gap-1 text-[10px] text-[var(--accent-amber)] sm:inline-flex">
            <RotateCcw className="h-2.5 w-2.5" />
            {tracos.length}
          </span>
        )}
        {marcadores.length > 0 && (
          <span className="hidden text-[10px] text-[var(--accent-blue)] sm:inline">
            {marcadores.length} marc.
          </span>
        )}
      </div>

      {/* Cápsula flutuante superior direita: centralizar, liberar círculo, zoom */}
      <div className="glass-dock pointer-events-auto absolute top-3 right-3 z-10 flex items-center gap-0.5 rounded-xl border border-[var(--border-strong)] p-1 shadow-lg">
        <button
          type="button"
          data-testid="center-on-pin-btn"
          onClick={() => focarPonto(pinoPos.x, pinoPos.y, posPadraoMapa?.raio ?? 0.12)}
          aria-label="Centralizar na minha sala"
          title="Centralizar no grupo"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--accent-amber)] hover:bg-[var(--bg-elevated)]"
        >
          <Crosshair className="h-4 w-4" />
        </button>
        <button
          type="button"
          data-testid="reveal-at-pin-btn"
          onClick={() => void revelarOndeEstou()}
          aria-label="Liberar círculo onde estou"
          title="Liberar círculo onde estou"
          className="flex h-8 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]"
        >
          <SunMedium className="h-4 w-4 text-[var(--accent-amber)]" />
          <span className="hidden sm:inline">Liberar sala</span>
        </button>
        <span className="mx-0.5 h-5 w-px bg-[var(--border-subtle)]" />
        <button
          type="button"
          onClick={() => zoomBotao(0.8)}
          aria-label="Diminuir zoom"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          <ZoomOut className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => ajustarTela(imgSize.w, imgSize.h)}
          aria-label="Ajustar mapa à tela"
          title="Ver mapa inteiro"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => zoomBotao(1.25)}
          aria-label="Aumentar zoom"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          <ZoomIn className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Dica discreta caso o mapa importado não tenha ponto_inicial */}
      {mostrarGuiaInicial && !guiaDispensada && (
        <div className="glass-dock pointer-events-auto absolute top-16 left-1/2 z-10 flex max-w-[92%] -translate-x-1/2 items-center gap-2 rounded-xl border border-[var(--accent-amber)]/45 px-3 py-2 text-[11px] text-[var(--text-primary)] shadow-lg">
          <span>
            Mapa sem ponto inicial definido: ative <strong>Guia suave</strong> (em Revelar), arraste o pino até a entrada e toque em <strong>Liberar sala</strong>.
          </span>
          <button
            type="button"
            onClick={() => setGuiaDispensada(true)}
            aria-label="Fechar dica"
            className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Dock flutuante inferior + sub-barra contextual */}
      <div className="pointer-events-none absolute right-3 bottom-3 left-3 z-10 flex flex-col items-center gap-2">
        {/* Sub-barra Névoa */}
        {(modo === 'apagar_nevoa' || modo === 'cobrir_nevoa') && (
          <div className="glass-dock pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] px-3 py-2 text-xs shadow-xl">
            <div className="flex items-center gap-1">
              {[24, 52, 92].map((sz, i) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setTamanhoPincel(sz)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                    tamanhoPincel === sz
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  {['P', 'M', 'G'][i]}
                </button>
              ))}
              <input
                type="range"
                min={12}
                max={160}
                value={tamanhoPincel}
                onChange={(e) => setTamanhoPincel(parseInt(e.target.value, 10))}
                aria-label="Tamanho do pincel"
                className="w-20 accent-[var(--accent-amber)]"
              />
            </div>

            <button
              type="button"
              disabled={fogUndoQtd === 0}
              onClick={() => void desfazerFog()}
              data-testid="fog-undo-btn"
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] px-2 py-1 text-[var(--text-primary)] disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Desfazer ({fogUndoQtd})
            </button>

            <button
              type="button"
              data-testid="fog-guide-toggle"
              onClick={() => void atualizarConfig({ nevoaGuiaSuave: !guiaSuaveAtiva })}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 ${
                guiaSuaveAtiva
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
              title="Permite enxergar suavemente o contorno das paredes sob a névoa (86%)"
            >
              <Eye className="h-3.5 w-3.5" />
              Guia suave
            </button>

            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={campanha.config.modoSPenExclusivo}
                onChange={(e) => void atualizarConfig({ modoSPenExclusivo: e.target.checked })}
                className="h-3 w-3 accent-[var(--accent-blue)]"
              />
              Só S Pen
            </label>

            {confirmacaoNevoa ? (
              <div className="flex items-center gap-1">
                <span className="text-[var(--accent-amber)]">
                  {confirmacaoNevoa === 'cobrir' ? 'Cobrir?' : 'Revelar tudo?'}
                </span>
                <button
                  type="button"
                  onClick={() => void aplicarAcaoNevoa(confirmacaoNevoa)}
                  className="rounded-md bg-[var(--accent-amber)] px-2 py-1 font-semibold text-[#11100d]"
                >
                  Sim
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmacaoNevoa(null)}
                  className="rounded-md border border-[var(--border-strong)] px-2 py-1"
                >
                  Não
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setConfirmacaoNevoa('cobrir')}
                  className="rounded-md border border-[var(--border-strong)] px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Cobrir tudo
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmacaoNevoa('revelar')}
                  className="rounded-md border border-[var(--border-strong)] px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  Revelar tudo
                </button>
              </div>
            )}
          </div>
        )}

        {/* Sub-barra Rabiscos */}
        {modo === 'rabiscar' && (
          <div className="glass-dock pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] px-3 py-2 text-xs shadow-xl">
            <div className="flex items-center gap-1.5">
              {CORES_CANETA.map((cor) => (
                <button
                  key={cor}
                  type="button"
                  aria-label={`Cor ${cor}`}
                  onClick={() => {
                    setBorrachaRabisco(false)
                    setCorCaneta(cor)
                  }}
                  className={`h-6 w-6 rounded-full border-2 ${
                    !borrachaRabisco && corCaneta === cor ? 'scale-110 border-white' : 'border-transparent'
                  }`}
                  style={{ backgroundColor: cor }}
                />
              ))}
            </div>
            <select
              value={espessuraCaneta}
              onChange={(e) => setEspessuraCaneta(parseFloat(e.target.value))}
              aria-label="Espessura da caneta"
              className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1"
            >
              <option value={0.0025}>Fina</option>
              <option value={0.0045}>Média</option>
              <option value={0.008}>Grossa</option>
            </select>
            <button
              type="button"
              onClick={() => setBorrachaRabisco((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 ${
                borrachaRabisco
                  ? 'border-[var(--accent-red)] bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              <Eraser className="h-3.5 w-3.5" />
              Apagar
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={campanha.config.modoSPenExclusivo}
                onChange={(e) => void atualizarConfig({ modoSPenExclusivo: e.target.checked })}
                className="h-3 w-3 accent-[var(--accent-blue)]"
              />
              Só S Pen
            </label>
            <button
              type="button"
              disabled={tracos.length === 0}
              onClick={() => void persistirTracos(tracos.slice(0, -1))}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Desfazer
            </button>
            <button
              type="button"
              disabled={tracos.length === 0}
              onClick={() => void persistirTracos([])}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[var(--accent-red)] disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar
            </button>
          </div>
        )}

        {/* Sub-barra Marcadores */}
        {modo === 'marcador' && (
          <div className="glass-dock pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-1.5 rounded-xl border border-[var(--border-strong)] px-3 py-2 text-xs shadow-xl">
            {TIPOS_MARCADOR.map((tm) => {
              const Icon = tm.icon
              const ativo = tipoMarcador === tm.id
              return (
                <button
                  key={tm.id}
                  type="button"
                  onClick={() => setTipoMarcador(tm.id)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 ${
                    ativo
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--text-primary)]'
                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" style={{ color: tm.cor }} />
                  {tm.rotulo}
                </button>
              )
            })}
            <input
              value={rotuloMarcador}
              onChange={(e) => setRotuloMarcador(e.target.value)}
              placeholder="Nota curta…"
              className="h-7 w-28 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
            />
          </div>
        )}

        {/* Sub-barra Régua */}
        {modo === 'regua' && (
          <div className="glass-dock pointer-events-auto flex max-w-full flex-wrap items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] px-3 py-2 text-xs shadow-xl">
            {regua ? (
              <span
                data-testid="ruler-readout"
                className="tabular-nums rounded-md bg-[var(--accent-amber-soft)] px-2.5 py-1 font-bold text-[var(--accent-amber)]"
              >
                {distMetros.toFixed(1)} m ({Math.round(distPes)} pés / {distQuadrados.toFixed(1)} q.)
              </span>
            ) : (
              <span className="text-[var(--text-secondary)]">Arraste para medir distância</span>
            )}
            <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
              px/q.:
              <input
                type="number"
                min={8}
                max={400}
                value={pxPorQuadrado}
                onChange={(e) => {
                  const v = parseInt(e.target.value, 10)
                  if (!Number.isNaN(v) && v >= 8) void definirReguaPx(mapaAtual.mapa_id, v)
                }}
                className="h-7 w-14 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] text-center"
              />
            </label>
          </div>
        )}

        {/* Barra principal de ferramentas (glass dock) */}
        <div className="glass-dock pointer-events-auto flex items-center gap-1 rounded-2xl border border-[var(--border-strong)] p-1.5 shadow-[0_12px_36px_rgba(0,0,0,0.85)]">
          {[
            { id: 'mover' as const, rotulo: 'Mover', icon: Hand },
            { id: 'apagar_nevoa' as const, rotulo: 'Revelar', icon: Eraser },
            { id: 'cobrir_nevoa' as const, rotulo: 'Cobrir', icon: CloudFog },
            { id: 'rabiscar' as const, rotulo: 'Rabiscar', icon: PenTool },
            { id: 'marcador' as const, rotulo: 'Marcar', icon: Flag },
            { id: 'regua' as const, rotulo: 'Régua', icon: Ruler },
          ].map((btn) => {
            const Icon = btn.icon
            const ativo = modo === btn.id
            return (
              <button
                key={btn.id}
                type="button"
                onClick={() => {
                  setModo(btn.id)
                  if (btn.id !== 'regua') setRegua(null)
                }}
                data-testid={`map-mode-${btn.id}`}
                title={btn.rotulo}
                className={`flex min-h-[42px] items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium transition-colors ${
                  ativo
                    ? 'bg-[var(--accent-amber)] text-[#11100d] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="hidden lg:inline">{btn.rotulo}</span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}
