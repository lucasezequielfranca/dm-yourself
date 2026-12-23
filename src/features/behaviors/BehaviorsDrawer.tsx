/**
 * Gaveta Lateral de Comportamentos Padrão (3 categorias oficiais — Doc §3.4.A).
 */
import { useState } from 'react'
import { Clock, Plus, Sparkles, Trash2 } from 'lucide-react'
import {
  CAMPOS_NAO_TEMPO,
  COMPORTAMENTOS_TEMPO,
  EXEMPLOS_PESSOAIS,
  LIMITE_TEMPO_SEM_LOG,
} from '../../content/rules-dmy/comportamentos'
import { useAppStore } from '../../stores/useAppStore'
import { Drawer } from '../../ui/Overlay'

interface BehaviorsDrawerProps {
  open: boolean
  onClose: () => void
}

export function BehaviorsDrawer({ open, onClose }: BehaviorsDrawerProps) {
  const {
    campanha,
    progresso,
    atualizarIdentidadeSolo,
    toggleComportamentoTempo,
    atualizarComportamentoNaoTempo,
    adicionarComportamentoPessoal,
    editarComportamentoPessoal,
    removerComportamentoPessoal,
    somarTicks,
    setToast,
  } = useAppStore()

  const [novoPessoal, setNovoPessoal] = useState('')
  const [avisoLimite, setAvisoLimite] = useState<string | null>(null)

  if (!campanha || !progresso) return null

  const logAtivo = campanha.config.registroTempoAtivo
  const selecionados = progresso.comportamentos.tempoIds
  const idSolo = progresso.identidadeSolo ?? {
    nomePj: '',
    nivel: 2,
    nomeSidekick: progresso.acompanhantes[0] ?? 'Acompanhante',
    papelSidekick: '',
    tracosIdeaisVinculosDefeitos: '',
  }

  const updateIdSolo = (parcial: Partial<typeof idSolo>) => {
    void atualizarIdentidadeSolo({ ...idSolo, ...parcial })
  }

  const handleToggle = async (id: string) => {
    setAvisoLimite(null)
    const res = await toggleComportamentoTempo(id)
    if (!res.ok && res.motivo) {
      setAvisoLimite(res.motivo)
    }
  }

  const handleAddPessoal = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!novoPessoal.trim()) return
    await adicionarComportamentoPessoal(novoPessoal)
    setNovoPessoal('')
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Comportamentos Padrão"
      subtitle="Referência rápida do que seu personagem faz automaticamente"
      side="left"
    >
      <div className="space-y-6 pb-8">
        {/* Identidade Solo leve (sem virar ficha D&D) */}
        <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5 text-xs">
          <summary className="cursor-pointer font-semibold text-[var(--text-primary)]">
            Identidade Solo (PJ &amp; Acompanhante)
            {idSolo.nomePj.trim() && (
              <span className="ml-2 font-normal text-[var(--accent-amber)]">
                {idSolo.nomePj} · Nív. {idSolo.nivel}
              </span>
            )}
          </summary>
          <div className="mt-3 space-y-2.5">
            <p className="text-[11px] text-[var(--text-muted)]">
              Regra oficial (pp. 5–6): comece <strong>1 nível acima</strong> do recomendado e com <strong>PV máximos</strong> em todos os níveis (PJ e Acompanhante).
            </p>
            <div className="grid grid-cols-[1fr_76px] gap-2">
              <input
                value={idSolo.nomePj}
                onChange={(e) => updateIdSolo({ nomePj: e.target.value })}
                placeholder="Nome do PJ"
                className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs"
              />
              <input
                type="number"
                min={1}
                max={20}
                value={idSolo.nivel}
                onChange={(e) => updateIdSolo({ nivel: Math.max(1, parseInt(e.target.value, 10) || 1) })}
                aria-label="Nível atual"
                className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-center text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={idSolo.nomeSidekick}
                onChange={(e) => updateIdSolo({ nomeSidekick: e.target.value })}
                placeholder="Nome do Acompanhante"
                className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs"
              />
              <input
                value={idSolo.papelSidekick}
                onChange={(e) => updateIdSolo({ papelSidekick: e.target.value })}
                placeholder="Papel (ex.: Guerreiro)"
                className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={idSolo.tracosIdeaisVinculosDefeitos}
              onChange={(e) => updateIdSolo({ tracosIdeaisVinculosDefeitos: e.target.value })}
              placeholder="Traços, Ideais, Vínculos e Defeitos (âncora de interpretação — pp. 11–12)…"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs"
            />
          </div>
        </details>

        {/* Categoria 1: 10 que consomem tempo */}
        <section className="space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                1. Comportamentos que consomem tempo
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                {logAtivo
                  ? `Registro de Tempo ativo: livres (${selecionados.length}/10). Cada comportamento acionado soma +1 tick.`
                  : `Registro de Tempo desligado: limite padrão de ${LIMITE_TEMPO_SEM_LOG} escolhas (${selecionados.length}/${LIMITE_TEMPO_SEM_LOG}).`}
              </p>
            </div>
          </div>

          {avisoLimite && (
            <div className="rounded-xl border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] p-3 text-xs text-[var(--accent-amber)]">
              {avisoLimite}
            </div>
          )}

          <div className="space-y-2">
            {COMPORTAMENTOS_TEMPO.map((item) => {
              const ativo = selecionados.includes(item.id)
              return (
                <div
                  key={item.id}
                  className={`flex items-center gap-2 rounded-xl border p-2.5 transition-colors ${
                    ativo
                      ? 'border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <label className="flex min-h-[36px] flex-1 cursor-pointer items-center gap-3 text-sm text-[var(--text-primary)]">
                    <input
                      type="checkbox"
                      checked={ativo}
                      onChange={() => void handleToggle(item.id)}
                      className="h-5 w-5 shrink-0 accent-[var(--accent-amber)]"
                    />
                    <span className="leading-snug">{item.rotulo}</span>
                  </label>
                  {ativo && logAtivo && (
                    <button
                      type="button"
                      onClick={() => void somarTicks(1, item.rotulo)}
                      className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--bg-surface)] px-2.5 text-[11px] font-medium text-[var(--accent-amber)]"
                      title="Somar 1 tick por acionar este comportamento"
                    >
                      <Clock className="h-3 w-3" />
                      +1
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        </section>

        {/* Categoria 2: 6 não baseados em tempo */}
        <section className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              2. Comportamentos não baseados em tempo
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              Equipamento padrão, ordem de marcha, abordagem social e iluminação.
            </p>
          </div>
          <div className="space-y-3">
            {CAMPOS_NAO_TEMPO.map((campo) => (
              <label key={campo.id} className="block space-y-1">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {campo.rotulo}
                </span>
                <input
                  value={progresso.comportamentos.naoTempo[campo.id]}
                  onChange={(e) => void atualizarComportamentoNaoTempo(campo.id, e.target.value)}
                  placeholder={campo.placeholder}
                  className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-amber)] focus:outline-none"
                />
              </label>
            ))}
          </div>
        </section>

        {/* Categoria 3: Pessoais / alinhamento (mín. 5 recomendados) */}
        <section className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                3. Comportamentos pessoais e de alinhamento
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Mínimo oficial recomendado: 5 itens (misturando pontos positivos e falhas).
              </p>
            </div>
            <span
              className={`shrink-0 rounded-lg px-2 py-1 text-xs font-semibold ${
                progresso.comportamentos.pessoais.length >= 5
                  ? 'bg-[var(--accent-green)]/15 text-[var(--accent-green)]'
                  : 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
              }`}
            >
              {progresso.comportamentos.pessoais.length}/5+
            </span>
          </div>

          <div className="space-y-2">
            {progresso.comportamentos.pessoais.map((texto, idx) => (
              <div key={idx} className="flex items-center gap-2">
                <input
                  value={texto}
                  onChange={(e) => void editarComportamentoPessoal(idx, e.target.value)}
                  className="h-11 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent-amber)] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => void removerComportamentoPessoal(idx)}
                  aria-label="Remover comportamento"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[var(--accent-red)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddPessoal} className="flex gap-2">
            <input
              value={novoPessoal}
              onChange={(e) => setNovoPessoal(e.target.value)}
              placeholder="Escreva um comportamento pessoal…"
              className="h-11 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm focus:border-[var(--accent-amber)] focus:outline-none"
            />
            <button
              type="submit"
              className="touch-btn-sm rounded-xl bg-[var(--accent-amber)] px-3.5 text-[#111318]"
              aria-label="Adicionar comportamento pessoal"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs">
            <summary className="cursor-pointer font-medium text-[var(--text-secondary)]">
              <Sparkles className="mr-1 inline h-3.5 w-3.5 text-[var(--accent-amber)]" />
              Ver exemplos inspiradores do livro
            </summary>
            <div className="mt-2 space-y-1.5">
              {EXEMPLOS_PESSOAIS.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    void adicionarComportamentoPessoal(ex)
                    setToast('Exemplo adicionado aos comportamentos pessoais.')
                  }}
                  className="block w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-left text-[var(--text-secondary)] hover:border-[var(--accent-amber)]/50 hover:text-[var(--text-primary)]"
                >
                  + {ex}
                </button>
              ))}
            </div>
          </details>
        </section>
      </div>
    </Drawer>
  )
}
