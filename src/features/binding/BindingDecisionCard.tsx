/**
 * Cartão de Binding Decision (8 botões combináveis + texto livre) e Hindsight (3/descanso longo).
 */
import { useEffect, useState } from 'react'
import { CheckCircle2, RotateCcw, Stamp } from 'lucide-react'
import { ACOES_BINDING } from '../../content/rules-dmy/bindingDecision'
import { regrasHindsight } from '../../domain/rules/recursos'
import { useAppStore } from '../../stores/useAppStore'

interface BindingDecisionCardProps {
  cartaoId: string
}

export function BindingDecisionCard({ cartaoId }: BindingDecisionCardProps) {
  const { campanha, progresso, firmarDecisao, gastarHindsight } = useAppStore()
  const [selecionadas, setSelecionadas] = useState<string[]>([])
  const [texto, setTexto] = useState('')
  const [modoHindsight, setModoHindsight] = useState(false)

  useEffect(() => {
    setSelecionadas([])
    setTexto('')
    setModoHindsight(false)
  }, [cartaoId])

  if (!campanha || !progresso) return null

  const decisaoAtiva =
    progresso.decisaoVinculanteAtual?.cartaoId === cartaoId
      ? progresso.decisaoVinculanteAtual
      : null

  const toggleAcao = (id: string) => {
    setSelecionadas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const consomeTickSugerido = selecionadas.some(
    (id) => ACOES_BINDING.find((a) => a.id === id)?.consomeTickPadrao
  )

  const handleFirmar = async () => {
    if (selecionadas.length === 0 && !texto.trim()) return
    const rotulos = selecionadas.map((id) => ACOES_BINDING.find((a) => a.id === id)?.rotulo ?? id)
    if (modoHindsight) {
      if (progresso.hindsight <= 0) return
      await gastarHindsight()
      await firmarDecisao(rotulos, texto, consomeTickSugerido, true)
      setModoHindsight(false)
    } else {
      await firmarDecisao(rotulos, texto, consomeTickSugerido, false)
    }
    setSelecionadas([])
    setTexto('')
  }

  const regras = regrasHindsight()

  return (
    <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Stamp className="h-4 w-4 text-[var(--accent-amber)]" />
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Binding Decision
          </h3>
        </div>
        <button
          type="button"
          disabled={progresso.hindsight <= 0 && !modoHindsight}
          onClick={() => setModoHindsight((v) => !v)}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors disabled:opacity-40 ${
            modoHindsight
              ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)]/20 text-[var(--accent-blue)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
          }`}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Hindsight ({progresso.hindsight}/3)
        </button>
      </div>

      {modoHindsight && (
        <div className="rounded-xl border border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/10 p-3 text-xs text-[var(--text-primary)]">
          <div className="font-semibold text-[var(--accent-blue)]">Retrospectiva (Hindsight) ativa</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
            <li>{regras.exigePericia}</li>
            <li>{regras.naoExigePericia}</li>
          </ul>
        </div>
      )}

      {decisaoAtiva && !modoHindsight && (
        <div className="flex items-start gap-2 rounded-xl border border-[var(--accent-green)]/35 bg-[var(--accent-green)]/10 px-3 py-2 text-xs">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]" />
          <div className="min-w-0">
            <span className="font-semibold text-[var(--accent-green)]">
              Decisão firmada{decisaoAtiva.hindsightUsado ? ' (via Hindsight)' : ''}:
            </span>{' '}
            <span className="text-[var(--text-primary)]">
              {[...decisaoAtiva.acoesIds, decisaoAtiva.textoLivre].filter(Boolean).join(' · ')}
            </span>
          </div>
        </div>
      )}

      {/* 8 botões combináveis */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ACOES_BINDING.map((acao) => {
          const ativa = selecionadas.includes(acao.id)
          return (
            <button
              key={acao.id}
              type="button"
              onClick={() => toggleAcao(acao.id)}
              title={acao.descricaoCurta}
              className={`touch-btn-sm rounded-xl border px-2.5 py-2 text-xs font-medium leading-tight transition-colors ${
                ativa
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {acao.rotulo}
            </button>
          )
        })}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Detalhe opcional da sua decisão (ex.: entro pela borda oeste)…"
          className="h-12 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-amber)] focus:outline-none"
        />
        <button
          type="button"
          disabled={selecionadas.length === 0 && !texto.trim()}
          onClick={handleFirmar}
          className={`touch-btn shrink-0 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-40 ${
            modoHindsight
              ? 'bg-[var(--accent-blue)] text-[#0d1117]'
              : 'bg-[var(--accent-amber)] text-[#111318]'
          }`}
        >
          {modoHindsight ? 'Aplicar Hindsight' : consomeTickSugerido && campanha.config.registroTempoAtivo ? 'Firmar (+1 tick)' : 'Firmar decisão'}
        </button>
      </div>
    </section>
  )
}
