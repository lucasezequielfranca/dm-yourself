/**
 * Painel de Recursos do Jogador: Hero's Luck, Hindsight, Resistência Aprimorada (Fácil) e Plot Armour.
 */
import { useEffect, useState } from 'react'
import { HeartHandshake, RotateCcw, ShieldAlert, Sparkles, Timer } from 'lucide-react'
import {
  limitePlotArmour,
  podeUsarPlotArmour,
  sortearConsequenciaGrave,
  sortearHistoriaFuga,
} from '../../domain/rules/recursos'
import { useAppStore } from '../../stores/useAppStore'
import { DiceInput } from '../../ui/DiceInput'

export function ResourcesPanel() {
  const {
    campanha,
    progresso,
    gastarHerosLuck,
    ajustarHerosLuck,
    gastarHindsight,
    ajustarHindsight,
    gastarResistenciaAprimorada,
    definirMaxResistencia,
    ativarPlotArmour,
    subirNivel,
  } = useAppStore()

  const [historia, setHistoria] = useState('')
  const [consequencia, setConsequencia] = useState('')
  const [segundosPA, setSegundosPA] = useState<number | null>(null)

  useEffect(() => {
    if (segundosPA === null || segundosPA <= 0) return
    const t = window.setTimeout(() => setSegundosPA((s) => (s !== null ? s - 1 : null)), 1000)
    return () => window.clearTimeout(t)
  }, [segundosPA])

  if (!campanha || !progresso) return null

  const limite = limitePlotArmour(campanha.dificuldade)
  const podePA = podeUsarPlotArmour(progresso.plotArmour, campanha.dificuldade)

  const handleAtivarPA = async () => {
    if (!podePA) return
    await ativarPlotArmour(
      historia.trim() || 'Fuga narrada pelo jogador',
      consequencia.trim() || 'Consequência grave definida pelo jogador'
    )
    setHistoria('')
    setConsequencia('')
    setSegundosPA(null)
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {/* Hero's Luck */}
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
              <Sparkles className="h-4 w-4 text-[var(--accent-amber)]" />
              Hero's Luck
            </span>
            <span className="text-lg font-bold text-[var(--accent-amber)]">{progresso.herosLuck}/3</span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            Compartilhado entre PJ e Acompanhante. Role um d20 extra após ver o resultado (ataque, teste, resistência ou teste de morte).
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={progresso.herosLuck <= 0}
              onClick={() => void gastarHerosLuck()}
              className="touch-btn-sm flex-1 rounded-xl bg-[var(--accent-amber)] text-xs font-semibold text-[#111318] disabled:opacity-40"
            >
              Usar 1
            </button>
            <button
              type="button"
              onClick={() => void ajustarHerosLuck(progresso.herosLuck + 1)}
              className="touch-btn-sm rounded-xl border border-[var(--border-strong)] px-3 text-xs"
            >
              +1
            </button>
          </div>
        </div>

        {/* Hindsight */}
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--text-primary)]">
              <RotateCcw className="h-4 w-4 text-[var(--accent-blue)]" />
              Hindsight
            </span>
            <span className="text-lg font-bold text-[var(--accent-blue)]">{progresso.hindsight}/3</span>
          </div>
          <p className="text-[11px] text-[var(--text-secondary)]">
            3/descanso longo. Corrige Binding Decision após revelar a sala (Desvantagem em perícia ou teste CD 10 se não exigia rolagem).
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={progresso.hindsight <= 0}
              onClick={() => void gastarHindsight()}
              className="touch-btn-sm flex-1 rounded-xl border border-[var(--accent-blue)]/50 bg-[var(--accent-blue)]/15 text-xs font-semibold text-[var(--accent-blue)] disabled:opacity-40"
            >
              Usar 1
            </button>
            <button
              type="button"
              onClick={() => void ajustarHindsight(progresso.hindsight + 1)}
              className="touch-btn-sm rounded-xl border border-[var(--border-strong)] px-3 text-xs"
            >
              +1
            </button>
          </div>
        </div>
      </div>

      {/* Bônus exclusivo da dificuldade Fácil */}
      {campanha.dificuldade === 'facil' && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10 p-3.5 text-xs">
          <div>
            <div className="font-semibold text-[var(--accent-green)]">
              Resistência Aprimorada (Fácil): {progresso.resistenciaAprimorada.usos}/{progresso.resistenciaAprimorada.max}
            </div>
            <div className="text-[var(--text-secondary)]">
              Converte falha em teste de resistência em sucesso automático (⌊proficiência/2⌋ por dia).
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={6}
              value={progresso.resistenciaAprimorada.max}
              onChange={(e) => void definirMaxResistencia(parseInt(e.target.value, 10) || 1)}
              aria-label="Máximo diário"
              className="h-9 w-14 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-center"
            />
            <button
              type="button"
              disabled={progresso.resistenciaAprimorada.usos <= 0}
              onClick={() => void gastarResistenciaAprimorada()}
              className="touch-btn-sm rounded-lg bg-[var(--accent-green)] px-3 font-semibold text-[#0d1117] disabled:opacity-40"
            >
              Usar
            </button>
          </div>
        </div>
      )}

      {/* Plot Armour */}
      <section className="space-y-3 rounded-xl border border-[var(--accent-red)]/40 bg-[var(--bg-inset)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-[var(--accent-red)]" />
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Plot Armour</h3>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="rounded-md bg-[var(--bg-elevated)] px-2 py-1 text-[var(--text-secondary)]">
              Vitalícios: <strong className="text-[var(--text-primary)]">{progresso.plotArmour.usosVitalicios}/{limite ?? '∞'}</strong>
            </span>
            <span
              className={`rounded-md px-2 py-1 font-semibold ${
                podePA
                  ? 'bg-[var(--accent-green)]/15 text-[var(--accent-green)]'
                  : 'bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
              }`}
            >
              {podePA ? 'Disponível neste nível' : 'Indisponível'}
            </span>
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <DiceInput
              compact
              label="História de Fuga (1d8)"
              min={1}
              max={8}
              onResult={(v) => {
                const r = sortearHistoriaFuga(v)
                setHistoria(`[d8=${r.rolagem}] ${r.texto}`)
              }}
            />
            <textarea
              rows={2}
              value={historia}
              onChange={(e) => setHistoria(e.target.value)}
              placeholder="Ou escreva como você sobreviveu…"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs focus:border-[var(--accent-amber)] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <DiceInput
              compact
              label="Consequência Grave (1d8)"
              min={1}
              max={8}
              onResult={(v) => {
                const r = sortearConsequenciaGrave(v)
                setConsequencia(`[d8=${r.rolagem}] ${r.texto}`)
              }}
            />
            <textarea
              rows={2}
              value={consequencia}
              onChange={(e) => setConsequencia(e.target.value)}
              placeholder="Ou escreva a consequência grave…"
              className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs focus:border-[var(--accent-amber)] focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!podePA}
            onClick={() => void handleAtivarPA()}
            className="touch-btn-sm flex-1 rounded-xl bg-[var(--accent-red)] px-4 text-xs font-semibold text-white disabled:opacity-40"
          >
            Ativar Plot Armour (registrar no Diário)
          </button>
          <button
            type="button"
            onClick={() => setSegundosPA((s) => (s !== null && s > 0 ? null : 60))}
            className={`touch-btn-sm inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-medium ${
              segundosPA === 0
                ? 'border-[var(--accent-red)] bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
            }`}
            title="Desafio opcional (p. 7): invente a fuga em 1 minuto"
          >
            <Timer className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            {segundosPA === null
              ? 'Timer 1 min'
              : segundosPA === 0
                ? 'Tempo esgotado!'
                : `${segundosPA}s`}
          </button>
          <button
            type="button"
            onClick={() => void subirNivel()}
            className="touch-btn-sm inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-medium"
          >
            <HeartHandshake className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            Subir de nível
          </button>
        </div>
      </section>
    </div>
  )
}
