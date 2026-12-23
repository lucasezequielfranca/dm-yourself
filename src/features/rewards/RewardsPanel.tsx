/**
 * Recompensas & Serviços em Assentamentos (DM Yourself, pp. 43–44) —
 * calculadoras rápidas sem virar ficha automatizada.
 */
import { useState } from 'react'
import { Coins, Sparkles, Store, Users } from 'lucide-react'
import {
  calcularServicoMagiaNpc,
  calcularXpSoloPorPj,
  calcularXpSoloTotal,
  custoRecrutarSidekick,
  dividirTesouroSolo,
  rolarCompradorSuspeito,
  TABELA_LOJAS_MAGICAS,
} from '../../domain/rules/recompensas'
import { d } from '../../domain/dice'

export function RewardsPanel() {
  const [modoXp, setModoXp] = useState<'total' | 'por_pj'>('total')
  const [xpInput, setXpInput] = useState('400')

  const [nivelMagia, setNivelMagia] = useState(1)
  const [d3Val, setD3Val] = useState(2)
  const [matCons, setMatCons] = useState('0')
  const [matNaoCons, setMatNaoCons] = useState('0')

  const [ouroTotal, setOuroTotal] = useState('100')
  const [nivelPj, setNivelPj] = useState('2')
  const [modComprador, setModComprador] = useState('0')
  const [resComprador, setResComprador] = useState<{ d100: number; total: number; roubado: boolean } | null>(null)

  const xpNum = parseInt(xpInput, 10) || 0
  const resTotal = calcularXpSoloTotal(xpNum)
  const resPorPj = calcularXpSoloPorPj(xpNum)
  const divisao = dividirTesouroSolo(parseFloat(ouroTotal) || 0)
  const custoSidekick = custoRecrutarSidekick(parseInt(nivelPj, 10) || 1)

  const resMagia = calcularServicoMagiaNpc(
    nivelMagia,
    d3Val,
    parseFloat(matCons) || 0,
    parseFloat(matNaoCons) || 0
  )

  return (
    <div className="space-y-5">
      {/* Calculadora de XP solo */}
      <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
          <Sparkles className="h-4 w-4" />
          Calculadora de XP Solo (p. 44)
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => setModoXp('total')}
            className={`touch-btn-sm rounded-lg border font-medium ${
              modoXp === 'total'
                ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            XP total do encontro
          </button>
          <button
            type="button"
            onClick={() => setModoXp('por_pj')}
            className={`touch-btn-sm rounded-lg border font-medium ${
              modoXp === 'por_pj'
                ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            XP por PJ original
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={xpInput}
            onChange={(e) => setXpInput(e.target.value)}
            aria-label="XP base"
            className="h-11 w-32 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-center text-sm font-semibold"
          />
          <div className="min-w-0 flex-1 rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--accent-amber-soft)] px-3.5 py-2 text-xs">
            {modoXp === 'total' ? (
              <div data-testid="xp-solo-result">
                <strong className="text-[var(--accent-amber)]">{resTotal.xpPorPersonagem} XP cada</strong>{' '}
                <span className="text-[var(--text-secondary)]">
                  (PJ + Acompanhante; 75% do encontro = {resTotal.xpTotalPool} XP ÷ 2)
                </span>
              </div>
            ) : (
              <div data-testid="xp-solo-result">
                <strong className="text-[var(--accent-amber)]">{resPorPj} XP cada</strong>{' '}
                <span className="text-[var(--text-secondary)]">(1,5× do valor por PJ)</span>
              </div>
            )}
          </div>
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">
          Em campanhas por <strong>Marcos (Milestones)</strong>: mantenha o PJ e o Acompanhante <strong>1 nível acima</strong> do recomendado.
        </p>
      </section>

      {/* Divisão 50/50 & Recrutar Sidekick */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <section className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-xs">
          <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
            <Coins className="h-4 w-4" />
            Divisão 50/50 (p. 43)
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={0}
              value={ouroTotal}
              onChange={(e) => setOuroTotal(e.target.value)}
              aria-label="Ouro total"
              className="h-10 w-24 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-center font-semibold"
            />
            <span className="text-[var(--text-secondary)]">
              po → <strong className="text-[var(--text-primary)]">{divisao.pj}</strong> PJ /{' '}
              <strong className="text-[var(--text-primary)]">{divisao.sidekick}</strong> Acomp.
            </span>
          </div>
        </section>

        <section className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-xs">
          <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
            <Users className="h-4 w-4" />
            Recrutar Sidekick (p. 6)
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={20}
              value={nivelPj}
              onChange={(e) => setNivelPj(e.target.value)}
              aria-label="Nível do PJ"
              className="h-10 w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-center font-semibold"
            />
            <span className="text-[var(--text-secondary)]">
              nível → <strong className="text-[var(--text-primary)]">{custoSidekick} po</strong> adiantado
            </span>
          </div>
        </section>
      </div>

      {/* Serviços de conjuração */}
      <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
          <Coins className="h-4 w-4" />
          Serviço de Magia NPC (Mago / Clérigo)
        </div>
        <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)]">Nível da magia</span>
            <select
              value={nivelMagia}
              onChange={(e) => setNivelMagia(parseInt(e.target.value, 10))}
              className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2"
            >
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
                <option key={n} value={n}>
                  {n}º círculo
                </option>
              ))}
            </select>
          </label>
          {nivelMagia <= 2 && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">d3</span>
              <div className="flex gap-1">
                <input
                  type="number"
                  min={1}
                  max={3}
                  value={d3Val}
                  onChange={(e) => setD3Val(Math.max(1, Math.min(3, parseInt(e.target.value, 10) || 1)))}
                  className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-center"
                />
                <button
                  type="button"
                  onClick={() => setD3Val(d(3))}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 text-[10px]"
                >
                  d3
                </button>
              </div>
            </label>
          )}
          <label className="space-y-1">
            <span className="text-[var(--text-secondary)]">Mat. consumido (po)</span>
            <input
              type="number"
              min={0}
              value={matCons}
              onChange={(e) => setMatCons(e.target.value)}
              className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-center"
            />
          </label>
          {nivelMagia >= 3 && (
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Mat. não cons. (po)</span>
              <input
                type="number"
                min={0}
                value={matNaoCons}
                onChange={(e) => setMatNaoCons(e.target.value)}
                className="h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-center"
              />
            </label>
          )}
        </div>
        <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3 text-xs">
          <div className="text-base font-bold text-[var(--accent-amber)]">
            {resMagia.custoTotalPo} po
          </div>
          <div className="mt-0.5 text-[var(--text-secondary)]">
            Fórmula: {resMagia.formulaCusto}
          </div>
          <div className="mt-1 text-[var(--text-primary)]">
            {resMagia.disponivelAutomaticamente
              ? 'Disponível em qualquer vila/cidade (nível 1–2).'
              : `Exige Arcanismo/Religião CD ${resMagia.cdEncontrar} (Vantagem se conhece bem o local; Desvantagem em vila pequena).`}
          </div>
        </div>
      </section>

      {/* Lojas, comprador suspeito e economia */}
      <section className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-xs">
        <div className="flex items-center gap-2 font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          <Store className="h-4 w-4 text-[var(--accent-amber)]" />
          Lojas mágicas &amp; comprador suspeito
        </div>
        <div className="space-y-1.5">
          {TABELA_LOJAS_MAGICAS.map((l) => (
            <div key={l.assentamento} className="rounded-lg bg-[var(--bg-surface)] px-3 py-2">
              <strong className="text-[var(--text-primary)]">{l.assentamento}:</strong>{' '}
              <span className="text-[var(--text-secondary)]">{l.estoque}</span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
          <span className="text-[var(--text-secondary)]">Comprador suspeito (d100 + mod raridade, ≤25 golpe):</span>
          <input
            type="number"
            value={modComprador}
            onChange={(e) => setModComprador(e.target.value)}
            aria-label="Modificador de raridade"
            className="h-8 w-16 rounded-md border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center"
          />
          <button
            type="button"
            onClick={() => setResComprador(rolarCompradorSuspeito(parseInt(modComprador, 10) || 0))}
            className="rounded-md bg-[var(--accent-amber-soft)] px-2.5 py-1.5 font-semibold text-[var(--accent-amber)]"
          >
            Rolar d100
          </button>
          {resComprador && (
            <span
              className={`font-semibold ${
                resComprador.roubado ? 'text-[var(--accent-red)]' : 'text-[var(--accent-green)]'
              }`}
            >
              d100={resComprador.d100} → {resComprador.total} ({resComprador.roubado ? 'GOLPE! Item sumiu' : 'Seguro'})
            </span>
          )}
        </div>

        <ul className="space-y-1 pt-1 text-[11px] text-[var(--text-muted)]">
          <li>• Divida ouro, gemas e itens mágicos igualmente com o Acompanhante.</li>
          <li>• Itens mundanos vendidos rendem 50% do preço do PHB; despesa diária padrão: 1 po/dia.</li>
          <li>• Loja mágica em cidade grande compra itens por 10% do valor base (sem risco de golpe).</li>
        </ul>
      </section>
    </div>
  )
}
