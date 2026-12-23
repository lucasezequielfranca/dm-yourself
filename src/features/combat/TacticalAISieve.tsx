/**
 * Peneira de IA Tática interativa (tabela Básica + 9 arquétipos oficiais).
 * Avalia os gatilhos de cima para baixo e destaca a primeira linha verdadeira.
 */
import { useEffect, useMemo, useState } from 'react'
import { Brain, CheckCircle2 } from 'lucide-react'
import {
  colunaPorNome,
  ROTULO_GATILHO,
  ROTULO_REQUISITO,
  TABELAS_IA,
  tabelaPorArquetipo,
  type Requisito,
} from '../../content/rules-dmy/iaTatica'
import { avaliarPeneiraIA, requisitosDaColuna } from '../../domain/combat/peneiraIA'

interface TacticalAISieveProps {
  arquetipoInicial?: string
  nomeCriatura?: string
  pvBaixoInicial?: boolean
  rodadaInicial?: number
}

export function TacticalAISieve({
  arquetipoInicial,
  nomeCriatura,
  pvBaixoInicial = false,
  rodadaInicial = 1,
}: TacticalAISieveProps) {
  const tabelaDefault = useMemo(() => tabelaPorArquetipo(arquetipoInicial), [arquetipoInicial])
  const [tabelaId, setTabelaId] = useState(tabelaDefault.id)
  const [colunaIdx, setColunaIdx] = useState(() =>
    nomeCriatura ? colunaPorNome(tabelaDefault, nomeCriatura) : 0
  )
  const [pvBaixo, setPvBaixo] = useState(pvBaixoInicial)
  const [rodada, setRodada] = useState(rodadaInicial)
  const [emCorpoACorpo, setEmCorpoACorpo] = useState(false)
  const [alcanceMelee, setAlcanceMelee] = useState(false)
  const [alcanceDist, setAlcanceDist] = useState(true)
  const [temMelee, setTemMelee] = useState(true)
  const [temDist, setTemDist] = useState(true)
  const [soproPronto, setSoproPronto] = useState(false)
  const [reqs, setReqs] = useState<Partial<Record<Requisito, boolean>>>({})

  useEffect(() => {
    const t = tabelaPorArquetipo(arquetipoInicial)
    setTabelaId(t.id)
    setColunaIdx(nomeCriatura ? colunaPorNome(t, nomeCriatura) : 0)
    setPvBaixo(pvBaixoInicial)
    setRodada(rodadaInicial)
  }, [arquetipoInicial, nomeCriatura, pvBaixoInicial, rodadaInicial])

  const tabela = TABELAS_IA.find((t) => t.id === tabelaId) ?? TABELAS_IA[0]
  const colSegura = Math.min(colunaIdx, tabela.colunas.length - 1)
  const reqsDaColuna = requisitosDaColuna(tabela, colSegura)

  const resultado = avaliarPeneiraIA(tabela, colSegura, {
    pvBaixo,
    rodada,
    emCorpoACorpo,
    alcanceCorpoACorpoMais: alcanceMelee,
    alcanceDistanciaMais: alcanceDist,
    temCorpoACorpo: temMelee,
    temDistancia: temDist,
    soproPronto,
    requisitos: reqs,
  })

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)]">Tabela (Básica + 9 arquétipos)</span>
          <select
            value={tabelaId}
            onChange={(e) => {
              setTabelaId(e.target.value)
              setColunaIdx(0)
              setReqs({})
            }}
            className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm"
          >
            {TABELAS_IA.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nome}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-xs">
          <span className="text-[var(--text-secondary)]">Tipo / Coluna</span>
          <select
            value={colSegura}
            onChange={(e) => {
              setColunaIdx(parseInt(e.target.value, 10))
              setReqs({})
            }}
            className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm"
          >
            {tabela.colunas.map((c, idx) => (
              <option key={c} value={idx}>
                {c}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Estado tático do inimigo */}
      <div className="grid grid-cols-2 gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs sm:grid-cols-3">
        {[
          { label: 'PV baixo (≤ 33%)', checked: pvBaixo, set: setPvBaixo },
          { label: 'Em corpo a corpo', checked: emCorpoACorpo, set: setEmCorpoACorpo },
          { label: 'Alcance corpo a corpo+', checked: alcanceMelee, set: setAlcanceMelee },
          { label: 'Alcance à distância+', checked: alcanceDist, set: setAlcanceDist },
          { label: 'Tem ataque corpo a corpo', checked: temMelee, set: setTemMelee },
          { label: 'Tem ataque à distância', checked: temDist, set: setTemDist },
        ].map((item) => (
          <label key={item.label} className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={item.checked}
              onChange={(e) => item.set(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-amber)]"
            />
            <span>{item.label}</span>
          </label>
        ))}
        {tabela.id === 'dragoes' && (
          <label className="flex cursor-pointer items-center gap-2 text-[var(--accent-amber)]">
            <input
              type="checkbox"
              checked={soproPronto}
              onChange={(e) => setSoproPronto(e.target.checked)}
              className="h-4 w-4 accent-[var(--accent-amber)]"
            />
            Sopro pronto
          </label>
        )}
        <label className="flex items-center gap-2">
          <span className="text-[var(--text-secondary)]">Rodada:</span>
          <input
            type="number"
            min={1}
            max={99}
            value={rodada}
            onChange={(e) => setRodada(Math.max(1, parseInt(e.target.value, 10) || 1))}
            className="h-8 w-14 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-center"
          />
        </label>
        {reqsDaColuna.map((r) => (
          <label key={r} className="col-span-2 flex cursor-pointer items-center gap-2 text-[var(--accent-blue)] sm:col-span-3">
            <input
              type="checkbox"
              checked={Boolean(reqs[r])}
              onChange={(e) => setReqs((prev) => ({ ...prev, [r]: e.target.checked }))}
              className="h-4 w-4 accent-[var(--accent-blue)]"
            />
            {ROTULO_REQUISITO[r]}
          </label>
        ))}
      </div>

      {/* Resultado da peneira */}
      <div
        data-testid="ai-sieve-result"
        className="rounded-2xl border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] p-4"
      >
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
          <Brain className="h-4 w-4" />
          Ação escolhida pela Peneira
        </div>
        <div className="mt-1 text-lg font-bold text-[var(--text-primary)]">{resultado.acao}</div>
        <div className="mt-1 text-xs text-[var(--text-secondary)]">
          Gatilho vencedor: {resultado.rotuloGatilho}
        </div>
      </div>

      {/* Tabela completa com linha ativa destacada */}
      <div className="space-y-1.5">
        {tabela.linhas.map((linha, idx) => {
          const av = resultado.linhas[idx]
          const escolhida = av?.status === 'escolhida'
          return (
            <div
              key={`${linha.gatilho}-${idx}`}
              className={`flex items-start justify-between gap-3 rounded-xl border px-3 py-2 text-xs ${
                escolhida
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-inset)] opacity-75'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                  {escolhida && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />}
                  {idx + 1}. {ROTULO_GATILHO[linha.gatilho]}
                </div>
                <div className="mt-0.5 text-[var(--text-secondary)]">
                  {av?.acao ?? 'n/a (ignora e desce)'}
                </div>
              </div>
              <span className="shrink-0 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                {av?.status === 'escolhida'
                  ? 'ATIVA'
                  : av?.status === 'pulada_na'
                    ? 'n/a'
                    : av?.status === 'pulada_sem_ataque'
                      ? 'sem ataque'
                      : av?.status === 'pulada_requisito'
                        ? 'req. falso'
                        : av?.status === 'falsa'
                          ? 'falsa'
                          : '—'}
              </span>
            </div>
          )
        })}
      </div>

      {tabela.notas.length > 0 && (
        <ul className="space-y-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-[11px] text-[var(--text-secondary)]">
          {tabela.notas.map((n) => (
            <li key={n}>• {n}</li>
          ))}
        </ul>
      )}
    </div>
  )
}
