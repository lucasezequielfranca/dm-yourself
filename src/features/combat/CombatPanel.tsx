/**
 * Painel Enxuto de Combate (Doc §3.4.G):
 * - Ajuste solo automático (75% PV Fácil/Normal, 100% Difícil)
 * - Dano médio fixo e sem crítico ×2
 * - Moral em 33% (ou toggle probabilístico de moeda < 50%)
 * - Stat block recolhido atrás de RevealGuard
 * - Acesso rápido à Peneira de IA, Início de Encontro, Sorteio de Alvo e Perseguição
 */
import { useState } from 'react'
import {
  ArrowDownUp,
  Brain,
  Coins,
  Compass,
  Crown,
  Dices,
  Plus,
  SkipForward,
  Swords,
  Trash2,
} from 'lucide-react'
import {
  DIFICULDADES,
  REGRA_CLEAVE_MODIFICADO,
  REGRA_POCAO_NORMAL,
} from '../../content/rules-dmy/dificuldade'
import { TABELAS_IA } from '../../content/rules-dmy/iaTatica'
import { avaliarMoral, calcularPvSolo, limiarMoral33 } from '../../domain/combat/combate'
import { d, moeda } from '../../domain/dice'
import type { Combatente } from '../../data/db'
import { useAppStore } from '../../stores/useAppStore'
import { RevealGuard } from '../../ui/RevealGuard'
import { Modal } from '../../ui/Overlay'
import { TacticalAISieve } from './TacticalAISieve'
import { EncounterStartModal } from './EncounterStartModal'
import { TargetAndChasePanel } from './TargetAndChasePanel'

const CONDICOES_RAPIDAS = [
  'Agarrado',
  'Amedrontado',
  'Atordoado',
  'Caído',
  'Cego',
  'Enfeitiçado',
  'Envenenado',
  'Incapacitado',
  'Invisível',
  'Paralisado',
  'Surpreso',
] as const

