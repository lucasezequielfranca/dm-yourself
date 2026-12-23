/**
 * Componentes de sobreposição otimizados para toque no tablet: Drawer, BottomSheet e Modal.
 */
import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return
    const fn = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', fn)
    return () => window.removeEventListener('keydown', fn)
  }, [open, onClose])
}

interface OverlayProps {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  children: ReactNode
}

export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  side = 'right',
  wide = false,
  children,
}: OverlayProps & { side?: 'left' | 'right'; wide?: boolean }) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="absolute inset-0 bg-black/65 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`relative z-10 flex h-full w-full flex-col border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-2xl ${
          wide ? 'max-w-2xl' : 'max-w-lg'
        } ${side === 'right' ? 'ml-auto border-l' : 'mr-auto border-r'}`}
      >
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">{title}</h2>
            {subtitle && <p className="truncate text-xs text-[var(--text-secondary)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="touch-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </aside>
    </div>
  )
}

export function BottomSheet({ open, onClose, title, subtitle, children }: OverlayProps) {
  useEscape(open, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-black/65" onClick={onClose} aria-hidden="true" />
      <section className="relative z-10 mx-auto flex max-h-[86vh] w-full max-w-4xl flex-col rounded-t-2xl border border-b-0 border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        <div className="mx-auto mt-2 h-1.5 w-12 rounded-full bg-[var(--border-strong)]" />
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">{title}</h2>
            {subtitle && <p className="truncate text-xs text-[var(--text-secondary)]">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="touch-btn flex h-12 w-12 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </section>
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  dismissible = true,
}: OverlayProps & { dismissible?: boolean }) {
  useEscape(open && dismissible, onClose)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="absolute inset-0 bg-black/75"
        onClick={dismissible ? onClose : undefined}
        aria-hidden="true"
      />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-2xl">
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border-subtle)] px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">{title}</h2>
            {subtitle && <p className="truncate text-xs text-[var(--text-secondary)]">{subtitle}</p>}
          </div>
          {dismissible && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar"
              className="touch-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </header>
        <div className="flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  )
}
