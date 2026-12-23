/**
 * Índice vivo e Busca estritamente anti-spoiler: exibe somente cartões já destravados.
 */
import { useState } from 'react'
import { MapPin, Search } from 'lucide-react'
import {
  buscarCartoesDestravados,
  ESTADOS_SALA,
  type EstadoSala,
} from '../../domain/search/buscarDesbloqueados'
import { useAppStore } from '../../stores/useAppStore'
import { Drawer } from '../../ui/Overlay'

interface SearchDrawerProps {
  open: boolean
  onClose: () => void
}

export function SearchDrawer({ open, onClose }: SearchDrawerProps) {
  const { capituloAtivo, progresso, entrarCartao } = useAppStore()
  const [query, setQuery] = useState('')
  const [filtroEstado, setFiltroEstado] = useState<EstadoSala | 'todos'>('todos')

  if (!capituloAtivo || !progresso) return null

  const resultados = buscarCartoesDestravados(
    capituloAtivo.pacote.cartoes,
    new Set(progresso.cartoesDestravados),
    new Set(progresso.titulosRevelados),
    progresso.mascarasReveladas,
    query,
    filtroEstado,
    progresso.estadosSalas
  )

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Índice & Busca Anti-Spoiler"
      subtitle={`Indexando apenas ${progresso.cartoesDestravados.length} cartão(ões) destravado(s) e tarjas reveladas`}
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar em salas destravadas…"
            className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] pl-10 pr-3 text-sm focus:border-[var(--accent-amber)] focus:outline-none"
          />
        </div>

        <select
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value as EstadoSala | 'todos')}
          aria-label="Filtrar por estado"
          className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-xs"
        >
          <option value="todos">Todos os estados</option>
          {ESTADOS_SALA.map((st) => (
            <option key={st.id} value={st.id}>
              {st.rotulo}
            </option>
          ))}
        </select>

        {resultados.length === 0 ? (
          <p className="py-8 text-center text-xs text-[var(--text-muted)]">
            Nenhum cartão destravado corresponde à busca.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {resultados.map((r) => {
              const atual = r.id === progresso.salaAtualId
              const rotuloEstado = ESTADOS_SALA.find((e) => e.id === r.estado)?.rotulo
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => {
                      void entrarCartao(r.id, false)
                      onClose()
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition-colors ${
                      atual
                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] hover:border-[var(--accent-amber)]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                        {atual && <MapPin className="h-4 w-4 text-[var(--accent-amber)]" />}
                        <span>{r.tituloNeutro}</span>
                        {r.tituloOriginal && (
                          <span className="text-xs font-normal text-[var(--text-secondary)]">
                            ({r.tituloOriginal})
                          </span>
                        )}
                      </div>
                      <span className="rounded-md bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                        {rotuloEstado}
                      </span>
                    </div>
                    {r.trecho && (
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--text-secondary)]">
                        {r.trecho}
                      </p>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Drawer>
  )
}