export function CombatPanel() {
  const {
    campanha,
    capituloAtivo,
    progresso,
    iniciarCombateDoCartao,
    adicionarCombatenteManual,
    atualizarCombate,
    encerrarCombate,
    revelarMontagemMesa,
    setToast,
  } = useAppStore()

  const [aba, setAba] = useState<'painel' | 'ia' | 'alvo'>('painel')
  const [inicioOpen, setInicioOpen] = useState(false)
  const [addOpen, setAddOpen] = useState(false)
  const [iaCtx, setIaCtx] = useState<{ arquetipo?: string; nome?: string; pvBaixo?: boolean }>({})
  const [condPickerId, setCondPickerId] = useState<string | null>(null)

  // Form inimigo manual (ex.: Monstro Errante)
  const [mNome, setMNome] = useState('')
  const [mPv, setMPv] = useState('10')
  const [mCa, setMCa] = useState('12')
  const [mDano, setMDano] = useState('4 (1d6+1)')
  const [mArq, setMArq] = useState('Básica (Geral)')
  const [mRecarga, setMRecarga] = useState('')
  const [mLendarias, setMLendarias] = useState('0')

  if (!campanha || !capituloAtivo || !progresso) return null

  const cartao = capituloAtivo.pacote.cartoes.find((c) => c.id === progresso.salaAtualId)
  const combate = progresso.combateAtivo
  const moralProb = campanha.config.moralProbabilistica

  const updateCombatente = (id: string, fn: (c: Combatente) => Combatente) => {
    if (!combate) return
    void atualizarCombate({
      ...combate,
      combatentes: combate.combatentes.map((c) => (c.id === id ? fn(c) : c)),
    })
  }

  const removerCombatente = (id: string) => {
    if (!combate) return
    const lista = combate.combatentes.filter((c) => c.id !== id)
    void atualizarCombate({
      ...combate,
      combatentes: lista,
      turnoIdx: Math.min(combate.turnoIdx, Math.max(0, lista.length - 1)),
    })
  }

  const ordenarIniciativa = () => {
    if (!combate) return
    const ordenados = [...combate.combatentes].sort((a, b) => b.iniciativa - a.iniciativa)
    void atualizarCombate({ ...combate, combatentes: ordenados, turnoIdx: 0 })
  }

  const proximoTurno = () => {
    if (!combate || combate.combatentes.length === 0) return
    const next = (combate.turnoIdx + 1) % combate.combatentes.length
    const novaRodada = next === 0 ? combate.rodada + 1 : combate.rodada
    const atualizados = combate.combatentes.map((c, idx) =>
      idx === next && c.acoesLendariasMax
        ? { ...c, acoesLendariasRestantes: c.acoesLendariasMax }
        : c
    )
    void atualizarCombate({ ...combate, combatentes: atualizados, turnoIdx: next, rodada: novaRodada })
  }

  const handleAddManual = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!mNome.trim()) return
    const pvOrig = Math.max(1, parseInt(mPv, 10) || 1)
    const pvSolo = calcularPvSolo(pvOrig, campanha.dificuldade)
    const lendMax = Math.max(0, parseInt(mLendarias, 10) || 0)
    await adicionarCombatenteManual({
      nome: mNome.trim(),
      iniciativa: 10,
      pvAtual: pvSolo,
      pvMaxSolo: pvSolo,
      pvOriginal: pvOrig,
      ca: Math.max(1, parseInt(mCa, 10) || 10),
      danoMedio: mDano.trim() || '—',
      arquetipoIa: mArq,
      resumoTatico: '',
      statBlockCompleto: '',
      recarga: mRecarga.trim() || undefined,
      acoesLendariasMax: lendMax > 0 ? lendMax : undefined,
      acoesLendariasRestantes: lendMax > 0 ? lendMax : undefined,
    })
    setMNome('')
    setMRecarga('')
    setMLendarias('0')
    setAddOpen(false)
  }

  const rolarRecarga = (c: Combatente) => {
    const r = d(6)
    const faixa = (c.recarga ?? '5-6').replace(/[–—]/g, '-').split('-').map((x) => parseInt(x.trim(), 10))
    const min = faixa[0] || 5
    const recarregou = r >= min
    setToast(`${c.nome} — Recarga (${c.recarga}): d6 = ${r} → ${recarregou ? 'RECARREGOU!' : 'ainda indisponível.'}`)
  }

  const jogarMoedaMoral = (c: Combatente) => {
    const res = moeda()
    if (res === 'coroa') {
      updateCombatente(c.id, (x) => ({ ...x, fugindoPorMoeda: true }))
      setToast(`${c.nome}: Coroa — entra em fuga/rendição!`)
    } else {
      setToast(`${c.nome}: Cara — ignora moral neste turno.`)
    }
  }

  return (
    <div className="space-y-4 pb-8">
      {/* Abas */}
      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'painel' as const, rotulo: 'Combate', icon: Swords },
          { id: 'ia' as const, rotulo: 'IA Tática', icon: Brain },
          { id: 'alvo' as const, rotulo: 'Alvo & Perseguição', icon: Compass },
        ].map((item) => {
          const Icon = item.icon
          const ativa = aba === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setAba(item.id)}
              className={`touch-btn-sm inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold ${
                ativa
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.rotulo}
            </button>
          )
        })}
        <button
          type="button"
          onClick={() => setInicioOpen(true)}
          className="touch-btn-sm ml-auto inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs text-[var(--text-primary)]"
        >
          <Compass className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
          Início de Encontro
        </button>
      </div>

      {aba === 'ia' && (
        <TacticalAISieve
          arquetipoInicial={iaCtx.arquetipo}
          nomeCriatura={iaCtx.nome}
          pvBaixoInicial={iaCtx.pvBaixo}
          rodadaInicial={combate?.rodada ?? 1}
        />
      )}

      {aba === 'alvo' && <TargetAndChasePanel />}

      {aba === 'painel' && (
        <div className="space-y-4">
          {/* Montagem de mesa do cartão atual */}
          {cartao?.combate?.tem_encontro && cartao.combate.montagem_mesa && (
            <RevealGuard
              revealed={progresso.montagensReveladas.includes(cartao.id)}
              onReveal={() => void revelarMontagemMesa(cartao.id)}
              label={`Montagem de Mesa (${cartao.titulo_neutro})`}
              badge="Tático"
              renderRevealed={() => <p>{cartao.combate!.montagem_mesa}</p>}
            />
          )}

          {!combate || combate.combatentes.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 text-center">
              <Swords className="mx-auto h-8 w-8 text-[var(--text-muted)]" />
              <div className="text-sm font-medium text-[var(--text-primary)]">
                Nenhum combate ativo
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Dificuldade atual: <strong>{DIFICULDADES[campanha.dificuldade].nome}</strong> — inimigos entram com{' '}
                {campanha.dificuldade === 'dificil' ? '100%' : '75% (arred. p/ cima)'} dos PV, dano médio e sem crítico ×2. Contar grupo como{' '}
                <strong>{campanha.dificuldade === 'dificil' ? '4 PJs' : '3 PJs'}</strong>.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {cartao?.combate?.tem_encontro && (
                  <button
                    type="button"
                    onClick={() => void iniciarCombateDoCartao(cartao)}
                    className="touch-btn rounded-xl bg-[var(--accent-red)] px-4 text-sm font-semibold text-white"
                  >
                    Carregar encontro de {cartao.titulo_neutro}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAddOpen(true)}
                  className="touch-btn inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-4 text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Adicionar inimigo manual
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Barra de rodada e controles */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                <div className="flex items-center gap-3">
                  <span className="rounded-lg bg-[var(--accent-amber-soft)] px-3 py-1.5 text-sm font-bold text-[var(--accent-amber)]">
                    Rodada {combate.rodada}
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">
                    Turno: <strong className="text-[var(--text-primary)]">{combate.combatentes[combate.turnoIdx]?.nome ?? '—'}</strong>
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={ordenarIniciativa}
                    className="touch-btn-sm inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                  >
                    <ArrowDownUp className="h-3.5 w-3.5" />
                    Ordenar Ini.
                  </button>
                  <button
                    type="button"
                    onClick={proximoTurno}
                    className="touch-btn-sm inline-flex items-center gap-1 rounded-lg bg-[var(--accent-amber)] px-3 text-xs font-semibold text-[#111318]"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                    Próx. turno
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddOpen(true)}
                    className="touch-btn-sm inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs"
                    aria-label="Adicionar inimigo"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void encerrarCombate(
                        `Encerrado na rodada ${combate.rodada} (${combate.combatentes.filter((c) => c.pvAtual <= 0).length}/${combate.combatentes.length} derrotados).`
                      )
                    }
                    className="touch-btn-sm rounded-lg border border-[var(--accent-red)]/50 px-2.5 text-xs text-[var(--accent-red)]"
                  >
                    Encerrar
                  </button>
                </div>
              </div>

              {/* Lista enxuta de inimigos */}
              <div className="space-y-3">
                {combate.combatentes.map((c, idx) => {
                  const moral = avaliarMoral(c.pvAtual, c.pvMaxSolo, moralProb, c.fugindoPorMoeda)
                  const morto = c.pvAtual <= 0
                  const pct = Math.max(0, Math.min(100, (c.pvAtual / c.pvMaxSolo) * 100))
                  const ehTurno = idx === combate.turnoIdx

                  return (
                    <article
                      key={c.id}
                      data-testid="combatant-card"
                      className={`space-y-3 rounded-2xl border p-3.5 ${
                        ehTurno
                          ? 'border-[var(--accent-amber)] bg-[var(--bg-surface)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/80'
                      } ${morto ? 'opacity-55' : ''}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className={`text-base font-bold ${morto ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
                              {c.nome}
                            </h4>
                            <span className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-medium">
                              CA {c.ca}
                            </span>
                            <span className="rounded bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--accent-amber)]">
                              Dano médio: {c.danoMedio}
                            </span>
                            <span className="rounded border border-[var(--border-strong)] px-1.5 py-0.5 text-[10px] text-[var(--text-muted)]">
                              Sem crítico ×2
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                            PV orig.: {c.pvOriginal} → solo: {c.pvMaxSolo} · Moral ≤ {limiarMoral33(c.pvMaxSolo)} PV (33%)
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <label className="flex items-center gap-1 text-[11px] text-[var(--text-secondary)]">
                            Ini
                            <input
                              type="number"
                              value={c.iniciativa}
                              onChange={(e) =>
                                updateCombatente(c.id, (x) => ({
                                  ...x,
                                  iniciativa: parseInt(e.target.value, 10) || 0,
                                }))
                              }
                              className="h-9 w-12 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-inset)] text-center text-xs"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => {
                              setIaCtx({
                                arquetipo: c.arquetipoIa,
                                nome: c.nome,
                                pvBaixo: moral.pvBaixo,
                              })
                              setAba('ia')
                            }}
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs text-[var(--accent-blue)]"
                            title="Consultar Peneira de IA"
                          >
                            <Brain className="h-3.5 w-3.5" />
                            IA
                          </button>
                          <button
                            type="button"
                            onClick={() => removerCombatente(c.id)}
                            aria-label={`Remover ${c.nome}`}
                            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-red)]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* PV + botões rápidos */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            PV {c.pvAtual} / {c.pvMaxSolo}
                          </span>
                          <div className="flex items-center gap-1">
                            {[-5, -1, +1, +5].map((delta) => (
                              <button
                                key={delta}
                                type="button"
                                onClick={() =>
                                  updateCombatente(c.id, (x) => {
                                    const nextPv = Math.max(0, Math.min(x.pvMaxSolo, x.pvAtual + delta))
                                    return {
                                      ...x,
                                      pvAtual: nextPv,
                                      fugindoPorMoeda: nextPv >= x.pvMaxSolo / 2 ? false : x.fugindoPorMoeda,
                                    }
                                  })
                                }
                                className={`h-9 min-w-[40px] rounded-lg border text-xs font-bold ${
                                  delta < 0
                                    ? 'border-[var(--accent-red)]/40 bg-[var(--accent-red)]/10 text-[var(--accent-red)]'
                                    : 'border-[var(--accent-green)]/40 bg-[var(--accent-green)]/10 text-[var(--accent-green)]'
                                }`}
                              >
                                {delta > 0 ? `+${delta}` : delta}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-[var(--bg-inset)]">
                          <div
                            className={`h-full transition-all ${
                              moral.pvBaixo ? 'bg-[var(--accent-red)]' : pct < 55 ? 'bg-[var(--accent-amber)]' : 'bg-[var(--accent-green)]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>

                      {/* Alerta de moral */}
                      {moral.pvBaixo && (
                        <div
                          data-testid="morale-alert"
                          className="rounded-xl border border-[var(--accent-red)]/50 bg-[var(--accent-red)]/15 px-3 py-2 text-xs font-semibold text-[var(--accent-red)]"
                        >
                          Moral atingida! Criatura tenta fugir ou render-se (PV ≤ 33% ou moeda).
                        </div>
                      )}
                      {moral.precisaJogarMoeda && (
                        <button
                          type="button"
                          onClick={() => jogarMoedaMoral(c)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] px-3 text-xs font-semibold text-[var(--accent-amber)]"
                        >
                          <Coins className="h-3.5 w-3.5" />
                          Abaixo de 50% PV — jogar cara ou coroa de moral
                        </button>
                      )}

                      {/* Controles rápidos de chefes (Recarga / Lendárias / Covil) */}
                      {(c.recarga || (c.acoesLendariasMax ?? 0) > 0 || c.acoesCovil) && (
                        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent-amber)]/30 bg-[var(--bg-inset)] px-3 py-2 text-xs">
                          {c.recarga && (
                            <button
                              type="button"
                              onClick={() => rolarRecarga(c)}
                              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/50 bg-[var(--accent-amber-soft)] px-2.5 font-medium text-[var(--accent-amber)]"
                            >
                              <Dices className="h-3.5 w-3.5" />
                              Recarga {c.recarga}
                            </button>
                          )}
                          {(c.acoesLendariasMax ?? 0) > 0 && (
                            <div className="flex items-center gap-1.5">
                              <Crown className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                              <span className="text-[var(--text-secondary)]">Lendárias:</span>
                              {Array.from({ length: c.acoesLendariasMax! }).map((_, i) => {
                                const disponivel = i < (c.acoesLendariasRestantes ?? c.acoesLendariasMax!)
                                return (
                                  <button
                                    key={i}
                                    type="button"
                                    onClick={() =>
                                      updateCombatente(c.id, (x) => ({
                                        ...x,
                                        acoesLendariasRestantes: disponivel ? i : i + 1,
                                      }))
                                    }
                                    aria-label={`Ação lendária ${i + 1}`}
                                    className={`h-6 w-6 rounded-full border text-[10px] font-bold ${
                                      disponivel
                                        ? 'border-[var(--accent-amber)] bg-[var(--accent-amber)] text-[#111318]'
                                        : 'border-[var(--border-strong)] bg-transparent text-[var(--text-muted)]'
                                    }`}
                                  >
                                    {i + 1}
                                  </button>
                                )
                              })}
                            </div>
                          )}
                          {c.acoesCovil && (
                            <button
                              type="button"
                              onClick={() =>
                                setToast(`${c.nome} — Ação de Covil (Ini 20): 1d3 = ${d(3)} (Cromático) / 1d2 = ${d(2)} (Metálico).`)
                              }
                              className="rounded-lg border border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/10 px-2 py-1 text-[11px] font-medium text-[var(--accent-blue)]"
                            >
                              Covil (Ini 20)
                            </button>
                          )}
                        </div>
                      )}

                      {/* Condições compactas */}
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {c.condicoes.map((cond) => (
                            <button
                              key={cond}
                              type="button"
                              onClick={() =>
                                updateCombatente(c.id, (x) => ({
                                  ...x,
                                  condicoes: x.condicoes.filter((y) => y !== cond),
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-blue)]/60 bg-[var(--accent-blue)]/18 px-2 py-0.5 text-[10px] font-medium text-[var(--accent-blue)]"
                              title="Toque para remover condição"
                            >
                              {cond} ×
                            </button>
                          ))}
                          <button
                            type="button"
                            onClick={() => setCondPickerId((prev) => (prev === c.id ? null : c.id))}
                            className="rounded-md border border-dashed border-[var(--border-strong)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent-amber)]/50 hover:text-[var(--text-primary)]"
                          >
                            {condPickerId === c.id ? 'Fechar condições' : '+ Condição'}
                          </button>
                        </div>
                        {condPickerId === c.id && (
                          <div className="flex flex-wrap gap-1.5 rounded-lg bg-[var(--bg-inset)] p-2">
                            {CONDICOES_RAPIDAS.map((cond) => {
                              const ativa = c.condicoes.includes(cond)
                              return (
                                <button
                                  key={cond}
                                  type="button"
                                  onClick={() =>
                                    updateCombatente(c.id, (x) => ({
                                      ...x,
                                      condicoes: ativa
                                        ? x.condicoes.filter((y) => y !== cond)
                                        : [...x.condicoes, cond],
                                    }))
                                  }
                                  className={`rounded-md border px-2 py-1 text-[10px] ${
                                    ativa
                                      ? 'border-[var(--accent-blue)] bg-[var(--accent-blue)]/20 text-[var(--accent-blue)]'
                                      : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  {cond}
                                </button>
                              )
                            })}
                          </div>
                        )}
                      </div>

                      {/* Resumo tático e Stat Block recolhidos em tarja */}
                      {(c.resumoTatico || c.statBlockCompleto) && (
                        <div className="space-y-2">
                          {c.resumoTatico && (
                            <RevealGuard
                              compact
                              revealed={c.taticoRevelado}
                              onReveal={() => updateCombatente(c.id, (x) => ({ ...x, taticoRevelado: true }))}
                              onHide={() => updateCombatente(c.id, (x) => ({ ...x, taticoRevelado: false }))}
                              label="Resumo tático"
                              renderRevealed={() => <p className="text-xs">{c.resumoTatico}</p>}
                            />
                          )}
                          {c.statBlockCompleto && (
                            <RevealGuard
                              compact
                              revealed={c.statBlockRevelado}
                              onReveal={() => updateCombatente(c.id, (x) => ({ ...x, statBlockRevelado: true }))}
                              onHide={() => updateCombatente(c.id, (x) => ({ ...x, statBlockRevelado: false }))}
                              label="Bloco de estatísticas (stat block)"
                              renderRevealed={() => <p className="font-mono text-xs leading-relaxed">{c.statBlockCompleto}</p>}
                            />
                          )}
                        </div>
                      )}
                    </article>
                  )
                })}
              </div>
            </>
          )}

          {/* Lembretes oficiais */}
          <footer className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5 text-[11px] text-[var(--text-secondary)]">
            <p>
              <strong className="text-[var(--accent-amber)]">•</strong> {REGRA_CLEAVE_MODIFICADO}
            </p>
            <p>
              <strong className="text-[var(--accent-amber)]">•</strong> {REGRA_POCAO_NORMAL}
            </p>
            {campanha.dificuldade === 'facil' && (
              <p className="text-[var(--accent-green)]">
                <strong>• Fácil ativo:</strong> Iniciativa com Vantagem, curas maximizadas e administrar poção também é Ação Bônus.
              </p>
            )}
          </footer>
        </div>
      )}

      <EncounterStartModal open={inicioOpen} onClose={() => setInicioOpen(false)} />

      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Adicionar inimigo manual" subtitle="Ajusta automaticamente os PV conforme a dificuldade">
        <form onSubmit={handleAddManual} className="space-y-3 text-xs">
          <input
            value={mNome}
            onChange={(e) => setMNome(e.target.value)}
            placeholder="Nome da criatura"
            required
            className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm"
          />
          <div className="grid grid-cols-3 gap-2">
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">PV original</span>
              <input
                type="number"
                min={1}
                value={mPv}
                onChange={(e) => setMPv(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">CA</span>
              <input
                type="number"
                min={1}
                value={mCa}
                onChange={(e) => setMCa(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Dano médio</span>
              <input
                value={mDano}
                onChange={(e) => setMDano(e.target.value)}
                className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-sm"
              />
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-[var(--text-secondary)]">Arquétipo de IA</span>
            <select
              value={mArq}
              onChange={(e) => setMArq(e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-3 text-sm"
            >
              {TABELAS_IA.map((t) => (
                <option key={t.id} value={t.nome}>
                  {t.nome}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Recarga (opcional)</span>
              <input
                value={mRecarga}
                onChange={(e) => setMRecarga(e.target.value)}
                placeholder="Ex.: 5-6"
                className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center text-sm"
              />
            </label>
            <label className="space-y-1">
              <span className="text-[var(--text-secondary)]">Ações Lendárias</span>
              <input
                type="number"
                min={0}
                max={5}
                value={mLendarias}
                onChange={(e) => setMLendarias(e.target.value)}
                className="h-10 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] px-2 text-center text-sm"
              />
            </label>
          </div>
          <button
            type="submit"
            className="touch-btn w-full rounded-xl bg-[var(--accent-amber)] text-sm font-semibold text-[#111318]"
          >
            Adicionar (PV solo: {calcularPvSolo(parseInt(mPv, 10) || 1, campanha.dificuldade)})
          </button>
        </form>
      </Modal>
    </div>
  )
}
