/**
 * Renderiza uma única página do PDF em canvas HiDPI + overlay de tarjas clicáveis
 * + modo de desenho de novas tarjas customizadas.
 */
import { useEffect, useRef, useState } from 'react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import type { Tarja } from '../../domain/tarjasSchema'
import { TarjaOverlay } from './TarjaOverlay'

interface PdfPageViewProps {
  pdfDoc: PDFDocumentProxy
  pageNum: number
  /** Largura CSS alvo (já multiplicada pelo zoom do usuário). */
  targetWidth: number
  tarjas: Tarja[]
  limpasSet: Set<string>
  mostrarLimpas: boolean
  toqueDuplo: boolean
  modoDesenhar: boolean
  onLimpar: (tarja: Tarja) => void
  onCobrir: (tarjaId: string) => void
  onRemover: (tarjaId: string) => void
  onCriarTarjaDraft: (rect: { pagina: number; x: number; y: number; w: number; h: number }) => void
}

export function PdfPageView({
  pdfDoc,
  pageNum,
  targetWidth,
  tarjas,
  limpasSet,
  mostrarLimpas,
  toqueDuplo,
  modoDesenhar,
  onLimpar,
  onCobrir,
  onRemover,
  onCriarTarjaDraft,
}: PdfPageViewProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const renderTaskRef = useRef<RenderTask | null>(null)

  const [size, setSize] = useState<{ w: number; h: number }>(() => ({
    w: Math.max(120, Math.round(targetWidth)),
    h: Math.round(Math.max(120, targetWidth) * (793.7 / 595.3)),
  }))
  const [draft, setDraft] = useState<{ x0: number; y0: number; x1: number; y1: number } | null>(null)

  useEffect(() => {
    let cancelled = false
    let pageCleanup: (() => void) | null = null

    async function render() {
      const canvas = canvasRef.current
      if (!canvas) return

      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel()
        } catch {
          // ignora
        }
        renderTaskRef.current = null
      }

      try {
        const page = await pdfDoc.getPage(pageNum)
        if (cancelled) {
          page.cleanup()
          return
        }
        pageCleanup = () => page.cleanup()

        const baseVp = page.getViewport({ scale: 1 })
        const cssW = Math.max(120, Math.round(targetWidth))
        const cssScale = cssW / Math.max(1, baseVp.width)
        const cssVp = page.getViewport({ scale: cssScale })
        const cssH = Math.round(cssVp.height)

        setSize({ w: cssW, h: cssH })

        const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
        const renderScale = cssScale * dpr
        const renderVp = page.getViewport({ scale: renderScale })

        canvas.width = Math.max(1, Math.round(renderVp.width))
        canvas.height = Math.max(1, Math.round(renderVp.height))

        const ctx = canvas.getContext('2d')
        if (!ctx) return

        const task = page.render({ canvas, canvasContext: ctx, viewport: renderVp })
        renderTaskRef.current = task
        await task.promise
        renderTaskRef.current = null
      } catch (err: unknown) {
        const name = err instanceof Error ? err.name : ''
        if (name !== 'RenderingCancelledException' && !cancelled) {
          // ignora cancelamento normal
        }
      }
    }

    void render()
    return () => {
      cancelled = true
      if (renderTaskRef.current) {
        try {
          renderTaskRef.current.cancel()
        } catch {
          // ignora
        }
        renderTaskRef.current = null
      }
      pageCleanup?.()
    }
  }, [pdfDoc, pageNum, targetWidth])

  const getNormPt = (clientX: number, clientY: number) => {
    const el = wrapperRef.current
    if (!el) return { x: 0, y: 0 }
    const rect = el.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(1, rect.height))),
    }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!modoDesenhar) return
    e.stopPropagation()
    e.currentTarget.setPointerCapture?.(e.pointerId)
    const pt = getNormPt(e.clientX, e.clientY)
    setDraft({ x0: pt.x, y0: pt.y, x1: pt.x, y1: pt.y })
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draft) return
    e.stopPropagation()
    const pt = getNormPt(e.clientX, e.clientY)
    setDraft((prev) => (prev ? { ...prev, x1: pt.x, y1: pt.y } : null))
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draft) return
    e.stopPropagation()
    const x = Math.min(draft.x0, draft.x1)
    const y = Math.min(draft.y0, draft.y1)
    const w = Math.abs(draft.x1 - draft.x0)
    const h = Math.abs(draft.y1 - draft.y0)
    setDraft(null)
    if (w >= 0.025 && h >= 0.012) {
      onCriarTarjaDraft({
        pagina: pageNum,
        x: Number(x.toFixed(4)),
        y: Number(y.toFixed(4)),
        w: Number(Math.min(1 - x, w).toFixed(4)),
        h: Number(Math.min(1 - y, h).toFixed(4)),
      })
    }
  }

  return (
    <div
      ref={wrapperRef}
      data-testid={`pdf-page-${pageNum}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => setDraft(null)}
      style={{ width: size.w, height: size.h }}
      className={`relative shrink-0 overflow-hidden rounded-[2px] bg-[#f5efe2] shadow-[0_14px_48px_rgba(0,0,0,0.75)] ${
        modoDesenhar ? 'cursor-crosshair touch-none ring-2 ring-[var(--accent-amber)]/75' : ''
      }`}
    >
      <canvas
        ref={canvasRef}
        data-testid={`pdf-canvas-${pageNum}`}
        className="block h-full w-full"
      />

      <TarjaOverlay
        tarjas={tarjas}
        limpasSet={limpasSet}
        mostrarLimpas={mostrarLimpas}
        toqueDuplo={toqueDuplo}
        larguraPaginaPx={size.w}
        alturaPaginaPx={size.h}
        onLimpar={onLimpar}
        onCobrir={onCobrir}
        onRemover={onRemover}
      />

      {draft && (
        <div
          style={{
            left: `${Math.min(draft.x0, draft.x1) * 100}%`,
            top: `${Math.min(draft.y0, draft.y1) * 100}%`,
            width: `${Math.abs(draft.x1 - draft.x0) * 100}%`,
            height: `${Math.abs(draft.y1 - draft.y0) * 100}%`,
          }}
          className="pointer-events-none absolute rounded-[3px] border border-[var(--accent-amber)] bg-[#09090b]/90"
        />
      )}
    </div>
  )
}
