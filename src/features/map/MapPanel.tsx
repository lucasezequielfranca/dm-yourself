/**
 * Visualizador de múltiplos mapas (incl. mapas regionais entre capítulos) com 5 camadas:
 *  1) Imagem do mapa (Blob do IndexedDB)
 *  2) Fog of War manual (canvas PNG — Apagar / Cobrir Névoa + Undo de até 10 passos)
 *  3) Camada separada de rabiscos S Pen (SVG vetorial normalizado — NÃO afetada pela borracha da névoa!)
 *  4) Marcadores rápidos (porta trancada, armadilha, tesouro, nota) e Régua de distância em metros/pés
 *  5) Pino arrastável de posição do grupo
 *
 * Modos claros: Mover/Zoom (padrão seguro), Apagar Névoa, Cobrir Névoa, Rabiscar, Marcador e Régua.
 * Suporta rejeição de palma ("Só S Pen"), botão lateral/borracha da S Pen e pinça 2 dedos.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CloudFog,
  Crown,
  Eraser,
  Eye,
  Flag,
  Hand,
  ImagePlus,
  KeyRound,
  MapPin,
  Maximize2,
  PenTool,
  RotateCcw,
  Ruler,
  StickyNote,
  Trash2,
  TriangleAlert,
  Undo2,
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

const CORES_CANETA = ['#d4a259', '#e8e4dc', '#c95b5b', '#6c9bd2', '#5f9e7a'] as const
const FOG_COLOR = '#0b0d11'
const MAX_FOG_W = 1024
const MAX_FOG_UNDO = 10
const PADRAO_PX_POR_QUADRADO = 40

const TIPOS_MARCADOR: readonly {
  id: TipoMarcadorMapa
  rotulo: string
  cor: string
  icon: typeof KeyRound
}[] = [
  { id: 'porta_trancada', rotulo: 'Trancada', cor: '#d4a259', icon: KeyRound },
  { id: 'armadilha', rotulo: 'Armadilha', cor: '#c95b5b', icon: TriangleAlert },
  { id: 'tesouro', rotulo: 'Tesouro', cor: '#5f9e7a', icon: Crown },
  { id: 'nota', rotulo: 'Nota', cor: '#6c9bd2', icon: StickyNote },
]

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
    atualizarConfig,
    setToast,
  } = useAppStore()

  const [modo, setModo] = useState<ModoMapa>('mover')
  const [tamanhoPincel, setTamanhoPincel] = useState(44)
  const [corCaneta, setCorCaneta] = useState<string>(CORES_CANETA[0])
  const [espessuraCaneta, setEspessuraCaneta] = useState(0.0045)
  const [borrachaRabisco, setBorrachaRabisco] = useState(false)
  const [confirmacaoNevoa, setConfirmacaoNevoa] = useState<'cobrir' | 'revelar' | null>(null)
  const [tipoMarcador, setTipoMarcador] = useState<TipoMarcadorMapa>('porta_trancada')
  const [rotuloMarcador, setRotuloMarcador] = useState('')
  const [fogUndoQtd, setFogUndoQtd] = useState(0)
  const [regua, setRegua] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null)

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

  // Mapas do capítulo ativo + mapas regionais de outros capítulos da mesma campanha
  const mapasDisponiveis = useMemo(() => {
    const lista: {
      mapa_id: string
      nome: string
      imagem_arquivo: string
      fog_inicial_ativa: boolean
      capituloId: string
      regional: boolean
      px_por_quadrado?: number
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

  const chaveMapa =
    campanha && mapaAtual
      ? mapKey(campanha.id, mapaAtual.capituloId, mapaAtual.mapa_id)
      : null

  const pxPorQuadrado =
    (mapaAtual && progresso?.reguaPxPorMapa?.[mapaAtual.mapa_id]) ??
    mapaAtual?.px_por_quadrado ??
    PADRAO_PX_POR_QUADRADO

  const ajustarTela = useCallback((w: number, h: number) => {
    const vp = viewportRef.current
    if (!vp || w <= 0 || h <= 0) return
    const rect = vp.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const s = Math.min(rect.width / w, rect.height / h) * 0.96
    setScale(Math.max(0.25, Math.min(2.5, s)))
    setTx((rect.width - w * s) / 2)
    setTy((rect.height - h * s) / 2)
  }, [])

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

  const salvarFogAgora = useCallback(async (key: string | null) => {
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
  }, [campanha])

  const agendarSalvarFog = useCallback(() => {
    const key = chaveMapa
    if (!key) return
    if (saveFogTimerRef.current !== null) window.clearTimeout(saveFogTimerRef.current)
    saveFogTimerRef.current = window.setTimeout(() => {
      void salvarFogAgora(key)
    }, 600)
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
      // ignora se canvas ainda não pronto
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

  // Carrega ou inicializa névoa e rabiscos quando o mapa, imagem ou dimensão muda
  useEffect(() => {
    if (!chaveMapa || !mapaAtual || !capituloAtivo || !imgUrl) return
    activeKeyRef.current = chaveMapa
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
          }
          URL.revokeObjectURL(u)
        }
        img.onerror = () => URL.revokeObjectURL(u)
        img.src = u
      } else if (mapaAtual!.fog_inicial_ativa && !isCidadeSegura) {
        ctx.globalCompositeOperation = 'source-over'
        ctx.fillStyle = FOG_COLOR
        ctx.fillRect(0, 0, canvas.width, canvas.height)
      }
    }

    void loadLayers()
    return () => {
      cancelled = true
      if (saveFogTimerRef.current !== null && activeKeyRef.current) {
        void salvarFogAgora(activeKeyRef.current)
      }
    }
  }, [chaveMapa, imgUrl, fogDim.w, fogDim.h, mapaAtual, capituloAtivo, salvarFogAgora])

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
    ajustarTela(nw, nh)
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

  const pintarNevoa = (from: { x: number; y: number } | null, to: { x: number; y: number }, apagar: boolean) => {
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
    const idx = tracos.findIndex((t) =>
      t.pontos.some((p) => Math.hypot(p.x - nx, p.y - ny) < tol)
    )
    if (idx >= 0) {
      void persistirTracos(tracos.filter((_, i) => i !== idx))
    }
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
    const pts = t.pontos.map((p: PontoSPen) => `${(p.x * imgSize.w).toFixed(1)},${(p.y * imgSize.h).toFixed(1)}`).join(' ')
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
      <div className="flex h-full flex-col items-center justify-center p-6 text-center text-sm text-[var(--text-secondary)]">
        <CloudFog className="mb-2 h-10 w-10 text-[var(--text-muted)]" />
        Este capítulo não possui mapas cadastrados.
      </div>
    )
  }

  const pinoPos = progresso.pinosPorMapa[mapaAtual.mapa_id] ?? { x: 0.23, y: 0.69 }
  const marcadores: MarcadorMapa[] = progresso.marcadoresPorMapa?.[mapaAtual.mapa_id] ?? []

  const distPx = regua ? Math.hypot(regua.x2 - regua.x1, regua.y2 - regua.y1) : 0
  const distQuadrados = distPx / pxPorQuadrado
  const distMetros = distQuadrados * 1.5
  const distPes = distQuadrados * 5

  return (
    <div className="flex h-full flex-col bg-[#0b0d11]">
      {/* Barra superior do mapa */}
      <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1.5">
        {mapasDisponiveis.length > 1 && (
          <select
            value={mapaAtual.mapa_id}
            onChange={(e) => void definirMapaAtivo(e.target.value)}
            aria-label="Selecionar mapa"
            className="h-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 text-xs text-[var(--text-primary)]"
          >
            {mapasDisponiveis.map((m) => (
              <option key={m.mapa_id} value={m.mapa_id}>
                {m.regional ? `🗺 ${m.nome} (Regional)` : m.nome}
              </option>
            ))}
          </select>
        )}

        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'mover' as const, rotulo: 'Mover', icon: Hand },
            { id: 'apagar_nevoa' as const, rotulo: 'Apagar', icon: Eraser },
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
                className={`inline-flex min-h-[38px] items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition-colors ${
                  ativo
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{btn.rotulo}</span>
              </button>
            )
          })}
        </div>

        <label
          className={`ml-auto inline-flex min-h-[38px] cursor-pointer items-center gap-1 rounded-lg border px-2 text-[11px] font-medium ${
            campanha.config.modoSPenExclusivo
              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)]/15 text-[var(--accent-blue)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
          }`}
          title="Toque com dedo apenas move/dá zoom; apenas a S Pen desenha ou mexe na névoa"
        >
          <input
            type="checkbox"
            checked={campanha.config.modoSPenExclusivo}
            onChange={(e) => void atualizarConfig({ modoSPenExclusivo: e.target.checked })}
            className="h-3.5 w-3.5 accent-[var(--accent-blue)]"
          />
          S Pen
        </label>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => zoomBotao(0.8)}
            aria-label="Diminuir zoom"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
          >
            <ZoomOut className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => ajustarTela(imgSize.w, imgSize.h)}
            aria-label="Ajustar mapa à tela"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
          >
            <Maximize2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => zoomBotao(1.25)}
            aria-label="Aumentar zoom"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
          >
            <ZoomIn className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Sub-barra Névoa (+ Undo!) */}
      {(modo === 'apagar_nevoa' || modo === 'cobrir_nevoa') && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs">
          <span className="text-[var(--text-secondary)]">Pincel:</span>
          {[24, 52, 92].map((sz, i) => (
            <button
              key={sz}
              type="button"
              onClick={() => setTamanhoPincel(sz)}
              className={`rounded-md border px-2 py-1 ${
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
            className="w-24 accent-[var(--accent-amber)]"
          />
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
          <div className="ml-auto flex items-center gap-1.5">
            {confirmacaoNevoa ? (
              <>
                <span className="text-[var(--accent-amber)]">
                  {confirmacaoNevoa === 'cobrir' ? 'Cobrir tudo?' : 'Revelar tudo?'}
                </span>
                <button
                  type="button"
                  onClick={() => void aplicarAcaoNevoa(confirmacaoNevoa)}
                  className="rounded-md bg-[var(--accent-amber)] px-2 py-1 font-semibold text-[#111318]"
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
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmacaoNevoa('cobrir')}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <CloudFog className="h-3.5 w-3.5" />
                  Cobrir
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmacaoNevoa('revelar')}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] px-2 py-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Eye className="h-3.5 w-3.5" />
                  Revelar
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* Sub-barra Rabiscos S Pen */}
      {modo === 'rabiscar' && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs">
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
                className={`h-7 w-7 rounded-full border-2 ${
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
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 ${
              borrachaRabisco
                ? 'border-[var(--accent-red)] bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" />
            Apagar traço
          </button>
          <div className="ml-auto flex items-center gap-1.5">
            <button
              type="button"
              disabled={tracos.length === 0}
              onClick={() => void persistirTracos(tracos.slice(0, -1))}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2.5 py-1 disabled:opacity-40"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Desfazer
            </button>
            <button
              type="button"
              disabled={tracos.length === 0}
              onClick={() => void persistirTracos([])}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2.5 py-1 text-[var(--accent-red)] disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Limpar
            </button>
          </div>
        </div>
      )}

      {/* Sub-barra Marcadores rápidos */}
      {modo === 'marcador' && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs">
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
            placeholder="Nota curta opcional…"
            className="h-8 min-w-[140px] flex-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
          />
          <span className="text-[10px] text-[var(--text-muted)]">Toque no mapa para marcar</span>
        </div>
      )}

      {/* Sub-barra Régua de distância */}
      {modo === 'regua' && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-1.5 text-xs">
          <span className="text-[var(--text-secondary)]">Arraste no mapa para medir.</span>
          {regua && (
            <span
              data-testid="ruler-readout"
              className="rounded-md bg-[var(--accent-amber-soft)] px-2.5 py-1 font-bold text-[var(--accent-amber)]"
            >
              {distMetros.toFixed(1)} m ({Math.round(distPes)} pés / {distQuadrados.toFixed(1)} q.)
            </span>
          )}
          <label className="ml-auto flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
            px/quadrado:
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

      {/* Viewport interativo */}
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
            <div className="text-sm font-medium text-[var(--text-primary)]">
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
              className="touch-btn rounded-xl bg-[var(--accent-amber)] px-4 text-sm font-semibold text-[#111318]"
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
            className="relative"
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
              className="pointer-events-none absolute inset-0 h-full w-full"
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
                    stroke="#d4a259"
                    strokeWidth={Math.max(2, 3 / scale)}
                    strokeDasharray="8 6"
                  />
                  <circle cx={regua.x1} cy={regua.y1} r={Math.max(4, 6 / scale)} fill="#d4a259" />
                  <circle cx={regua.x2} cy={regua.y2} r={Math.max(4, 6 / scale)} fill="#d4a259" />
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
                    transform: `translate(-50%, -50%) scale(${Math.max(0.75, Math.min(1.6, 1 / scale))})`,
                    borderColor: meta.cor,
                  }}
                  className="absolute flex h-8 w-8 items-center justify-center rounded-full border-2 bg-[#14171f]/95 shadow-lg"
                >
                  <Icon className="h-4 w-4" style={{ color: meta.cor }} />
                </button>
              )
            })}

            {/* 5. Pino arrastável do grupo */}
            <button
              type="button"
              data-testid="map-party-pin"
              aria-label="Pino do grupo (arraste para mover)"
              onPointerDown={(e) => {
                e.stopPropagation()
                pinStartRef.current = true
                viewportRef.current?.setPointerCapture?.(e.pointerId)
              }}
              style={{
                left: `${pinoPos.x * 100}%`,
                top: `${pinoPos.y * 100}%`,
                transform: `translate(-50%, -88%) scale(${Math.max(0.7, Math.min(1.8, 1 / scale))})`,
              }}
              className="absolute flex h-11 w-11 cursor-move items-center justify-center rounded-full border-2 border-white bg-[var(--accent-amber)] text-[#111318] shadow-[0_4px_14px_rgba(0,0,0,0.75)]"
            >
              <MapPin className="h-6 w-6 fill-[#111318]/20" />
            </button>
          </div>
        )}

        <div className="pointer-events-none absolute bottom-2 left-2 flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]/85 px-2.5 py-1 text-[10px] text-[var(--text-secondary)] backdrop-blur">
          <span>
            {mapaAtual.nome} · {Math.round(scale * 100)}%
          </span>
          {tracos.length > 0 && (
            <span className="inline-flex items-center gap-1 text-[var(--accent-amber)]">
              <RotateCcw className="h-2.5 w-2.5" />
              {tracos.length} rabisco(s)
            </span>
          )}
          {marcadores.length > 0 && (
            <span className="text-[var(--accent-blue)]">{marcadores.length} marcador(es)</span>
          )}
        </div>
      </div>
    </div>
  )
}
