/**
 * Diário com registro automático, notas manuais, Flashback e Quick Rewind (DM Yourself pp. 17–18).
 */
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { History, Plus, Trash2 } from 'lucide-react'
import { db, type TipoJournal } from '../../data/db'
import { useAppStore } from '../../stores/useAppStore'
import { Drawer } from '../../ui/Overlay'

interface JournalDrawerProps {
  open: boolean
  onClose: () => void
}

const TIPO_META: Record<TipoJournal, { rotulo: string; cor: string }> = {
  auto: { rotulo: 'Automático', cor: 'text-[var(--text-muted)]' },
  decisao: { rotulo: 'Decisão', cor: 'text-[var(--accent-amber)]' },
  nota: { rotulo: 'Nota', cor: 'text-[var(--text-primary)]' },
  flashback: { rotulo: 'Flashback', cor: 'text-[var(--accent-blue)]' },
  rewind: { rotulo: 'Quick Rewind', cor: 'text-[var(--accent-green)]' },
}

export function JournalDrawer({ open, onClose }: JournalDrawerProps) {
  const { campanha, adicionarDiario, setToast } = useAppStore()
  const [filtro, setFiltro] = useState<'todos' | 'decisao' | 'flashback' | 'auto'>('todos')
  const [tipo, setTipo] = useState<TipoJournal>('nota')
  const [titulo, setTitulo] = useState('')
  const [detalhe, setDetalhe] = useState('')

  const entradas = useLiveQuery(
    async () => {
      if (!campanha || !open) return []
      const todas = await db.journal.where('campanhaId').equals(campanha.id).toArray()
      return todas.sort((a, b) => b.createdAt - a.createdAt)
    },
    [campanha?.id, open],
    []
  )

  if (!campanha) return null

  const filtradas = entradas.filter((e) => {
    if (filtro === 'todos') return true
    if (filtro === 'flashback') return e.tipo === 'flashback' || e.tipo === 'rewind'
    return e.tipo === filtro
  })

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!titulo.trim() && !detalhe.trim()) return
    await adicionarDiario(
      tipo,
      titulo.trim() || TIPO_META[tipo].rotulo,
      detalhe.trim()
    )
    setTitulo('')
    setDetalhe('')
    setToast(`Registro adicionado (${TIPO_META[tipo].rotulo}).`)
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Diário & Flashbacks"
      subtitle="Salas, decisões, notas, Flashbacks e Quick Rewinds"
    >
      <div className="space-y-4">
        <form onSubmit={handleAdd} className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {(['nota', 'decisao', 'flashback', 'rewind'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTipo(t)}
                className={`rounded-lg border px-2 py-2 text-xs font-medium ${
                  tipo === t
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                }`}
              >
                {TIPO_META[t].rotulo}
              </button>
            ))}
          </div>

          {(tipo === 'flashback' || tipo === 'rewind') && (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--accent-blue)]/30 bg-[var(--accent-blue)]/10 p-2 text-[11px] text-[var(--text-secondary)]">
              <History className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-blue)]" />
              <p>
                {tipo === 'flashback'
                  ? 'Flashback: cena completa de preparação que deveria ter ocorrido antes (jogue ou considere feita).'
                  : 'Quick Rewind: ajuste rápido após descobrir um detalhe omitido (ex.: rolar para ver se a chave estava num corpo saqueado).'}
              </p>
            </div>
          )}

          <input
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Título curto…"
            className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
          />
          <textarea
            rows={2}
            value={detalhe}
            onChange={(e) => setDetalhe(e.target.value)}
            placeholder="Detalhes do registro…"
            className="w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs"
          />
          <button
            type="submit"
            className="touch-btn-sm inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--accent-amber)] text-xs font-semibold text-[#111318]"
          >
            <Plus className="h-4 w-4" />
            Registrar no Diário
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'todos' as const, rotulo: 'Todos' },
            { id: 'decisao' as const, rotulo: 'Decisões' },
            { id: 'flashback' as const, rotulo: 'Flashback / Rewind' },
            { id: 'auto' as const, rotulo: 'Automático' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFiltro(f.id)}
              className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                filtro === f.id
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
              }`}
            >
              {f.rotulo}
            </button>
          ))}
        </div>

        {filtradas.length === 0 ? (
          <p className="py-6 text-center text-xs text-[var(--text-muted)]">
            Nenhum registro neste filtro.
          </p>
        ) : (
          <ul className="space-y-2">
            {filtradas.map((entry) => {
              const meta = TIPO_META[entry.tipo]
              return (
                <li
                  key={entry.id}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3 text-xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className={`font-semibold ${meta.cor}`}>{meta.rotulo}</span>
                      <span className="mx-1.5 text-[var(--text-muted)]">·</span>
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {new Date(entry.createdAt).toLocaleString('pt-BR', {
                          day: '2-digit',
                          month: '2-digit',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                    <button
                      type="button"
                      aria-label="Excluir entrada"
                      onClick={() => entry.id !== undefined && void db.journal.delete(entry.id)}
                      className="text-[var(--text-muted)] hover:text-[var(--accent-red)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="mt-1 font-semibold text-[var(--text-primary)]">{entry.titulo}</div>
                  {entry.detalhe && <p className="mt-0.5 text-[var(--text-secondary)]">{entry.detalhe}</p>}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Drawer>
  )
}
