/**
 * Registro de Tempo (Ticks), Descanso Curto/Longo em viagem, Período do dia,
 * Tocha e Contadores Customizáveis (ex.: Contador de Strahd).
 */
import { useState } from 'react'
import { Clock, Compass, Dices, Flame, Moon, Plus, Sun, Trash2 } from 'lucide-react'
import {
  PERIODOS_DIA,
  resolverDescansoCurto,
  resolverDescansoLongoViagem,
  rolarPrazoContraRelogio,
  sortearHoraELua,
  TICKS_POR_HORA,
  type TerrenoViagem,
} from '../../domain/rules/tempo'
import { useAppStore } from '../../stores/useAppStore'

export function TimePanel() {
  const {
    campanha,
    capituloAtivo,
    progresso,
    somarTicks,
    definirPeriodoDia,
    atualizarDeclaracaoIntencao,
    atualizarHoraInGame,
    alternarTocha,
    reacenderTocha,
    registrarDescansoCurto,
    registrarDescansoLongo,
    adicionarContador,
    ajustarContador,
    removerContador,
    setToast,
  } = useAppStore()

  const [inseguro, setInseguro] = useState(true)
  const [terreno, setTerreno] = useState<TerrenoViagem>('normal')
  const [sobrevivencia, setSobrevivencia] = useState('')
  const [resViagem, setResViagem] = useState<string | null>(null)
  const [novoNome, setNovoNome] = useState('')
  const [novaMeta, setNovaMeta] = useState('')
  const [novaNota, setNovaNota] = useState('')
  const [faseLua, setFaseLua] = useState('')

  if (!campanha || !progresso) return null

  const ticksNaHora = progresso.ticks % TICKS_POR_HORA
  const horas = Math.floor(progresso.ticks / TICKS_POR_HORA)
  const isCidadeSegura = capituloAtivo?.pacote.tipo_regiao === 'cidade_segura'

  const handleDescansoCurto = async () => {
    const r = resolverDescansoCurto(inseguro, progresso.descansosCurtosHoje)
    if (r.alertaLimite === 'maximo_excedido') {
      setToast('Atenção: mais de 2 descansos curtos no dia (limite recomendado excedido).')
    } else if (r.alertaLimite === 'recomendado_excedido') {
      setToast('2º descanso curto do dia (máximo recomendado).')
    }
    await registrarDescansoCurto(inseguro, r.novosDescansosHoje)
  }

  const handleDescansoViagem = async () => {
    const n = parseInt(sobrevivencia, 10)
    if (Number.isNaN(n)) return
    const r = resolverDescansoLongoViagem(terreno, n)
    if (r.passouSobrevivencia) {
      setResViagem(`Sobrevivência ${n} ≥ CD ${r.cd}: noite segura, sem encontro.`)
    } else if (r.houveEncontro) {
      setResViagem(`Falha (CD ${r.cd}) → d20 = ${r.d20Encontro} (18+): ENCONTRO durante a noite!`)
    } else {
      setResViagem(`Falha (CD ${r.cd}) → d20 = ${r.d20Encontro}: sem encontro desta vez.`)
    }
    await registrarDescansoLongo()
  }

  const handleAddContador = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!novoNome.trim()) return
    const meta = novaMeta ? parseInt(novaMeta, 10) : null
    await adicionarContador(novoNome, meta && !Number.isNaN(meta) ? meta : null, novaNota)
    setNovoNome('')
    setNovaMeta('')
    setNovaNota('')
  }

  return (
    <div className="space-y-5">
      {/* Declaração de Intenção & Hora in-game (p. 24) */}
      <section className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
            <Compass className="h-4 w-4" />
            Intenção &amp; Hora no Mundo (p. 24)
          </div>
          <button
            type="button"
            onClick={() => {
              const r = sortearHoraELua()
              void atualizarHoraInGame(r.hora)
              void definirPeriodoDia(r.periodoSugerido)
              setFaseLua(r.faseLua)
              setToast(`Hora sorteada: ${r.hora} · ${r.faseLua}.`)
            }}
            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/45 bg-[var(--accent-amber-soft)] px-2.5 text-[11px] font-medium text-[var(--accent-amber)]"
          >
            <Dices className="h-3.5 w-3.5" />
            Sortear hora (1d12) e lua
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={progresso.horaInGame ?? ''}
            onChange={(e) => void atualizarHoraInGame(e.target.value)}
            placeholder="Ex.: 9:00 AM, Dia 2"
            aria-label="Hora in-game"
            className="h-10 w-40 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs"
          />
          {faseLua && (
            <span className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]">
              Lua: <strong className="text-[var(--text-primary)]">{faseLua}</strong>
            </span>
          )}
        </div>
        <textarea
          rows={2}
          value={progresso.declaracaoIntencao ?? ''}
          onChange={(e) => void atualizarDeclaracaoIntencao(e.target.value)}
          placeholder="Declaração de intenção (1–2 frases): o que você veio fazer aqui e para onde pretende ir depois…"
          className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-xs placeholder:text-[var(--text-muted)] focus:border-[var(--accent-amber)] focus:outline-none"
        />
      </section>

      {/* Ticks */}
      <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
              <Clock className="h-4 w-4" />
              Registro de Tempo (1 tick = 5 min)
            </div>
            <div className="mt-1 text-2xl font-bold text-[var(--text-primary)]">
              {ticksNaHora}/12 <span className="text-sm font-normal text-[var(--text-secondary)]">ticks · {horas}h {ticksNaHora * 5}min totais</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void somarTicks(1, 'Ação de exploração')}
              className="touch-btn-sm rounded-xl bg-[var(--accent-amber)] px-4 text-xs font-semibold text-[#111318]"
            >
              +1 tick (5 min)
            </button>
            <button
              type="button"
              onClick={() => void somarTicks(6, isCidadeSegura ? 'Local em cidade maior' : '30 minutos')}
              className="touch-btn-sm rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs"
            >
              +6 ticks (30 min)
            </button>
          </div>
        </div>
        <div className="h-2.5 overflow-hidden rounded-full bg-[var(--bg-surface)]">
          <div
            className="h-full rounded-full bg-[var(--accent-amber)] transition-all"
            style={{ width: `${(ticksNaHora / TICKS_POR_HORA) * 100}%` }}
          />
        </div>
        <p className="text-[11px] text-[var(--text-muted)]">
          Ao completar 12 ticks (1 hora), dispara automaticamente a Checagem de Passagem de Tempo (1d20). Combate e deslocamento até 1 min custam 0 ticks.
        </p>
      </section>

      {/* Período do dia & Tocha */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
            <Sun className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            Período do dia
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {PERIODOS_DIA.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => void definirPeriodoDia(p.id)}
                className={`touch-btn-sm rounded-lg border text-xs font-medium ${
                  progresso.periodoDia === p.id
                    ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                {p.rotulo}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
          <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)]">
            <span className="inline-flex items-center gap-1.5">
              <Flame className={`h-3.5 w-3.5 ${progresso.tocha.acesa ? 'text-[var(--accent-amber)]' : 'text-[var(--text-muted)]'}`} />
              Tocha ({progresso.tocha.ticksRestantes}/12 ticks)
            </span>
            <span className="text-[11px]">{progresso.tocha.ticksRestantes * 5} min</span>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void alternarTocha()}
              className="touch-btn-sm flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-medium"
            >
              {progresso.tocha.acesa ? 'Apagar' : 'Acender'}
            </button>
            <button
              type="button"
              onClick={() => void reacenderTocha()}
              className="touch-btn-sm rounded-lg border border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] px-3 text-xs font-medium text-[var(--accent-amber)]"
            >
              Nova (12t)
            </button>
          </div>
        </div>
      </section>

      {/* Descansos */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[var(--text-primary)]">Descanso Curto</span>
            <span className="text-[11px] text-[var(--text-secondary)]">
              Hoje: {progresso.descansosCurtosHoje} (rec. 1, máx. 2)
            </span>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-xs text-[var(--text-secondary)]">
            <input
              type="checkbox"
              checked={inseguro}
              onChange={(e) => setInseguro(e.target.checked)}
              className="accent-[var(--accent-amber)]"
            />
            Local inseguro (+12 ticks e dispara checagem)
          </label>
          <button
            type="button"
            onClick={() => void handleDescansoCurto()}
            className="touch-btn-sm w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)]"
          >
            Fazer Descanso Curto (+12 ticks)
          </button>
        </div>

        <div className="space-y-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
            <Moon className="h-3.5 w-3.5 text-[var(--accent-blue)]" />
            Descanso Longo
          </div>
          <button
            type="button"
            onClick={() => {
              setResViagem('Descanso em local seguro: recursos diários restaurados.')
              void registrarDescansoLongo()
            }}
            className="touch-btn-sm w-full rounded-xl bg-[var(--accent-blue)]/20 border border-[var(--accent-blue)]/40 text-xs font-semibold text-[var(--accent-blue)]"
          >
            Em local seguro (restaurar recursos)
          </button>
          <div className="flex gap-1.5 pt-1">
            <select
              value={terreno}
              onChange={(e) => setTerreno(e.target.value as TerrenoViagem)}
              aria-label="Terreno da viagem"
              className="h-10 flex-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-xs"
            >
              <option value="seguro">Seguro (CD 10)</option>
              <option value="normal">Normal (CD 15)</option>
              <option value="perigoso">Perigoso (CD 20)</option>
            </select>
            <input
              type="number"
              inputMode="numeric"
              value={sobrevivencia}
              onChange={(e) => setSobrevivencia(e.target.value)}
              placeholder="Sobrev."
              className="h-10 w-20 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 text-center text-xs"
            />
            <button
              type="button"
              disabled={!sobrevivencia}
              onClick={() => void handleDescansoViagem()}
              className="rounded-lg bg-[var(--accent-amber)] px-3 text-xs font-semibold text-[#111318] disabled:opacity-40"
            >
              Viagem
            </button>
          </div>
          {resViagem && <p className="text-[11px] text-[var(--accent-amber)]">{resViagem}</p>}
        </div>
      </section>

      {/* Contadores Customizáveis */}
      <section className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-inset)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Contadores customizáveis de campanha
          </h3>
          <button
            type="button"
            onClick={() =>
              void adicionarContador(
                'Contador de Strahd',
                10,
                '+1 a cada 1 natural no d20; evento ao chegar em 10.'
              )
            }
            className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--accent-amber)]"
          >
            + Modelo "Contador de Strahd"
          </button>
        </div>

        {campanha.contadoresCustom.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">
            Nenhum contador criado. Adicione relógios de ameaça, prazos ou o modelo de Strahd.
          </p>
        ) : (
          <div className="space-y-2">
            {campanha.contadoresCustom.map((c) => {
              const chegou = c.meta !== null && c.valor >= c.meta
              return (
                <div
                  key={c.id}
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border p-3 ${
                    chegou
                      ? 'border-[var(--accent-red)]/60 bg-[var(--accent-red)]/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      {c.nome}
                      {chegou && <span className="ml-2 text-xs text-[var(--accent-red)]">META ATINGIDA!</span>}
                    </div>
                    {c.nota && <div className="text-[11px] text-[var(--text-secondary)]">{c.nota}</div>}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {c.meta !== null && c.meta >= 2 && (
                      <button
                        type="button"
                        onClick={() => {
                          const r = rolarPrazoContraRelogio(c.meta!)
                          setToast(
                            `${c.nome} (1d${c.meta}): rolou ${r.dado} → ${
                              r.disparou ? 'DISPAROU (1)!' : 'ainda não disparou.'
                            }`
                          )
                        }}
                        className="rounded-lg border border-[var(--accent-amber)]/45 bg-[var(--accent-amber-soft)] px-2 py-1.5 text-[10px] font-semibold text-[var(--accent-amber)]"
                        title="Prazo contra o relógio: role 1dMeta (dispara no 1)"
                      >
                        1d{c.meta}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void ajustarContador(c.id, -1)}
                      className="h-9 w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-bold"
                    >
                      −
                    </button>
                    <span className="min-w-[52px] text-center text-sm font-bold text-[var(--accent-amber)]">
                      {c.valor}
                      {c.meta !== null ? `/${c.meta}` : ''}
                    </span>
                    <button
                      type="button"
                      onClick={async () => {
                        const r = await ajustarContador(c.id, 1)
                        if (r.atingiuMeta) setToast(`${c.nome} atingiu a meta (${c.meta})!`)
                      }}
                      className="h-9 w-9 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] font-bold"
                    >
                      +
                    </button>
                    <button
                      type="button"
                      onClick={() => void removerContador(c.id)}
                      aria-label={`Remover ${c.nome}`}
                      className="ml-1 flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--accent-red)]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <form onSubmit={handleAddContador} className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_90px_1fr_auto]">
          <input
            value={novoNome}
            onChange={(e) => setNovoNome(e.target.value)}
            placeholder="Nome do contador…"
            className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs"
          />
          <input
            type="number"
            inputMode="numeric"
            value={novaMeta}
            onChange={(e) => setNovaMeta(e.target.value)}
            placeholder="Meta"
            className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs"
          />
          <input
            value={novaNota}
            onChange={(e) => setNovaNota(e.target.value)}
            placeholder="Regra / nota…"
            className="h-10 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2.5 text-xs"
          />
          <button
            type="submit"
            className="flex h-10 items-center justify-center rounded-lg bg-[var(--accent-amber)] px-3 text-[#111318]"
            aria-label="Adicionar contador"
          >
            <Plus className="h-4 w-4" />
          </button>
        </form>
      </section>
    </div>
  )
}
