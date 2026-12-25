/**
 * Leitor de PDF em tela cheia com tarjas pretas anti-spoiler clicáveis.
 * Suporta 1 página ou 2 páginas (livro aberto), pinch-to-zoom, swipe lateral,
 * modo Zen (esconde barras), Undo imediato, desenho de novas tarjas e export/import de progresso.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import type { PDFDocumentProxy } from 'pdfjs-dist'
import {
  ArrowLeft,
  BookOpen,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  EyeOff,
  List,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Settings,
  SquarePlus,
  Undo2,
  Upload,
  ZoomIn,
} from 'lucide-react'
import { getPdfJs } from '../../services/pdfClient'
import { useWakeLock } from '../../services/wakeLock'
import { exportarArquivoZip } from '../../services/fileExport'
import {
  exportarPacoteEditadoZip,
  exportarProgressoJson,
  importarProgressoJson,
} from '../../data/bookImporter'
import {
  contarProgressoLivro,
  tarjasDaPagina,
} from '../../domain/tarjasSchema'
import { useReaderStore } from '../../stores/useReaderStore'
import { Drawer, Modal } from '../../ui/Overlay'
import { PdfPageView } from './PdfPageView'

export function ReaderPage() {
  const {
    livroAtivo,
    progresso,
    prefs,
    ultimaAcao,
    toast,
    fecharLivro,
    irParaPagina,
    limparTarja,
    cobrirTarja,
    desfazerUltimaAcao,
    adicionarTarjaCustom,
    removerTarja,
    resetarPagina,
    resetarLivro,
    atualizarPrefs,
    recarregarLivroAtivo,
    setToast,
  } = useReaderStore()

  const viewportRef = useRef<HTMLDivElement | null>(null)
  const progImportRef = useRef<HTMLInputElement | null>(null)
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map())
  const pinchStartRef = useRef<{ dist: number; zoom: number } | null>(null)
  const swipeStartRef = useRef<{ x: number; y: number; t: number } | null>(null)

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null)
  const [erroPdf, setErroPdf] = useState<string | null>(null)
  const [vpSize, setVpSize] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  })
  const [pageAspect, setPageAspect] = useState(595.3 / 793.7)
  const [zoom, setZoom] = useState(1)
  const [hudVisivel, setHudVisivel] = useState(true)
  const [mostrarLimpas, setMostrarLimpas] = useState(false)
  const [modoDesenhar, setModoDesenhar] = useState(false)
  const [sumarioOpen, setSumarioOpen] = useState(false)
  const [opcoesOpen, setOpcoesOpen] = useState(false)
  const [confirmResetLivro, setConfirmResetLivro] = useState(false)
  const [draftTarja, setDraftTarja] = useState<{
    pagina: number
    x: number
    y: number
    w: number
    h: number
  } | null>(null)
  const [draftLabel, setDraftLabel] = useState('')

  useWakeLock(prefs.manterTelaAcesa)

  // Medir área útil do leitor
  useEffect(() => {
    const el = viewportRef.current
    if (!el) return
    const update = () => {
      const r = el.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setVpSize({ w: r.width, h: r.height })
    }
    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const livroBlob = livroAtivo?.pdfBlob ?? null

  // Carregar PDF no PDF.js
  useEffect(() => {
    if (!livroBlob) return
    let cancelled = false
    let loadingTask: ReturnType<ReturnType<typeof getPdfJs>['getDocument']> | null = null
    setPdfDoc(null)
    setErroPdf(null)

    async function load(blob: Blob) {
      try {
        const buf = await blob.arrayBuffer()
        if (cancelled) return
        const lib = getPdfJs()
        loadingTask = lib.getDocument({ data: new Uint8Array(buf) })
        const doc = await loadingTask.promise
        if (cancelled) {
          await loadingTask.destroy()
          return
        }
        try {
          const p1 = await doc.getPage(1)
          const vp = p1.getViewport({ scale: 1 })
          if (vp.height > 0 && !cancelled) setPageAspect(vp.width / vp.height)
          p1.cleanup()
        } catch {
          // mantém aspect padrão
        }
        setPdfDoc(doc)
      } catch {
        if (!cancelled) {
          setErroPdf('Não foi possível renderizar este PDF neste dispositivo.')
        }
      }
    }

    void load(livroBlob)
    return () => {
      cancelled = true
      if (loadingTask) void loadingTask.destroy()
    }
  }, [livroBlob])

  // Botão Voltar do Android
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const subPromise = CapApp.addListener('backButton', () => {
      if (draftTarja) { setDraftTarja(null); return }
      if (confirmResetLivro) { setConfirmResetLivro(false); return }
      if (sumarioOpen) { setSumarioOpen(false); return }
      if (opcoesOpen) { setOpcoesOpen(false); return }
      if (modoDesenhar) { setModoDesenhar(false); return }
      if (!hudVisivel) { setHudVisivel(true); return }
      fecharLivro()
    })
    return () => {
      void subPromise.then((h) => h.remove())
    }
  }, [draftTarja, confirmResetLivro, sumarioOpen, opcoesOpen, modoDesenhar, hudVisivel, fecharLivro])

  const paginaAtual = progresso?.paginaAtual ?? 1
  const totalPaginas = livroAtivo?.totalPaginas ?? 1
  const podeSpread = vpSize.w >= 900
  const emSpread = podeSpread && prefs.layoutSpread && totalPaginas > 1

  // Pares de páginas em modo livro aberto: p.1 sozinha (capa), depois 2-3, 4-5, ...
  const paginasVisiveis = useMemo(() => {
    if (!emSpread) return [paginaAtual]
    if (paginaAtual === 1) return [1]
    const esq = paginaAtual % 2 === 0 ? paginaAtual : paginaAtual - 1
    const dir = esq + 1
    return dir <= totalPaginas ? [esq, dir] : [esq]
  }, [emSpread, paginaAtual, totalPaginas])

  const passoPagina = (dir: -1 | 1) => {
    if (!emSpread) {
      void irParaPagina(paginaAtual + dir)
      return
    }
    if (dir === 1) {
      const ultima = paginasVisiveis[paginasVisiveis.length - 1]
      if (ultima < totalPaginas) void irParaPagina(ultima + 1)
    } else {
      const primeira = paginasVisiveis[0]
      if (primeira <= 2) void irParaPagina(1)
      else void irParaPagina(primeira - 2)
    }
  }

  // Atalhos de teclado (desktop / teclado bluetooth)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA') return
      if (e.key === 'ArrowRight') passoPagina(1)
      else if (e.key === 'ArrowLeft') passoPagina(-1)
      else if (e.key.toLowerCase() === 'z') setHudVisivel((v) => !v)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!livroAtivo || !progresso) return null

  const limpasSet = new Set(progresso.tarjasLimpas)
  const stats = contarProgressoLivro(
    livroAtivo.tarjas,
    progresso.tarjasCustom,
    progresso.tarjasRemovidasIds,
    progresso.tarjasLimpas
  )

  const tarjasVisiveis = paginasVisiveis.flatMap((p) =>
    tarjasDaPagina(livroAtivo.tarjas, progresso.tarjasCustom, progresso.tarjasRemovidasIds, p)
  )
  const ocultasNaVista = tarjasVisiveis.filter((t) => !limpasSet.has(t.id)).length

  // Calcula largura ideal para caber 100% da página na tela (com margem confortável)
  const padX = hudVisivel ? 20 : 8
  const padY = hudVisivel ? 112 : 14
  const availW = Math.max(240, vpSize.w - padX * 2)
  const availH = Math.max(240, vpSize.h - padY)
  const qtdLadoALado = paginasVisiveis.length
  const gapPx = qtdLadoALado > 1 ? 14 : 0
  const maxWByWidth = (availW - gapPx) / qtdLadoALado
  const maxWByHeight = availH * pageAspect
  const basePageWidth = Math.max(180, Math.min(maxWByWidth, maxWByHeight))
  const targetPageWidth = basePageWidth * zoom

  // Gestos de pinch-zoom e swipe horizontal (quando zoom ≈ 1)
  const onViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (modoDesenhar) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointersRef.current.size === 2) {
      const pts = Array.from(pointersRef.current.values())
      pinchStartRef.current = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        zoom,
      }
      swipeStartRef.current = null
      return
    }
    if (pointersRef.current.size === 1 && zoom <= 1.05) {
      swipeStartRef.current = { x: e.clientX, y: e.clientY, t: Date.now() }
    }
  }

  const onViewportPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointersRef.current.has(e.pointerId)) return
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (pointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(pointersRef.current.values())
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y)
      if (pinchStartRef.current.dist > 15) {
        const next = pinchStartRef.current.zoom * (dist / pinchStartRef.current.dist)
        setZoom(Math.max(0.7, Math.min(3.0, Number(next.toFixed(2)))))
      }
    }
  }

  const onViewportPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pointersRef.current.delete(e.pointerId)
    if (pointersRef.current.size < 2) pinchStartRef.current = null
    if (swipeStartRef.current && pointersRef.current.size === 0 && zoom <= 1.05) {
      const dx = e.clientX - swipeStartRef.current.x
      const dy = e.clientY - swipeStartRef.current.y
      const dt = Date.now() - swipeStartRef.current.t
      if (dt < 450 && Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) {
        if (dx < 0) passoPagina(1)
        else passoPagina(-1)
      }
    }
    swipeStartRef.current = null
  }

  const salvarNovaTarja = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!draftTarja) return
    await adicionarTarjaCustom({
      ...draftTarja,
      label: draftLabel.trim() || 'Spoiler oculto',
    })
    setDraftTarja(null)
    setDraftLabel('')
    setModoDesenhar(false)
  }

  const handleExportarProgresso = async () => {
    try {
      const blob = await exportarProgressoJson(livroAtivo.id)
      const nome = `${livroAtivo.id}-progresso.json`
      await exportarArquivoZip(blob, nome)
      setToast('Progresso exportado.')
    } catch {
      setToast('Falha ao exportar progresso.')
    }
  }

  const handleImportarProgresso = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const txt = await file.text()
    const res = await importarProgressoJson(livroAtivo.id, txt)
    if (res.ok) {
      await recarregarLivroAtivo()
      setToast('Progresso restaurado com sucesso!')
    } else {
      setToast(res.erro ?? 'Falha ao importar progresso.')
    }
  }

  const handleExportarZip = async () => {
    try {
      setToast('Preparando arquivo .zip…')
      const blob = await exportarPacoteEditadoZip(livroAtivo.id)
      await exportarArquivoZip(blob, `${livroAtivo.id}_tarjado.zip`)
      setToast('Pacote .zip exportado.')
    } catch {
      setToast('Falha ao exportar pacote .zip.')
    }
  }

  const rotuloPaginas =
    paginasVisiveis.length === 2
      ? `Págs. ${paginasVisiveis[0]}–${paginasVisiveis[1]} / ${totalPaginas}`
      : `Pág. ${paginasVisiveis[0]} / ${totalPaginas}`

  return (
    <div className="relative flex h-full w-full flex-col overflow-hidden bg-[var(--bg-desk)]">
      {/* Barra superior translúcida (oculta no modo Zen) */}
      {hudVisivel ? (
        <header className="glass-bar z-30 flex h-12 shrink-0 items-center gap-1.5 border-b border-[var(--border-subtle)] px-2 sm:px-3">
          <button
            type="button"
            onClick={fecharLivro}
            aria-label="Voltar para biblioteca"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="min-w-0 flex-1 pr-1">
            <h1 className="folio-title truncate text-sm font-semibold leading-tight text-[var(--text-primary)]">
              {livroAtivo.titulo}
            </h1>
          </div>

          {livroAtivo.sumario.length > 0 && (
            <button
              type="button"
              data-testid="open-toc-btn"
              onClick={() => setSumarioOpen(true)}
              className="flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              title="Sumário"
            >
              <List className="h-4 w-4 text-[var(--accent-amber)]" />
              <span className="hidden md:inline">Sumário</span>
            </button>
          )}

          {podeSpread && totalPaginas > 1 && (
            <button
              type="button"
              data-testid="toggle-spread-btn"
              onClick={() => void atualizarPrefs({ layoutSpread: !prefs.layoutSpread })}
              title={prefs.layoutSpread ? 'Modo 1 página' : 'Modo 2 páginas (livro aberto)'}
              className={`flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                prefs.layoutSpread
                  ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpenCheck className="h-4 w-4" />
              <span className="hidden lg:inline">{prefs.layoutSpread ? '2 págs.' : '1 pág.'}</span>
            </button>
          )}

          {/* Controles de Zoom */}
          <div className="hidden items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-0.5 sm:flex">
            <button
              type="button"
              aria-label="Diminuir zoom"
              onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.2).toFixed(2))))}
              className="flex h-8 w-8 items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="tabular-nums h-8 min-w-[44px] px-1 text-[11px] font-semibold text-[var(--text-primary)]"
              title="Ajustar à tela"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              aria-label="Aumentar zoom"
              data-testid="zoom-in-btn"
              onClick={() => setZoom((z) => Math.min(3.0, Number((z + 0.2).toFixed(2))))}
              className="flex h-8 w-8 items-center justify-center rounded text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            data-testid="toggle-cleared-btn"
            onClick={() => setMostrarLimpas((v) => !v)}
            title={mostrarLimpas ? 'Ocultar contornos de tarjas limpas' : 'Mostrar tarjas limpas (para cobrir de novo)'}
            className={`flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
              mostrarLimpas
                ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            {mostrarLimpas ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
            <span className="hidden lg:inline">{mostrarLimpas ? 'Limpas' : 'Recobrir'}</span>
          </button>

          <button
            type="button"
            data-testid="draw-tarja-btn"
            onClick={() => {
              setModoDesenhar((v) => !v)
              if (!modoDesenhar) setToast('Arraste sobre a página para criar uma tarja preta.')
            }}
            title="Desenhar nova tarja preta"
            className={`flex h-9 items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
              modoDesenhar
                ? 'bg-[var(--accent-amber)] text-[#11100d]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SquarePlus className="h-4 w-4" />
            <span className="hidden xl:inline">+ Tarja</span>
          </button>

          <button
            type="button"
            data-testid="zen-mode-btn"
            onClick={() => setHudVisivel(false)}
            title="Modo tela cheia total (ocultar barras)"
            aria-label="Ocultar barras"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            data-testid="reader-options-btn"
            onClick={() => setOpcoesOpen(true)}
            title="Opções do leitor"
            aria-label="Opções do leitor"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <Settings className="h-4 w-4" />
          </button>
        </header>
      ) : (
        <button
          type="button"
          data-testid="exit-zen-btn"
          onClick={() => setHudVisivel(true)}
          aria-label="Mostrar barras"
          className="glass-bar fixed top-3 right-3 z-40 flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-strong)] text-[var(--text-secondary)] opacity-75 shadow-lg hover:opacity-100 hover:text-[var(--accent-amber)]"
        >
          <Minimize2 className="h-4 w-4" />
        </button>
      )}

      {/* Banner sutil de modo desenhar */}
      {modoDesenhar && (
        <div className="z-20 flex shrink-0 items-center justify-between gap-2 bg-[var(--accent-amber)] px-4 py-1.5 text-xs font-semibold text-[#11100d]">
          <span>Modo + Tarja ativo: arraste sobre o trecho que deseja cobrir.</span>
          <button
            type="button"
            onClick={() => setModoDesenhar(false)}
            className="rounded-md bg-black/15 px-2.5 py-0.5 text-[11px] hover:bg-black/25"
          >
            Concluir
          </button>
        </div>
      )}

      {/* Área central do PDF */}
      <div
        ref={viewportRef}
        onPointerDown={onViewportPointerDown}
        onPointerMove={onViewportPointerMove}
        onPointerUp={onViewportPointerUp}
        onPointerCancel={onViewportPointerUp}
        className="relative flex min-h-0 flex-1 overflow-auto"
      >
        {erroPdf ? (
          <div className="m-auto max-w-sm rounded-2xl border border-[var(--accent-red)]/40 bg-[var(--bg-surface)] p-6 text-center text-sm text-[var(--text-primary)]">
            <BookOpen className="mx-auto mb-2 h-8 w-8 text-[var(--accent-red)]" />
            <p>{erroPdf}</p>
          </div>
        ) : !pdfDoc ? (
          <div className="m-auto flex flex-col items-center gap-2 text-sm text-[var(--text-secondary)]">
            <BookOpen className="h-8 w-8 animate-pulse text-[var(--accent-amber)]" />
            <span>Abrindo livro…</span>
          </div>
        ) : (
          <div
            className="m-auto flex items-start justify-center p-2 sm:p-3"
            style={{ gap: gapPx }}
          >
            {paginasVisiveis.map((pNum) => {
              const tarjasPag = tarjasDaPagina(
                livroAtivo.tarjas,
                progresso.tarjasCustom,
                progresso.tarjasRemovidasIds,
                pNum
              )
              return (
                <PdfPageView
                  key={`${livroAtivo.id}-${pNum}`}
                  pdfDoc={pdfDoc}
                  pageNum={pNum}
                  targetWidth={targetPageWidth}
                  tarjas={tarjasPag}
                  limpasSet={limpasSet}
                  mostrarLimpas={mostrarLimpas}
                  toqueDuplo={prefs.toqueDuploParaLimpar}
                  modoDesenhar={modoDesenhar}
                  onLimpar={(t) => void limparTarja(t)}
                  onCobrir={(id) => void cobrirTarja(id)}
                  onRemover={(id) => void removerTarja(id)}
                  onCriarTarjaDraft={(rect) => {
                    setDraftTarja(rect)
                    setDraftLabel('')
                  }}
                />
              )
            })}
          </div>
        )}
      </div>

      {/* Barra inferior de navegação */}
      {hudVisivel && (
        <footer className="glass-bar z-30 flex h-12 shrink-0 items-center gap-2 border-t border-[var(--border-subtle)] px-2 sm:px-4">
          <button
            type="button"
            data-testid="prev-page-btn"
            disabled={paginasVisiveis[0] <= 1}
            onClick={() => passoPagina(-1)}
            aria-label="Página anterior"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-30"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <input
            type="range"
            min={1}
            max={totalPaginas}
            value={paginaAtual}
            aria-label="Selecionar página"
            onChange={(e) => void irParaPagina(Number(e.target.value))}
            className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--accent-amber)]"
          />

          <div className="tabular-nums flex shrink-0 items-center gap-2 text-xs">
            <span className="font-semibold text-[var(--text-primary)]">{rotuloPaginas}</span>
            <span className="hidden rounded-md bg-[var(--bg-inset)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] sm:inline">
              {ocultasNaVista} {ocultasNaVista === 1 ? 'tarja' : 'tarjas'}
            </span>
          </div>

          <button
            type="button"
            data-testid="next-page-btn"
            disabled={paginasVisiveis[paginasVisiveis.length - 1] >= totalPaginas}
            onClick={() => passoPagina(1)}
            aria-label="Próxima página"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] disabled:opacity-30"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </footer>
      )}

      {/* Toast com botão Desfazer */}
      {toast && (
        <div
          role="status"
          data-testid="reader-toast"
          className="fixed right-4 bottom-16 z-50 flex max-w-[min(360px,90vw)] items-center gap-3 rounded-xl border border-[var(--accent-amber)]/50 bg-[#1a1714]/95 px-4 py-2.5 text-xs text-[var(--text-primary)] shadow-[0_8px_28px_rgba(0,0,0,0.8)] backdrop-blur-md"
        >
          <span className="min-w-0 flex-1 truncate">{toast}</span>
          {ultimaAcao && (
            <button
              type="button"
              data-testid="undo-tarja-btn"
              onClick={() => void desfazerUltimaAcao()}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[var(--accent-amber-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--accent-amber)] hover:bg-[var(--accent-amber)]/25"
            >
              <Undo2 className="h-3.5 w-3.5" />
              Desfazer
            </button>
          )}
        </div>
      )}

      {/* Gaveta de Sumário */}
      <Drawer
        open={sumarioOpen}
        onClose={() => setSumarioOpen(false)}
        side="left"
        title="Sumário"
        subtitle={`${stats.limpas}/${stats.total} tarjas limpas`}
      >
        <ul className="space-y-1">
          {livroAtivo.sumario.map((s, i) => {
            const ativo = paginasVisiveis.includes(s.pagina)
            return (
              <li key={`${s.pagina}-${i}`}>
                <button
                  type="button"
                  onClick={() => {
                    void irParaPagina(s.pagina)
                    setSumarioOpen(false)
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                    ativo
                      ? 'bg-[var(--accent-amber-soft)] font-semibold text-[var(--accent-amber)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  <span className="truncate">{s.titulo}</span>
                  <span className="tabular-nums shrink-0 text-xs text-[var(--text-muted)]">
                    p. {s.pagina}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      </Drawer>

      {/* Gaveta de Opções */}
      <Drawer
        open={opcoesOpen}
        onClose={() => setOpcoesOpen(false)}
        title="Opções do Leitor"
        subtitle={`${stats.limpas} de ${stats.total} tarjas limpas (${stats.percentual}%)`}
      >
        <div className="space-y-5">
          {/* Controles de zoom móveis */}
          <section className="space-y-2 sm:hidden">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Zoom
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.7, Number((z - 0.25).toFixed(2))))}
                className="touch-btn flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm"
              >
                -
              </button>
              <button
                type="button"
                onClick={() => setZoom(1)}
                className="touch-btn tabular-nums flex-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] text-xs font-semibold"
              >
                <ZoomIn className="mr-1 inline h-3.5 w-3.5 text-[var(--accent-amber)]" />
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3.0, Number((z + 0.25).toFixed(2))))}
                className="touch-btn flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-sm"
              >
                +
              </button>
            </div>
          </section>

          <section className="space-y-2.5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Comportamento
            </h3>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
              <input
                type="checkbox"
                checked={prefs.toqueDuploParaLimpar}
                onChange={(e) => void atualizarPrefs({ toqueDuploParaLimpar: e.target.checked })}
                className="mt-0.5 h-5 w-5 accent-[var(--accent-amber)]"
              />
              <span>
                <strong className="block text-[var(--text-primary)]">Exigir toque duplo para limpar</strong>
                <span className="text-[var(--text-secondary)]">
                  Evita revelar spoilers sem querer ao apoiar a mão ou arrastar no tablet.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs">
              <input
                type="checkbox"
                checked={prefs.manterTelaAcesa}
                onChange={(e) => void atualizarPrefs({ manterTelaAcesa: e.target.checked })}
                className="mt-0.5 h-5 w-5 accent-[var(--accent-amber)]"
              />
              <span>
                <strong className="block text-[var(--text-primary)]">Manter tela acesa</strong>
                <span className="text-[var(--text-secondary)]">
                  Impede o tablet de bloquear automaticamente enquanto o livro está aberto.
                </span>
              </span>
            </label>
          </section>

          <section className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Restaurar Tarjas
            </h3>
            <button
              type="button"
              onClick={() => {
                void resetarPagina(paginaAtual)
                setOpcoesOpen(false)
              }}
              className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
            >
              <RotateCcw className="h-4 w-4 text-[var(--accent-amber)]" />
              Recobrir tarjas da página {paginaAtual}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpcoesOpen(false)
                setConfirmResetLivro(true)
              }}
              className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--accent-red)]/40 bg-[var(--accent-red)]/10 text-xs font-medium text-[var(--accent-red)]"
            >
              <RotateCcw className="h-4 w-4" />
              Recobrir TODAS as tarjas do livro
            </button>
          </section>

          <section className="space-y-2 border-t border-[var(--border-subtle)] pt-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Backup &amp; Exportação
            </h3>
            <button
              type="button"
              onClick={() => void handleExportarProgresso()}
              className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
            >
              <Download className="h-4 w-4 text-[var(--accent-amber)]" />
              Exportar progresso (.json)
            </button>
            <input
              ref={progImportRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportarProgresso}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => progImportRef.current?.click()}
              className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-medium text-[var(--text-primary)]"
            >
              <Upload className="h-4 w-4 text-[var(--accent-amber)]" />
              Importar progresso (.json)
            </button>
            <button
              type="button"
              onClick={() => void handleExportarZip()}
              className="touch-btn flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] text-xs font-semibold text-[#11100d]"
            >
              <Download className="h-4 w-4" />
              Exportar pacote (.zip com tarjas editadas)
            </button>
          </section>
        </div>
      </Drawer>

      {/* Modal label de nova tarja manual */}
      <Modal
        open={draftTarja !== null}
        onClose={() => setDraftTarja(null)}
        title="Nova Tarja Preta"
        subtitle="Escolha o rótulo que aparecerá sobre a tarja."
      >
        <form onSubmit={salvarNovaTarja} className="space-y-4">
          <input
            autoFocus
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            placeholder="Ex.: Detalhes ocultos, Tesouro, Encontro…"
            className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent-amber)] focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDraftTarja(null)}
              className="touch-btn rounded-xl border border-[var(--border-strong)] px-4 text-sm"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#11100d]"
            >
              Criar tarja
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal confirmação reset livro */}
      <Modal
        open={confirmResetLivro}
        onClose={() => setConfirmResetLivro(false)}
        title="Recobrir todas as tarjas?"
        subtitle={livroAtivo.titulo}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Todas as {stats.limpas} tarja(s) já limpas serão cobertas novamente. Suas tarjas manuais desenhadas serão mantidas.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setConfirmResetLivro(false)}
              className="touch-btn rounded-xl border border-[var(--border-strong)] px-4 text-sm"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                void resetarLivro()
                setConfirmResetLivro(false)
              }}
              className="touch-btn rounded-xl bg-[var(--accent-red)] px-4 text-sm font-semibold text-white"
            >
              Recobrir tudo
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
