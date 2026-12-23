/**
 * Controle reutilizável para escolher entre rolar no app ou digitar o resultado do dado físico.
 */
import { useState } from 'react'
import { Dices, Hash } from 'lucide-react'

interface DiceInputProps {
  label: string
  min?: number
  max: number
  onResult: (valor: number, origem: 'app' | 'fisico') => void
  onRollApp?: () => void
  compact?: boolean
}

export function DiceInput({
  label,
  min = 1,
  max,
  onResult,
  onRollApp,
  compact = false,
}: DiceInputProps) {
  const [modoFisico, setModoFisico] = useState(false)
  const [valor, setValor] = useState('')

  const confirmarFisico = (e: React.FormEvent) => {
    e.preventDefault()
    const n = parseInt(valor, 10)
    if (Number.isNaN(n)) return
    const clamped = Math.max(min, Math.min(max, n))
    onResult(clamped, 'fisico')
    setValor('')
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {!modoFisico ? (
        <button
          type="button"
          onClick={() => {
            if (onRollApp) {
              onRollApp()
              return
            }
            const r = min + Math.floor(Math.random() * (max - min + 1))
            onResult(r, 'app')
          }}
          className={`${compact ? 'touch-btn-sm px-3 text-xs' : 'touch-btn px-4 text-sm'} inline-flex items-center gap-2 rounded-xl border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] font-medium text-[var(--accent-amber)] hover:bg-[var(--accent-amber)]/25`}
        >
          <Dices className="h-4 w-4" />
          {label}
        </button>
      ) : (
        <form onSubmit={confirmarFisico} className="inline-flex items-center gap-2">
          <input
            type="number"
            inputMode="numeric"
            min={min}
            max={max}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            placeholder={`${min}–${max}`}
            aria-label={`Valor do dado físico (${min} a ${max})`}
            className={`${compact ? 'h-[42px] w-20 text-xs' : 'h-[48px] w-24 text-sm'} rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-center text-[var(--text-primary)] focus:border-[var(--accent-amber)] focus:outline-none`}
          />
          <button
            type="submit"
            disabled={!valor}
            className={`${compact ? 'touch-btn-sm px-3 text-xs' : 'touch-btn px-4 text-sm'} rounded-xl bg-[var(--accent-amber)] font-semibold text-[#111318] disabled:opacity-40`}
          >
            Usar
          </button>
        </form>
      )}
      <button
        type="button"
        onClick={() => setModoFisico((v) => !v)}
        className={`${compact ? 'touch-btn-sm px-2.5 text-[11px]' : 'touch-btn px-3 text-xs'} inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]`}
        title={modoFisico ? 'Trocar para rolagem no app' : 'Digitar resultado do dado físico'}
      >
        {modoFisico ? <Dices className="h-3.5 w-3.5" /> : <Hash className="h-3.5 w-3.5" />}
        {modoFisico ? 'Rolar aqui' : 'Dado físico'}
      </button>
    </div>
  )
}
