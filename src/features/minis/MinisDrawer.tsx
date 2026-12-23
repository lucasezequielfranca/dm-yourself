/**
 * Guia de Miniaturas e Acervo Global Anti-Spoiler (Doc §3.6).
 * Chefes/reviravoltas com `spoiler_oculto: true` exibem apenas o tamanho da base atrás de RevealGuard.
 */
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Boxes, Plus, Trash2 } from 'lucide-react'
import { db } from '../../data/db'
import {
  calcularDemandaMiniaturas,
  normalizarNomeCriatura,
} from '../../domain/minis/miniaturas'
import { TAMANHOS_BASE, TAMANHO_LABEL, type TamanhoBase } from '../../domain/schema/pacote'
import { useAppStore } from '../../stores/useAppStore'
import { Drawer } from '../../ui/Overlay'
import { RevealGuard } from '../../ui/RevealGuard'

interface MinisDrawerProps {
  open: boolean
  onClose: () => void
  modoGlobal?: boolean
}

export function MinisDrawer({ open, onClose, modoGlobal = false }: MinisDrawerProps) {
  const { capituloAtivo, progresso, revelarChefeMiniatura, setToast } = useAppStore()
  const [aba, setAba] = useState<'demanda' | 'acervo'>(
    modoGlobal || !capituloAtivo ? 'acervo' : 'demanda'
  )
  const [soFaltantes, setSoFaltantes] = useState(false)
  const [buscaAcervo, setBuscaAcervo] = useState('')
  const [novaCriatura, setNovaCriatura] = useState('')
  const [novaQtd, setNovaQtd] = useState('1')
  const [novaBase, setNovaBase] = useState<TamanhoBase>('Medio')

  const acervo = useLiveQuery(() => db.minis.orderBy('nomeNormalizado').toArray(), [], [])

  const abaEfetiva = modoGlobal || !capituloAtivo ? 'acervo' : aba

  const demanda =
    capituloAtivo && progresso
      ? calcularDemandaMiniaturas(
          capituloAtivo.capituloId,
          capituloAtivo.pacote.miniaturas_capitulo,
          acervo,
          new Set(progresso.minisChefesRevelados)
        )
      : []

  const demandaFiltrada = soFaltantes
    ? demanda.filter((item) => item.oculta || item.faltando > 0)
    : demanda

  const acervoFiltrado = buscaAcervo.trim()
    ? acervo.filter((m) =>
        m.nomeNormalizado.includes(normalizarNomeCriatura(buscaAcervo))
      )
    : acervo

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    const nome = novaCriatura.trim()
    if (!nome) return
    const norm = normalizarNomeCriatura(nome)
    const qtd = Math.max(0, parseInt(novaQtd, 10) || 1)
    const existente = acervo.find((m) => m.nomeNormalizado === norm)
    if (existente && existente.id !== undefined) {
      await db.minis.update(existente.id, { quantidade: existente.quantidade + qtd, tamanhoBase: novaBase })
    } else {
      await db.minis.add({ criatura: nome, nomeNormalizado: norm, quantidade: qtd, tamanhoBase: novaBase })
    }
    setNovaCriatura('')
    setNovaQtd('1')
    setToast(`Acervo atualizado: ${nome}.`)
  }

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Miniaturas & Acervo Global"
      subtitle={capituloAtivo && !modoGlobal ? `Demanda (máximo simultâneo) · ${capituloAtivo.pacote.capitulo_nome}` : 'Lista compartilhada entre todas as campanhas'}
    >
      <div className="space-y-4">
        {!modoGlobal && capituloAtivo && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setAba('demanda')}
              className={`touch-btn-sm rounded-xl border text-xs font-semibold ${
                abaEfetiva === 'demanda'
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              Demanda do Capítulo
            </button>
            <button
              type="button"
              onClick={() => setAba('acervo')}
              className={`touch-btn-sm rounded-xl border text-xs font-semibold ${
                abaEfetiva === 'acervo'
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              Acervo Global ({acervo.length})
            </button>
          </div>
        )}

        {abaEfetiva === 'demanda' && (
          <div className="space-y-3">
            <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={soFaltantes}
                onChange={(e) => setSoFaltantes(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent-amber)]"
              />
              Mostrar apenas o que falta imprimir/pintar (e bases ocultas)
            </label>

            {demandaFiltrada.length === 0 ? (
              <div className="rounded-xl bg-[var(--bg-inset)] p-6 text-center text-xs text-[var(--text-muted)]">
                <Boxes className="mx-auto mb-2 h-7 w-7 opacity-60" />
                Nenhuma miniatura pendente nesta lista.
              </div>
            ) : (
              <ul className="space-y-2.5">
                {demandaFiltrada.map((item) => {
                  if (item.oculta) {
                    return (
                      <li key={item.idChave}>
                        <RevealGuard
                          revealed={false}
                          onReveal={() => void revelarChefeMiniatura(item.idChave)}
                          label={`Criatura oculta — Base: ${TAMANHO_LABEL[item.tamanhoBase]} (×${item.maxSimultaneo})`}
                          badge="Chefe / Spoiler"
                          renderRevealed={() => null}
                        />
                      </li>
                    )
                  }
                  return (
                    <li
                      key={item.idChave}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-3.5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                          {item.criatura}
                        </div>
                        <div className="text-xs text-[var(--text-secondary)]">
                          Base: {TAMANHO_LABEL[item.tamanhoBase]} · Máx. simultâneo: {item.maxSimultaneo} · No acervo: {item.noAcervo}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          item.faltando > 0
                            ? 'bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
                            : 'bg-[var(--accent-green)]/15 text-[var(--accent-green)]'
                        }`}
                      >
                        {item.faltando > 0 ? `Faltam ${item.faltando}` : 'Completo'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}

        {abaEfetiva === 'acervo' && (
          <div className="space-y-3">
            <form onSubmit={handleAdd} className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                Adicionar miniatura ao acervo global
              </div>
              <input
                value={novaCriatura}
                onChange={(e) => setNovaCriatura(e.target.value)}
                placeholder="Ex.: Goblin, Rato-Goblin Saqueador…"
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-sm"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={0}
                  value={novaQtd}
                  onChange={(e) => setNovaQtd(e.target.value)}
                  aria-label="Quantidade"
                  className="h-11 w-20 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] text-center text-sm"
                />
                <select
                  value={novaBase}
                  onChange={(e) => setNovaBase(e.target.value as TamanhoBase)}
                  aria-label="Tamanho da base"
                  className="h-11 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
                >
                  {TAMANHOS_BASE.map((t) => (
                    <option key={t} value={t}>
                      Base: {TAMANHO_LABEL[t]}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="touch-btn-sm inline-flex items-center gap-1 rounded-xl bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[#111318]"
                >
                  <Plus className="h-4 w-4" />
                  Salvar
                </button>
              </div>
            </form>

            <input
              value={buscaAcervo}
              onChange={(e) => setBuscaAcervo(e.target.value)}
              placeholder="Filtrar acervo…"
              className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-xs"
            />

            {acervoFiltrado.length === 0 ? (
              <p className="py-6 text-center text-xs text-[var(--text-muted)]">
                Nenhuma miniatura cadastrada ainda.
              </p>
            ) : (
              <ul className="space-y-2">
                {acervoFiltrado.map((m) => (
                  <li
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--text-primary)]">{m.criatura}</div>
                      {m.tamanhoBase && (
                        <div className="text-[11px] text-[var(--text-muted)]">
                          Base {TAMANHO_LABEL[m.tamanhoBase]}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          m.id !== undefined &&
                          void db.minis.update(m.id, { quantidade: Math.max(0, m.quantidade - 1) })
                        }
                        className="h-9 w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] font-bold"
                      >
                        −
                      </button>
                      <span className="w-8 text-center font-bold text-[var(--accent-amber)]">
                        {m.quantidade}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          m.id !== undefined &&
                          void db.minis.update(m.id, { quantidade: m.quantidade + 1 })
                        }
                        className="h-9 w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] font-bold"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        aria-label={`Remover ${m.criatura}`}
                        onClick={() => m.id !== undefined && void db.minis.delete(m.id)}
                        className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-red)]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </Drawer>
  )
}
