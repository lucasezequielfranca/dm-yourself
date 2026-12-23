/**
 * RevealGuard — Trava anti-spoiler estilo Reddit com proteção real de DOM.
 *
 * REGRA CRÍTICA:
 * Enquanto `revealed === false`, `renderRevealed()` NÃO é chamada e nenhum texto
 * oculto entra no DOM (nunca usar blur/opacity CSS para esconder spoilers!).
 *
 * Gesto para revelar:
 * - 2 toques rápidos (≤ 400 ms entre eles), OU
 * - Segurar pressionado por 1 segundo (barra de progresso visual).
 * 1 toque simples apenas mostra uma dica discreta sem revelar.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Eye, EyeOff, Lock } from 'lucide-react'

const HOLD_MS = 1000
const DOUBLE_TAP_MS = 400
const MOVE_CANCEL_PX = 14

interface RevealGuardProps {
  revealed: boolean
  onReveal: () => void
  onHide?: () => void
  label: string
  badge?: string
  compact?: boolean
  className?: string
  renderRevealed: () => ReactNode
}

export function RevealGuard({
  revealed,
  onReveal,
  onHide,
  label,
  badge,
  compact = false,
  className = '',
  renderRevealed,
}: RevealGuardProps) {
  const [progress, setProgress] = useState(0)
  const [hint, setHint] = useState(false)
  const lastTapRef = useRef<number>(0)
  const holdStartRef = useRef<number | null>(null)
  const startPosRef = useRef<{ x: number; y: number } | null>(null)
  const rafRef = useRef<number | null>(null)
  const hintTimerRef = useRef<number | null>(null)
  const firedRef = useRef(false)

  const cancelHold = () => {
    holdStartRef.current = null
    startPosRef.current = null
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setProgress(0)
  }

  useEffect(() => {
    return () => {
      cancelHold()
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current)
    }
  }, [])

  const triggerReveal = () => {
    if (firedRef.current) return
    firedRef.current = true
    cancelHold()
    setHint(false)
    if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current)
    onReveal()
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    firedRef.current = false
    const now = performance.now()

    if (now - lastTapRef.current <= DOUBLE_TAP_MS) {
      lastTapRef.current = 0
      triggerReveal()
      return
    }
    lastTapRef.current = now

    startPosRef.current = { x: e.clientX, y: e.clientY }
    holdStartRef.current = now
    e.currentTarget.setPointerCapture?.(e.pointerId)

    const tick = () => {
      if (holdStartRef.current === null) return
      const elapsed = performance.now() - holdStartRef.current
      const pct = Math.min(1, elapsed / HOLD_MS)
      setProgress(pct)
      if (pct >= 1) {
        triggerReveal()
        return
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!startPosRef.current) return
    const dx = e.clientX - startPosRef.current.x
    const dy = e.clientY - startPosRef.current.y
    if (Math.hypot(dx, dy) > MOVE_CANCEL_PX) {
      cancelHold()
    }
  }

  const handlePointerUp = () => {
    const wasHolding = holdStartRef.current !== null
    cancelHold()
    if (wasHolding && !firedRef.current) {
      setHint(true)
      if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current)
      hintTimerRef.current = window.setTimeout(() => setHint(false), 1800)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      const now = performance.now()
      if (now - lastTapRef.current <= DOUBLE_TAP_MS) {
        lastTapRef.current = 0
        triggerReveal()
      } else {
        lastTapRef.current = now
        setHint(true)
        if (hintTimerRef.current !== null) window.clearTimeout(hintTimerRef.current)
        hintTimerRef.current = window.setTimeout(() => setHint(false), 1800)
      }
    }
  }

  if (revealed) {
    return (
      <div className={`rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--bg-elevated)] ${className}`}>
        <div className="flex items-center justify-between gap-2 border-b border-[var(--border-subtle)] px-3.5 py-2">
          <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-[var(--accent-amber)]">
            <Eye className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{label}</span>
            {badge && (
              <span className="shrink-0 rounded bg-[var(--accent-amber-soft)] px-1.5 py-0.5 text-[10px] uppercase tracking-wider">
                {badge}
              </span>
            )}
          </div>
          {onHide && (
            <button
              type="button"
              onClick={onHide}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
              title="Esconder novamente"
            >
              <EyeOff className="h-3.5 w-3.5" />
              Ocultar
            </button>
          )}
        </div>
        <div className="px-3.5 py-3 text-sm leading-relaxed text-[var(--text-primary)]">
          {renderRevealed()}
        </div>
      </div>
    )
  }

  return (
    <button
      type="button"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={cancelHold}
      onKeyDown={handleKeyDown}
      onContextMenu={(e) => e.preventDefault()}
      data-testid="reveal-guard-locked"
      aria-label={`Tarja anti-spoiler: ${label}. Toque duas vezes ou segure por 1 segundo para revelar.`}
      className={`no-select relative w-full overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[#14171f] text-left transition-colors hover:border-[var(--accent-amber)]/60 active:bg-[#1a1f2a] ${
        compact ? 'min-h-[42px] px-3 py-2' : 'min-h-[54px] px-4 py-3'
      } ${className}`}
    >
      {/* Barra de progresso de segurar 1s */}
      {progress > 0 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 bg-[var(--accent-amber)]/25 transition-none"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
      )}
      <div className="relative flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <Lock className="h-4 w-4 shrink-0 text-[var(--text-muted)]" />
          <div className="min-w-0">
            <div className={`truncate font-medium text-[var(--text-primary)] ${compact ? 'text-xs' : 'text-sm'}`}>
              {label}
            </div>
            {!compact && (
              <div className="text-[11px] text-[var(--text-muted)]">
                {hint ? 'Toque 2× rápidos ou segure por 1 s para revelar' : 'Conteúdo oculto — toque 2× ou segure 1 s'}
              </div>
            )}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {badge && (
            <span className="rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]">
              {badge}
            </span>
          )}
          {compact && hint && (
            <span className="text-[10px] text-[var(--accent-amber)]">2× / 1s</span>
          )}
        </div>
      </div>
    </button>
  )
}
