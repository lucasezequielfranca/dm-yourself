/**
 * Oráculo Mínimo de CD (MinDCO — 1d6) + tabela de referência social (Doc §3.4.E).
 */
import { useState } from 'react'
import { Minus, Plus, Sparkles } from 'lucide-react'
import { ESCALA_MINDCO, LEMBRETE_PISTA_OBRIGATORIA } from '../../content/rules-dmy/oraculo'
import { quantidadeDadosMinDCO, rolarMinDCO, type ResultadoMinDCO } from '../../domain/rules/oraculo'
import { useAppStore } from '../../stores/useAppStore'

function Stepper({
  label,
  value,
  onChange,
  sub,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  sub: string
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-3 py-2">
      <div className="min-w-0">
        <div className="text-xs font-medium text-[var(--text-primary)]">{label}</div>
        <div className="text-[10px] text-[var(--text-muted)]">{sub}</div>
      </div>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onChange(Math.max(0, value - 1))}
          aria-label={`Diminuir ${label}`}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <span className="w-6 text-center text-sm font-bold text-[var(--accent-amber)]">{value}</span>
        <button
          type="button"
          onClick={() => onChange(Math.min(5, value + 1))}
          aria-label={`Aumentar ${label}`}
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

export function OraclePanel() {
  const { adicionarDiario } = useAppStore()
  const [pergunta, setPergunta] = useState('')
  const [menoresPos, setMenoresPos] = useState(0)
  const [menoresNeg, setMenoresNeg] = useState(0)
  const [maioresPos, setMaioresPos] = useState(0)
  const [maioresNeg, setMaioresNeg] = useState(0)
  const [modoFisico, setModoFisico] = useState(false)
  const [dadosFisicosTxt, setDadosFisicosTxt] = useState('')
  const [resultado, setResultado] = useState<ResultadoMinDCO | null>(null)

  const infoDados = quantidadeDadosMinDCO(menoresPos, menoresNeg)
  const modMaiores = maioresPos - maioresNeg

  const executar = async () => {
    const fisicos = modoFisico
      ? dadosFisicosTxt
          .split(/[\s,;]+/)
          .map((x) => parseInt(x, 10))
          .filter((n) => !Number.isNaN(n) && n >= 1 && n <= 6)
      : undefined
    const res = rolarMinDCO({
      menoresPos,
      menoresNeg,
      maioresPos,
      maioresNeg,
      dadosFisicos: fisicos && fisicos.length > 0 ? fisicos : undefined,
    })
    setResultado(res)
    if (pergunta.trim()) {
      await adicionarDiario(
        'auto',
        `Oráculo MinDCO: ${res.faixa.resposta} (CD ${res.faixa.cd})`,
        `"${pergunta.trim()}" — dados [${res.dadosRolados.join(', ')}]${modMaiores ? ` ${modMaiores > 0 ? `+${modMaiores}` : modMaiores}` : ''}`
      )
    }
  }

  return (
    <div className="space-y-4">
      <input
        value={pergunta}
        onChange={(e) => setPergunta(e.target.value)}
        placeholder="Pergunta opcional (ex.: Há uma janela nos fundos?)"
        className="h-12 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm focus:border-[var(--accent-amber)] focus:outline-none"
      />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Stepper label="Fator menor (+)" sub="Vantagem (1d6 extra)" value={menoresPos} onChange={setMenoresPos} />
        <Stepper label="Fator menor (−)" sub="Desvantagem (1d6 extra)" value={menoresNeg} onChange={setMenoresNeg} />
        <Stepper label="Fator maior (+1)" sub="Soma +1 ao resultado" value={maioresPos} onChange={setMaioresPos} />
        <Stepper label="Fator maior (−1)" sub="Subtrai 1 do resultado" value={maioresNeg} onChange={setMaioresNeg} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--bg-inset)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
        <span>
          Rolagem: <strong className="text-[var(--text-primary)]">{infoDados.qtdDados}d6</strong> ({infoDados.modo})
          {modMaiores !== 0 && (
            <>
              {' '}
              <strong className="text-[var(--accent-amber)]">
                {modMaiores > 0 ? `+${modMaiores}` : modMaiores}
              </strong>
            </>
          )}
        </span>
        <label className="flex cursor-pointer items-center gap-2">
          <input
            type="checkbox"
            checked={modoFisico}
            onChange={(e) => setModoFisico(e.target.checked)}
            className="h-4 w-4 accent-[var(--accent-amber)]"
          />
          Digitar dado(s) físico(s)
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {modoFisico && (
          <input
            value={dadosFisicosTxt}
            onChange={(e) => setDadosFisicosTxt(e.target.value)}
            placeholder={`Ex.: ${Array(infoDados.qtdDados).fill('4').join(', ')}`}
            aria-label="Resultados dos dados d6 físicos"
            className="h-12 flex-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm"
          />
        )}
        <button
          type="button"
          onClick={() => void executar()}
          className="touch-btn inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#111318]"
        >
          <Sparkles className="h-4 w-4" />
          Consultar Oráculo
        </button>
        <button
          type="button"
          onClick={() => {
            setMenoresPos(0)
            setMenoresNeg(0)
            setMaioresPos(0)
            setMaioresNeg(0)
            setDadosFisicosTxt('')
            setResultado(null)
          }}
          className="touch-btn rounded-xl border border-[var(--border-strong)] px-4 text-xs text-[var(--text-secondary)]"
        >
          Zerar
        </button>
      </div>

      {resultado && (
        <div
          data-testid="oracle-result"
          className="rounded-2xl border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] p-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div className="text-2xl font-bold text-[var(--accent-amber)]">
              {resultado.faixa.resposta}
            </div>
            <div className="rounded-lg bg-[var(--bg-surface)] px-3 py-1 text-sm font-semibold text-[var(--text-primary)]">
              CD {resultado.faixa.cd} ({resultado.faixa.dificuldade})
            </div>
          </div>
          <p className="mt-1.5 text-sm text-[var(--text-primary)]">{resultado.faixa.exemplo}</p>
          <p className="mt-2 text-xs text-[var(--text-secondary)]">
            Dados: [{resultado.dadosRolados.join(', ')}] → escolhido {resultado.dadoEscolhido}
            {resultado.modificadorMaiores !== 0 &&
              ` ${resultado.modificadorMaiores > 0 ? '+' : ''}${resultado.modificadorMaiores}`}{' '}
            = <strong>{resultado.resultadoFinal}</strong>
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--accent-amber)]/25 pt-2.5 text-[11px]">
            <span className="text-[var(--text-secondary)]">
              Para definir a CD de uma tarefa recém-liberada, faça uma 2ª rolagem (p. 46):
            </span>
            <button
              type="button"
              onClick={() => void executar()}
              className="rounded-lg border border-[var(--accent-amber)]/50 bg-[var(--bg-surface)] px-2.5 py-1 font-medium text-[var(--accent-amber)] hover:bg-[var(--accent-amber-soft)]"
            >
              Rolar CD (2ª rolagem)
            </button>
          </div>
        </div>
      )}

      {/* Referência oficial */}
      <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3 text-xs">
        <summary className="cursor-pointer font-semibold text-[var(--text-secondary)]">
          Escala completa MinDCO &amp; Persuasão / Intimidação / Enganação (CD 5–30)
        </summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full border-collapse text-left text-[11px]">
            <thead>
              <tr className="border-b border-[var(--border-strong)] text-[var(--text-muted)]">
                <th className="py-1.5 pr-2">d6</th>
                <th className="py-1.5 pr-2">Oráculo</th>
                <th className="py-1.5 pr-2">CD</th>
                <th className="py-1.5">Risco/Sacrifício (Social)</th>
              </tr>
            </thead>
            <tbody>
              {ESCALA_MINDCO.map((f) => (
                <tr key={f.valor} className="border-b border-[var(--border-subtle)]/60">
                  <td className="py-1.5 pr-2 font-mono">{f.rotulo}</td>
                  <td className="py-1.5 pr-2 font-medium text-[var(--text-primary)]">{f.resposta}</td>
                  <td className="py-1.5 pr-2 font-semibold text-[var(--accent-amber)]">{f.cd}</td>
                  <td className="py-1.5 text-[var(--text-secondary)]">{f.riscoSocial}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2.5 rounded-lg border border-[var(--accent-blue)]/30 bg-[var(--accent-blue)]/10 p-2 text-[var(--text-secondary)]">
          {LEMBRETE_PISTA_OBRIGATORIA}
        </p>
      </details>
    </div>
  )
}
