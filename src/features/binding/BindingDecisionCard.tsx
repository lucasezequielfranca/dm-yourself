/**
 * Cartão de Binding Decision (8 botões + elementos/tópicos visíveis + 1-toque Padrão + Hindsight).
 * Funciona como gate real antes da resolução protegida da sala (DM Yourself, pp. 30–32).
 */
import { useEffect, useState } from 'react'
import { CheckCircle2, Eye, ListChecks, Plus, RotateCcw, Stamp } from 'lucide-react'
import { ACOES_BINDING } from '../../content/rules-dmy/bindingDecision'
import { COMPORTAMENTOS_TEMPO } from '../../content/rules-dmy/comportamentos'
import { regrasHindsight } from '../../domain/rules/recursos'
import { useAppStore } from '../../stores/useAppStore'

export interface OpcaoVisivelBinding {
  id: string
  rotulo: string
  tipo: 'elemento_visivel' | 'npc_topico'
}

interface BindingDecisionCardProps {
  cartaoId: string
  opcoesVisiveis: OpcaoVisivelBinding[]
  exigindoGate: boolean
  jaFirmada: boolean
  onAbrirPadroes?: () => void
}

export function BindingDecisionCard({
  cartaoId,
  opcoesVisiveis,
  exigindoGate,
  jaFirmada,
  onAbrirPadroes,
}: BindingDecisionCardProps) {
  const { campanha, progresso, firmarDecisao, gastarHindsight } = useAppStore()
  const [selecionadas, setSelecionadas] = useState<string[]>([])
  const [mascarasEscolhidas, setMascarasEscolhidas] = useState<string[]>([])
  const [texto, setTexto] = useState('')
  const [modoHindsight, setModoHindsight] = useState(false)
  const [editando, setEditando] = useState(false)

  useEffect(() => {
    setSelecionadas([])
    setMascarasEscolhidas([])
    setTexto('')
    setModoHindsight(false)
    setEditando(false)
  }, [cartaoId])

  if (!campanha || !progresso) return null

  const decisoesSala = progresso.decisoesPorCartao?.[cartaoId] ?? []
  const ultimaDecisao =
    progresso.decisaoVinculanteAtual?.cartaoId === cartaoId
      ? progresso.decisaoVinculanteAtual
      : decisoesSala[decisoesSala.length - 1] ?? null

  const padroesAtivos = progresso.comportamentos.tempoIds
    .map((id) => COMPORTAMENTOS_TEMPO.find((c) => c.id === id)?.rotulo)
    .filter((r): r is string => Boolean(r))

  const toggleAcao = (id: string) => {
    setSelecionadas((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const toggleMascara = (id: string) => {
    setMascarasEscolhidas((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  const consomeTickSugerido = selecionadas.some(
    (id) => ACOES_BINDING.find((a) => a.id === id)?.consomeTickPadrao
  )

  const podeFirmar =
    selecionadas.length > 0 || mascarasEscolhidas.length > 0 || texto.trim().length > 0

  const handleFirmar = async () => {
    if (!podeFirmar) return
    const rotulosAcoes = selecionadas.map(
      (id) => ACOES_BINDING.find((a) => a.id === id)?.rotulo ?? id
    )
    const rotulosObj = mascarasEscolhidas.map(
      (id) => opcoesVisiveis.find((o) => o.id === id)?.rotulo ?? id
    )
    const rotulos = [...rotulosAcoes, ...rotulosObj]
    if (modoHindsight) {
      if (progresso.hindsight <= 0) return
      await gastarHindsight()
      await firmarDecisao(rotulos, texto, consomeTickSugerido, true, mascarasEscolhidas)
      setModoHindsight(false)
    } else {
      await firmarDecisao(rotulos, texto, consomeTickSugerido, false, mascarasEscolhidas)
    }
    setSelecionadas([])
    setMascarasEscolhidas([])
    setTexto('')
    setEditando(false)
  }

  const handleSeguirPadrao = async () => {
    await firmarDecisao(['Comportamentos Padrão'], '', false, false, [])
    setSelecionadas([])
    setMascarasEscolhidas([])
    setTexto('')
    setEditando(false)
  }

  const regras = regrasHindsight()
  const mostrarFormulario = !jaFirmada || editando || modoHindsight
  const usouFurtividade =
    ultimaDecisao?.acoesIds.some((a) => a.toLowerCase().includes('furtiv')) ?? false

  // Modo recolhido pós-decisão (limpo e direto)
  if (!mostrarFormulario && ultimaDecisao) {
    return (
      <section
        data-testid="binding-committed-banner"
        className="space-y-2 border-y border-[var(--border-subtle)] py-3.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-green)]" />
            <div className="min-w-0 text-sm">
              <span className="font-semibold text-[var(--accent-green)]">
                Decisão firmada{ultimaDecisao.hindsightUsado ? ' (via Hindsight)' : ''}:
              </span>{' '}
              <span className="text-[var(--text-primary)]">
                {[...ultimaDecisao.acoesIds, ultimaDecisao.textoLivre].filter(Boolean).join(' · ')}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              disabled={progresso.hindsight <= 0}
              onClick={() => setModoHindsight(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--accent-blue)] hover:border-[var(--accent-blue)]/50 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Hindsight ({progresso.hindsight}/3)
            </button>
            <button
              type="button"
              onClick={() => setEditando(true)}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Nova ação
            </button>
          </div>
        </div>
        {usouFurtividade && (
          <p className="pl-6 text-[11px] text-[var(--text-secondary)]">
            Furtividade ativa: role apenas se surgir alguma criatura capaz de perceber você (DM Yourself p. 27).
          </p>
        )}
      </section>
    )
  }

  return (
    <section
      className={`space-y-3.5 rounded-2xl border p-4 ${
        exigindoGate && !jaFirmada
          ? 'border-[var(--accent-amber)]/55 bg-[var(--bg-surface)]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Stamp className="h-4 w-4 text-[var(--accent-amber)]" />
          <h3 className="folio-title text-base font-semibold text-[var(--text-primary)]">
            {modoHindsight ? 'Retrospectiva (Hindsight)' : 'O que você faz nesta sala?'}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {jaFirmada && (editando || modoHindsight) && (
            <button
              type="button"
              onClick={() => {
                setEditando(false)
                setModoHindsight(false)
              }}
              className="inline-flex min-h-[36px] items-center rounded-lg border border-[var(--border-subtle)] px-2.5 text-xs text-[var(--text-secondary)]"
            >
              Cancelar
            </button>
          )}
          {!modoHindsight && (
            <button
              type="button"
              disabled={progresso.hindsight <= 0}
              onClick={() => setModoHindsight(true)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent-blue)] disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Hindsight ({progresso.hindsight}/3)
            </button>
          )}
        </div>
      </div>

      {/* Resumo discreto dos Comportamentos Padrão ativos */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
        <ListChecks className="h-3.5 w-3.5 shrink-0 text-[var(--accent-amber)]" />
        {padroesAtivos.length > 0 ? (
          <>
            <span>Padrão ativo:</span>
            {padroesAtivos.slice(0, 3).map((r) => (
              <span
                key={r}
                className="rounded-md bg-[var(--bg-inset)] px-2 py-0.5 text-[var(--text-primary)]"
              >
                {r.replace(/^Sempre /, '')}
              </span>
            ))}
            {padroesAtivos.length > 3 && <span>+{padroesAtivos.length - 3}</span>}
          </>
        ) : (
          <button
            type="button"
            onClick={onAbrirPadroes}
            className="text-[var(--accent-amber)] hover:underline"
          >
            Definir Comportamentos Padrão
          </button>
        )}
      </div>

      {modoHindsight && (
        <div className="rounded-xl border border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/10 p-3 text-xs text-[var(--text-primary)]">
          <div className="font-semibold text-[var(--accent-blue)]">Retrospectiva (Hindsight) ativa</div>
          <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[var(--text-secondary)]">
            <li>{regras.exigePericia}</li>
            <li>{regras.naoExigePericia}</li>
          </ul>
        </div>
      )}

      {/* Objetos / Tópicos visíveis na cena (abrem automaticamente ao firmar!) */}
      {opcoesVisiveis.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            <Eye className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            Na cena visível (abre ao firmar)
          </div>
          <div className="flex flex-wrap gap-2">
            {opcoesVisiveis.map((op) => {
              const ativa = mascarasEscolhidas.includes(op.id)
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => toggleMascara(op.id)}
                  className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-left text-xs font-medium transition-colors ${
                    ativa
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-inset)] text-[var(--text-primary)] hover:border-[var(--accent-amber)]/50'
                  }`}
                >
                  {op.rotulo}
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* 8 botões combináveis */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ACOES_BINDING.map((acao) => {
          const ativa = selecionadas.includes(acao.id)
          return (
            <button
              key={acao.id}
              type="button"
              onClick={() => toggleAcao(acao.id)}
              title={acao.descricaoCurta}
              className={`touch-btn-sm rounded-xl border px-2.5 py-2 text-xs font-medium leading-tight transition-colors ${
                ativa
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              {acao.rotulo}
            </button>
          )
        })}
      </div>

      <input
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        placeholder="Detalhe opcional (ex.: entro pela borda oeste)…"
        className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-amber)] focus:outline-none"
      />

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          data-testid="binding-commit-btn"
          disabled={!podeFirmar}
          onClick={handleFirmar}
          className={`touch-btn flex-1 rounded-xl px-4 text-sm font-semibold transition-colors disabled:opacity-40 ${
            modoHindsight
              ? 'bg-[var(--accent-blue)] text-[#0d1117]'
              : 'bg-[var(--accent-amber)] text-[#11100d]'
          }`}
        >
          {modoHindsight
            ? 'Aplicar Hindsight'
            : exigindoGate && !jaFirmada
              ? consomeTickSugerido && campanha.config.registroTempoAtivo
                ? 'Firmar e Liberar (+1 tick)'
                : 'Firmar Decisão e Liberar'
              : consomeTickSugerido && campanha.config.registroTempoAtivo
                ? 'Firmar (+1 tick)'
                : 'Firmar decisão'}
        </button>

        {!modoHindsight && (
          <button
            type="button"
            data-testid="binding-default-btn"
            onClick={handleSeguirPadrao}
            className="touch-btn rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-amber)]/50"
          >
            Seguir Padrão
          </button>
        )}
      </div>
    </section>
  )
}
