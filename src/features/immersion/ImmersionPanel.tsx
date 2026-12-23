/**
 * Tabela de Imersão Sensorial (1d6) + acesso opcional às 6 tabelas estendidas oficiais.
 */
import { useState } from 'react'
import { Eye, Sparkles } from 'lucide-react'
import { IMERSAO_BASICA, type SentidoBasico, type SentidoId } from '../../content/rules-dmy/imersao'
import {
  rolarImersaoBasica,
  rolarImersaoEstendida,
  type ResultadoImersaoEstendida,
} from '../../domain/rules/imersao'
import { DiceInput } from '../../ui/DiceInput'

export function ImmersionPanel() {
  const [sentido, setSentido] = useState<SentidoBasico | null>(null)
  const [estendidoAberto, setEstendidoAberto] = useState(false)
  const [ambienteSom, setAmbienteSom] = useState<'subterraneo' | 'assentamento'>('subterraneo')
  const [modoVisao, setModoVisao] = useState<'ambiente' | 'npc'>('ambiente')
  const [incluirIntensidade, setIncluirIntensidade] = useState(true)
  const [detalheEstendido, setDetalheEstendido] = useState<ResultadoImersaoEstendida | null>(null)

  const handleBasica = (valor: number) => {
    setSentido(rolarImersaoBasica(valor))
    setDetalheEstendido(null)
  }

  const rolarEstendida = (id: SentidoId) => {
    const res = rolarImersaoEstendida(id, { ambienteSom, modoVisao, incluirIntensidade })
    setSentido(res.sentido)
    setDetalheEstendido(res)
  }

  return (
    <div className="space-y-4">
      <p className="text-xs text-[var(--text-secondary)]">
        Role ao entrar em uma descrição em caixa ou quando quiser aprofundar a cena na imaginação.
      </p>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <DiceInput
          label="Rolar Imersão (1d6)"
          min={1}
          max={6}
          onResult={(v) => handleBasica(v)}
        />
        <button
          type="button"
          onClick={() => setEstendidoAberto((v) => !v)}
          className={`touch-btn-sm inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-medium ${
            estendidoAberto
              ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
              : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          {estendidoAberto ? 'Ocultar estendidas' : 'Tabelas estendidas'}
        </button>
      </div>

      {sentido && (
        <div className="rounded-2xl border border-[var(--accent-amber)]/45 bg-[var(--accent-amber-soft)] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
            <Eye className="h-4 w-4" />
            d6 = {sentido.id}
          </div>
          <div className="mt-1 text-xl font-bold text-[var(--text-primary)]">{sentido.nome}</div>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">{sentido.exemplos}</p>
          {detalheEstendido && (
            <div className="mt-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-sm">
              <div className="font-semibold text-[var(--accent-amber)]">
                {detalheEstendido.titulo}
              </div>
              <p className="mt-1 text-xs text-[var(--text-primary)]">{detalheEstendido.detalhe}</p>
              <p className="mt-1 font-mono text-[10px] text-[var(--text-muted)]">
                Dados: {detalheEstendido.dados}
              </p>
            </div>
          )}
          {!detalheEstendido && (
            <button
              type="button"
              onClick={() => rolarEstendida(sentido.id)}
              className="mt-3 inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/50 bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--accent-amber)]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Sem ideias? Rolar na tabela estendida de {sentido.nome}
            </button>
          )}
        </div>
      )}

      {/* Visão rápida 1–6 */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {IMERSAO_BASICA.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              if (estendidoAberto) rolarEstendida(s.id)
              else handleBasica(s.id)
            }}
            className="touch-btn-sm rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-2.5 text-left text-xs hover:border-[var(--accent-amber)]/50"
          >
            <span className="font-bold text-[var(--accent-amber)]">{s.id}.</span>{' '}
            <span className="font-medium text-[var(--text-primary)]">{s.nome}</span>
          </button>
        ))}
      </div>

      {estendidoAberto && (
        <div className="space-y-3 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] p-3.5 text-xs">
          <div className="font-semibold text-[var(--text-primary)]">Opções das 6 tabelas estendidas</div>
          <div className="flex flex-wrap gap-3">
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--text-secondary)]">Som:</span>
              <select
                value={ambienteSom}
                onChange={(e) => setAmbienteSom(e.target.value as 'subterraneo' | 'assentamento')}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1"
              >
                <option value="subterraneo">Subterrâneo / Ermos</option>
                <option value="assentamento">Vila / Cidade</option>
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              <span className="text-[var(--text-secondary)]">Visão:</span>
              <select
                value={modoVisao}
                onChange={(e) => setModoVisao(e.target.value as 'ambiente' | 'npc')}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-1"
              >
                <option value="ambiente">Ambiente (2d20)</option>
                <option value="npc">Inimigo / NPC (d10×d6)</option>
              </select>
            </label>
            <label className="flex cursor-pointer items-center gap-1.5 text-[var(--text-secondary)]">
              <input
                type="checkbox"
                checked={incluirIntensidade}
                onChange={(e) => setIncluirIntensidade(e.target.checked)}
                className="accent-[var(--accent-amber)]"
              />
              Incluir intensidade (d10)
            </label>
          </div>
          <p className="text-[11px] text-[var(--text-muted)]">
            Toque em qualquer um dos 6 cartões acima para sortear direto na tabela estendida correspondente.
          </p>
        </div>
      )}
    </div>
  )
}
