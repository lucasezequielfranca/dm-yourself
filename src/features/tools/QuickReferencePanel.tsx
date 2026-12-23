/**
 * Cola Rápida oficial de DM Yourself (pp. 6, 8–9, 24, 34–37, 41–44, 62–63)
 * + moeda 50/50 para decisões de desempate e linhas de desejo em armadilhas.
 */
import { useState } from 'react'
import { BookOpenCheck, Coins } from 'lucide-react'
import { moeda } from '../../domain/dice'

export function QuickReferencePanel() {
  const [ladoMoeda, setLadoMoeda] = useState<'cara' | 'coroa' | null>(null)
  const [contagem, setContagem] = useState(0)

  const jogar = () => {
    setLadoMoeda(moeda())
    setContagem((n) => n + 1)
  }

  return (
    <div className="space-y-5">
      {/* Moeda 50/50 */}
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--accent-amber)]/35 bg-[var(--bg-parchment-dark)] p-4">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
            <Coins className="h-4 w-4" />
            Desempate 50/50 (Linhas de Desejo / Dúvidas)
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Use quando não estiver claro se seu caminho cruza uma armadilha, qual saída escolher ou se algo está presente (p. 34).
          </p>
        </div>
        <div className="flex items-center gap-2">
          {ladoMoeda && (
            <span
              data-testid="coin-flip-result"
              className="rounded-xl border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] px-3 py-2 text-xs font-bold uppercase tracking-wider text-[var(--accent-amber)]"
            >
              {ladoMoeda === 'cara' ? 'Cara (Sim)' : 'Coroa (Não)'} #{contagem}
            </span>
          )}
          <button
            type="button"
            data-testid="coin-flip-btn"
            onClick={jogar}
            className="touch-btn-sm rounded-xl bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[#11100d]"
          >
            Jogar Moeda
          </button>
        </div>
      </section>

      {/* Blocos de referência rápida */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <section className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-xs">
          <h3 className="flex items-center gap-1.5 font-semibold text-[var(--accent-amber)]">
            <BookOpenCheck className="h-4 w-4" />
            Ciclo Principal (pp. 19–32)
          </h3>
          <ol className="list-decimal space-y-1 pl-4 text-[var(--text-secondary)]">
            <li>Decida como aborda a sala antes de entrar.</li>
            <li>Revele a sala no mapa e leia apenas a caixa segura.</li>
            <li>Role <strong className="text-[var(--text-primary)]">Imersão 1d6</strong> e imagine a cena.</li>
            <li>Firme a <strong className="text-[var(--text-primary)]">Binding Decision</strong> (ou siga Padrões).</li>
            <li>Resolva testes, segredos e combates.</li>
            <li>Decida a próxima saída ou ação.</li>
          </ol>
        </section>

        <section className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-xs">
          <h3 className="font-semibold text-[var(--accent-amber)]">Combate Solo (pp. 8–9, 36–40)</h3>
          <ul className="list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
            <li>Escala de grupo: conte como <strong className="text-[var(--text-primary)]">3 PJs</strong> (4 no Difícil).</li>
            <li>PV inimigo: <strong className="text-[var(--text-primary)]">75% arred. p/ cima</strong> (100% no Difícil).</li>
            <li>Moral: fogem/rendem com <strong className="text-[var(--text-primary)]">≤ 33%</strong> dos PV iniciais.</li>
            <li>Inimigos causam <strong className="text-[var(--text-primary)]">dano médio</strong> e não dobram crítico.</li>
            <li><strong className="text-[var(--text-primary)]">Cleave modificado:</strong> dano excedente passa ao próximo alvo ao alcance.</li>
            <li>Poção em si mesmo = Ação Bônus (administrar = Ação; no Fácil, ambas são Bônus).</li>
          </ul>
        </section>

        <section className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-xs">
          <h3 className="font-semibold text-[var(--accent-amber)]">Armadilhas, Segredos e Puzzles (pp. 34–36)</h3>
          <ul className="list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
            <li>Trace a linha da entrada até a saída: se passar pela armadilha e você não procurou, dispara (dúvida = moeda 50/50).</li>
            <li>Múltiplos segredos numa busca genérica: sorteie o que acha (ex.: 1–2 porta, 3–4 livro, 5–6 ambos).</li>
            <li>Deixe ir o que não encontrou — sem voltar usando *Detectar Magia* por metajogo.</li>
            <li><strong className="text-[var(--text-primary)]">3 métodos p/ quebra-cabeça:</strong> (1) previsão passo a passo, (2) teste de INT/Inv CD 10–25, ou (3) substituir por puzzle externo.</li>
          </ul>
        </section>

        <section className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-xs">
          <h3 className="font-semibold text-[var(--accent-amber)]">Criação, Assentamentos & Social (pp. 5–6, 41–44)</h3>
          <ul className="list-disc space-y-1 pl-4 text-[var(--text-secondary)]">
            <li>PJ e Acompanhante: <strong className="text-[var(--text-primary)]">nível recomendado +1</strong> e <strong className="text-[var(--text-primary)]">PV máximos</strong> por nível.</li>
            <li>Recrutar novo Acompanhante: <strong className="text-[var(--text-primary)]">nível × 10 po</strong> adiantado.</li>
            <li>Cidades seguras (&gt; 6 locais ou pressa): cada local custa <strong className="text-[var(--text-primary)]">30 min (6 ticks)</strong>; 1 boato grátis por NPC.</li>
            <li>CD Social padrão: Trivial 5 · Fácil 10 · Mod. 15 · Difícil 20 · Muito Difícil 25 · Quase Imp. 30.</li>
            <li>Falha vital em diálogo: use <em>"Não, mas…"</em> com custo alto em ouro, risco ou favor.</li>
          </ul>
        </section>
      </div>
    </div>
  )
}
