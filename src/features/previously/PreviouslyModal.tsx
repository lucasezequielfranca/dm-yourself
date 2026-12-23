/**
 * Tela "Anteriormente na campanha" (Doc §3.1):
 * sala atual, acompanhantes, missões abertas e últimas 3 decisões registradas.
 */
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Check, Compass, Play, Plus, ScrollText, Trash2, Users } from 'lucide-react'
import { db } from '../../data/db'
import { useAppStore } from '../../stores/useAppStore'
import { Modal } from '../../ui/Overlay'

interface PreviouslyModalProps {
  open: boolean
  onClose: () => void
}

export function PreviouslyModal({ open, onClose }: PreviouslyModalProps) {
  const {
    campanha,
    capituloAtivo,
    progresso,
    atualizarAcompanhantes,
    adicionarMissao,
    alternarMissao,
    removerMissao,
  } = useAppStore()

  const [novoAcomp, setNovoAcomp] = useState('')
  const [novaMissao, setNovaMissao] = useState('')

  const ultimasDecisoes = useLiveQuery(
    async () => {
      if (!campanha || !open) return []
      const todas = await db.journal.where('campanhaId').equals(campanha.id).toArray()
      return todas
        .filter((j) => j.tipo === 'decisao')
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, 3)
    },
    [campanha?.id, open],
    []
  )

  if (!campanha || !capituloAtivo || !progresso) return null

  const salaAtual = capituloAtivo.pacote.cartoes.find((c) => c.id === progresso.salaAtualId)
  const tituloRevelado = salaAtual && progresso.titulosRevelados.includes(salaAtual.id)
  const missoesAbertas = progresso.missoes.filter((m) => !m.concluida)

  const addAcomp = (e: React.FormEvent) => {
    e.preventDefault()
    const nome = novoAcomp.trim()
    if (!nome) return
    void atualizarAcompanhantes([...progresso.acompanhantes, nome])
    setNovoAcomp('')
  }

  const addMissao = (e: React.FormEvent) => {
    e.preventDefault()
    if (!novaMissao.trim()) return
    void adicionarMissao(novaMissao)
    setNovaMissao('')
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Anteriormente na campanha"
      subtitle={campanha.nome}
    >
      <div className="space-y-5">
        {/* Sala atual */}
        <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[var(--accent-amber)]">
            <Compass className="h-3.5 w-3.5" />
            Onde você parou
          </div>
          <div className="mt-1 text-base font-semibold text-[var(--text-primary)]">
            {salaAtual?.titulo_neutro ?? progresso.salaAtualId}
            {tituloRevelado && salaAtual?.titulo_original_oculto && (
              <span className="ml-2 text-sm font-normal text-[var(--text-secondary)]">
                ({salaAtual.titulo_original_oculto})
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-[var(--text-secondary)]">
            {progresso.ticks} ticks ({progresso.ticks * 5} min) · Período: {progresso.periodoDia} · Hero's Luck: {progresso.herosLuck}/3 · Hindsight: {progresso.hindsight}/3
          </div>
        </section>

        {/* Últimas 3 decisões */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <ScrollText className="h-3.5 w-3.5" />
            Últimas 3 decisões registradas
          </div>
          {ultimasDecisoes.length === 0 ? (
            <p className="rounded-xl bg-[var(--bg-inset)] px-3 py-2.5 text-xs text-[var(--text-muted)]">
              Nenhuma decisão vinculante registrada ainda.
            </p>
          ) : (
            <ul className="space-y-2">
              {ultimasDecisoes.map((d) => (
                <li
                  key={d.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs"
                >
                  <div className="font-medium text-[var(--accent-amber)]">{d.titulo}</div>
                  <div className="mt-0.5 text-[var(--text-primary)]">{d.detalhe}</div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Acompanhantes */}
        <section className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Users className="h-3.5 w-3.5" />
            Acompanhantes
          </div>
          <div className="flex flex-wrap gap-2">
            {progresso.acompanhantes.map((nome, idx) => (
              <span
                key={`${nome}-${idx}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs text-[var(--text-primary)]"
              >
                {nome}
                <button
                  type="button"
                  aria-label={`Remover ${nome}`}
                  onClick={() =>
                    void atualizarAcompanhantes(progresso.acompanhantes.filter((_, i) => i !== idx))
                  }
                  className="text-[var(--text-muted)] hover:text-[var(--accent-red)]"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
          <form onSubmit={addAcomp} className="flex gap-2">
            <input
              value={novoAcomp}
              onChange={(e) => setNovoAcomp(e.target.value)}
              placeholder="Adicionar acompanhante…"
              className="h-11 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm focus:border-[var(--accent-amber)] focus:outline-none"
            />
            <button
              type="submit"
              className="touch-btn-sm rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-[var(--text-primary)]"
              aria-label="Adicionar acompanhante"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </section>

        {/* Missões abertas */}
        <section className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Missões abertas ({missoesAbertas.length})
          </div>
          {progresso.missoes.length > 0 && (
            <ul className="space-y-1.5">
              {progresso.missoes.map((m) => (
                <li
                  key={m.id}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs"
                >
                  <button
                    type="button"
                    onClick={() => void alternarMissao(m.id)}
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${
                      m.concluida
                        ? 'border-[var(--accent-green)] bg-[var(--accent-green)]/20 text-[var(--accent-green)]'
                        : 'border-[var(--border-strong)]'
                    }`}
                    aria-label="Alternar conclusão"
                  >
                    {m.concluida && <Check className="h-3.5 w-3.5" />}
                  </button>
                  <span className={`flex-1 ${m.concluida ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                    {m.texto}
                  </span>
                  <button
                    type="button"
                    onClick={() => void removerMissao(m.id)}
                    className="text-[var(--text-muted)] hover:text-[var(--accent-red)]"
                    aria-label="Remover missão"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <form onSubmit={addMissao} className="flex gap-2">
            <input
              value={novaMissao}
              onChange={(e) => setNovaMissao(e.target.value)}
              placeholder="Nova missão ou gancho…"
              className="h-11 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm focus:border-[var(--accent-amber)] focus:outline-none"
            />
            <button
              type="submit"
              className="touch-btn-sm rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3"
              aria-label="Adicionar missão"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </section>

        <button
          type="button"
          onClick={onClose}
          className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] text-sm font-semibold text-[#111318] hover:brightness-105"
        >
          <Play className="h-4 w-4" />
          Retomar Mesa
        </button>
      </div>
    </Modal>
  )
}
