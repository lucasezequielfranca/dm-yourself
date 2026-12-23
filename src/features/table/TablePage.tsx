/**
 * Mesa Principal responsiva:
 * - Paisagem (≥ 900 px): tela dividida Mapa | Cartão com divisor arrastável (e modos Só Mapa / Só Cartão).
 * - Retrato (< 900 px): abas confortáveis (Cartão, Mapa, Combate) sem perder o estado do mapa.
 */
import { useEffect, useRef, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  Boxes,
  Clock,
  Columns2,
  ListChecks,
  Map as MapIcon,
  NotebookPen,
  Search,
  Settings,
  Sparkles,
  Swords,
} from 'lucide-react'
import { TICKS_POR_HORA } from '../../domain/rules/tempo'
import { useWakeLock } from '../../services/wakeLock'
import { useAppStore } from '../../stores/useAppStore'
import { MapPanel } from '../map/MapPanel'
import { CardView } from '../card/CardView'
import { CombatPanel } from '../combat/CombatPanel'
import { BehaviorsDrawer } from '../behaviors/BehaviorsDrawer'
import { ToolsSheet, type AbaFerramenta } from '../tools/ToolsSheet'
import { TimePassesModal } from '../time/TimePassesModal'
import { MinisDrawer } from '../minis/MinisDrawer'
import { SearchDrawer } from '../search/SearchDrawer'
import { JournalDrawer } from '../journal/JournalDrawer'
import { SettingsDrawer } from '../settings/SettingsDrawer'
import { PreviouslyModal } from '../previously/PreviouslyModal'

interface TablePageProps {
  abrirResumoInicial: boolean
  onVoltarBiblioteca: () => void
}

function useIsLandscapeSplit() {
  const [split, setSplit] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  )
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 900px)')
    const onChange = () => setSplit(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return split
}

export function TablePage({ abrirResumoInicial, onVoltarBiblioteca }: TablePageProps) {
  const {
    campanha,
    capitulos,
    capituloAtivo,
    progresso,
    trocarCapitulo,
    somarTicks,
    ativarAlertaIniciativa,
    gastarHerosLuck,
    atualizarConfig,
  } = useAppStore()

  const isSplit = useIsLandscapeSplit()
  const [layoutPaisagem, setLayoutPaisagem] = useState<'dividido' | 'mapa' | 'cartao'>('dividido')
  const [abaDireita, setAbaDireita] = useState<'cartao' | 'combate'>('cartao')
  const [abaRetrato, setAbaRetrato] = useState<'cartao' | 'mapa' | 'combate'>('cartao')
  const [splitPct, setSplitPct] = useState(55)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const draggingSplitRef = useRef(false)

  const [comportamentosOpen, setComportamentosOpen] = useState(false)
  const [toolsOpen, setToolsOpen] = useState(false)
  const [toolsAba, setToolsAba] = useState<AbaFerramenta>('oraculo')
  const [minisOpen, setMinisOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [journalOpen, setJournalOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [resumoOpen, setResumoOpen] = useState(abrirResumoInicial)

  useWakeLock(Boolean(campanha?.config.keepAwake))

  useEffect(() => {
    setResumoOpen(abrirResumoInicial)
  }, [abrirResumoInicial])

  // Botão / gesto Voltar do Android fecha gavetas/modais antes de sair da mesa
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const subPromise = CapApp.addListener('backButton', () => {
      if (comportamentosOpen) { setComportamentosOpen(false); return }
      if (toolsOpen) { setToolsOpen(false); return }
      if (minisOpen) { setMinisOpen(false); return }
      if (searchOpen) { setSearchOpen(false); return }
      if (journalOpen) { setJournalOpen(false); return }
      if (settingsOpen) { setSettingsOpen(false); return }
      if (resumoOpen) { setResumoOpen(false); return }
      onVoltarBiblioteca()
    })
    return () => {
      void subPromise.then((h) => h.remove())
    }
  }, [
    comportamentosOpen,
    toolsOpen,
    minisOpen,
    searchOpen,
    journalOpen,
    settingsOpen,
    resumoOpen,
    onVoltarBiblioteca,
  ])

  if (!campanha || !capituloAtivo || !progresso) return null

  const ticksNaHora = progresso.ticks % TICKS_POR_HORA
  const periodoLabel =
    progresso.periodoDia === 'manha' ? 'Manhã' : progresso.periodoDia === 'tarde' ? 'Tarde' : 'Noite'
  const mapaADireita = Boolean(campanha.config.mapaADireita)

  const abrirFerramenta = (aba: AbaFerramenta) => {
    setToolsAba(aba)
    setToolsOpen(true)
  }

  const abrirCombate = () => {
    if (isSplit) {
      setAbaDireita('combate')
      if (layoutPaisagem === 'mapa') setLayoutPaisagem('dividido')
    } else {
      setAbaRetrato('combate')
    }
  }

  const onSplitPointerMove = (e: React.PointerEvent) => {
    if (!draggingSplitRef.current || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const frac = ((e.clientX - rect.left) / rect.width) * 100
    const pctMapa = mapaADireita ? 100 - frac : frac
    setSplitPct(Math.max(32, Math.min(72, pctMapa)))
  }

  return (
    <div className="flex h-full flex-col bg-[var(--bg-obsidian)]">
      {/* Barra superior limpa e arejada */}
      <header className="flex h-[54px] shrink-0 items-center gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3">
        <button
          type="button"
          onClick={onVoltarBiblioteca}
          aria-label="Voltar para a biblioteca"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="min-w-0 max-w-[200px]">
          <div className="folio-title truncate text-sm font-bold leading-tight text-[var(--text-primary)]">
            {campanha.nome}
          </div>
          {capitulos.length > 1 ? (
            <select
              value={capituloAtivo.capituloId}
              onChange={(e) => void trocarCapitulo(e.target.value)}
              className="w-full bg-transparent text-[10px] text-[var(--accent-amber)] focus:outline-none"
            >
              {capitulos.map((c) => (
                <option key={c.capituloId} value={c.capituloId} className="bg-[var(--bg-surface)]">
                  {c.pacote.capitulo_nome}
                </option>
              ))}
            </select>
          ) : (
            <button
              type="button"
              onClick={() => setResumoOpen(true)}
              className="truncate text-[10px] text-[var(--accent-amber)] hover:underline"
            >
              Anteriormente na campanha
            </button>
          )}
        </div>

        {/* Relógio de ticks & Hero's Luck */}
        <div className="ml-2 flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2 py-0.5">
            <button
              type="button"
              onClick={() => abrirFerramenta('tempo')}
              className="tabular-nums flex items-center gap-1.5 px-1 text-xs font-semibold text-[var(--text-primary)]"
              title="Abrir painel de tempo e descansos"
            >
              <Clock className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
              <span>{ticksNaHora}/12</span>
              <span className="hidden text-[10px] font-normal text-[var(--text-muted)] xl:inline">
                · {periodoLabel}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void somarTicks(1, 'Tick manual')}
              className="h-7 rounded-md bg-[var(--accent-amber-soft)] px-2 text-[11px] font-bold text-[var(--accent-amber)] hover:bg-[var(--accent-amber)]/25"
              title="Somar 1 tick (5 min)"
            >
              +1
            </button>
          </div>

          <button
            type="button"
            disabled={progresso.herosLuck <= 0}
            onClick={() => void gastarHerosLuck()}
            className="hidden h-8 items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-inset)] px-2.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent-amber)]/50 disabled:opacity-45 sm:inline-flex"
            title="Usar 1 ponto de Hero's Luck"
          >
            <Sparkles className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
            <span className="tabular-nums">Sorte {progresso.herosLuck}/3</span>
          </button>
        </div>

        {/* Ações e gavetas */}
        <div className="ml-auto flex items-center gap-0.5">
          {isSplit && (
            <>
              <button
                type="button"
                onClick={() => void atualizarConfig({ mapaADireita: !mapaADireita })}
                data-testid="toggle-map-side"
                title={mapaADireita ? 'Mover mapa para a esquerda' : 'Mover mapa para a direita (modo canhoto)'}
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
                  mapaADireita
                    ? 'bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                    : 'text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
                }`}
              >
                <ArrowLeftRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setLayoutPaisagem((l) => (l === 'dividido' ? 'cartao' : l === 'cartao' ? 'mapa' : 'dividido'))
                }
                title={`Layout: ${layoutPaisagem}`}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <Columns2 className="h-4 w-4" />
              </button>
              <span className="mx-1 hidden h-5 w-px bg-[var(--border-subtle)] sm:inline-block" />
            </>
          )}
          <button
            type="button"
            onClick={() => setComportamentosOpen(true)}
            className="flex h-9 items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            title="Comportamentos Padrão"
          >
            <ListChecks className="h-4 w-4 text-[var(--accent-amber)]" />
            <span className="hidden lg:inline">Padrão</span>
          </button>
          <button
            type="button"
            onClick={() => abrirFerramenta('oraculo')}
            className="mx-0.5 flex h-9 items-center gap-1.5 rounded-lg border border-[var(--accent-amber)]/45 bg-[var(--accent-amber-soft)] px-2.5 text-xs font-semibold text-[var(--accent-amber)] hover:bg-[var(--accent-amber)]/22"
            title="Oráculo, Imersão, Tempo, Recursos, Recompensas e Cola Rápida"
          >
            <Sparkles className="h-4 w-4" />
            <span className="hidden md:inline">Ferramentas</span>
          </button>
          <button
            type="button"
            onClick={() => setMinisOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            aria-label="Miniaturas"
            title="Miniaturas"
          >
            <Boxes className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            aria-label="Índice e busca"
            title="Índice e busca anti-spoiler"
          >
            <Search className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setJournalOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            aria-label="Diário"
            title="Diário e Flashbacks"
          >
            <NotebookPen className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            aria-label="Configurações e Backup"
            title="Configurações e Backup"
          >
            <Settings className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Banners condicionais */}
      {progresso.alertaDesvantagemIniciativa && (
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--accent-amber)]/40 bg-[var(--accent-amber-soft)] px-4 py-2 text-xs text-[var(--accent-amber)]">
          <span className="inline-flex items-center gap-2 font-medium">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Passagem de Tempo: Desvantagem no próximo teste de Surpresa ou Iniciativa.
          </span>
          <button
            type="button"
            onClick={() => void ativarAlertaIniciativa(false)}
            className="rounded-lg border border-[var(--accent-amber)]/50 px-2.5 py-1 font-semibold"
          >
            Aplicado
          </button>
        </div>
      )}

      {/* Área principal */}
      {isSplit ? (
        <div
          ref={containerRef}
          onPointerMove={onSplitPointerMove}
          onPointerUp={() => {
            draggingSplitRef.current = false
          }}
          className={`relative flex min-h-0 flex-1 overflow-hidden ${
            mapaADireita ? 'flex-row-reverse' : 'flex-row'
          }`}
        >
          {/* Painel do mapa */}
          {layoutPaisagem !== 'cartao' && (
            <div
              className="min-w-0 h-full overflow-hidden"
              style={{
                width: layoutPaisagem === 'mapa' ? '100%' : `${splitPct}%`,
              }}
            >
              <MapPanel />
            </div>
          )}

          {/* Divisor arrastável */}
          {layoutPaisagem === 'dividido' && (
            <div
              role="separator"
              aria-orientation="vertical"
              onPointerDown={(e) => {
                draggingSplitRef.current = true
                e.currentTarget.setPointerCapture?.(e.pointerId)
              }}
              className="w-2 shrink-0 cursor-col-resize bg-[var(--border-subtle)] transition-colors hover:bg-[var(--accent-amber)]/60"
            />
          )}

          {/* Painel direito: Cartão / Combate */}
          {layoutPaisagem !== 'mapa' && (
            <div className="flex min-w-0 flex-1 flex-col overflow-hidden bg-[var(--bg-obsidian)]">
              <div className="flex shrink-0 items-center gap-1.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2">
                <button
                  type="button"
                  onClick={() => setAbaDireita('cartao')}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                    abaDireita === 'cartao'
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Cartão
                </button>
                <button
                  type="button"
                  onClick={() => setAbaDireita('combate')}
                  className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                    abaDireita === 'combate'
                      ? 'border-[var(--accent-red)]/60 bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Swords className="h-3.5 w-3.5" />
                  Combate
                  {progresso.combateAtivo && (
                    <span className="rounded bg-[var(--accent-red)] px-1.5 py-0.5 text-[10px] text-white">
                      {progresso.combateAtivo.combatentes.filter((c) => c.pvAtual > 0).length}
                    </span>
                  )}
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-5">
                {abaDireita === 'cartao' ? (
                  <CardView
                    onAbrirCombate={abrirCombate}
                    onAbrirPadroes={() => setComportamentosOpen(true)}
                  />
                ) : (
                  <CombatPanel />
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Modo Retrato */
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <div className={`min-h-0 flex-1 ${abaRetrato === 'mapa' ? 'block' : 'hidden'}`}>
            <MapPanel />
          </div>
          {abaRetrato === 'cartao' && (
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <CardView
                onAbrirCombate={abrirCombate}
                onAbrirPadroes={() => setComportamentosOpen(true)}
              />
            </div>
          )}
          {abaRetrato === 'combate' && (
            <div className="min-h-0 flex-1 overflow-y-auto p-4">
              <CombatPanel />
            </div>
          )}

          {/* Barra inferior retrato */}
          <nav className="grid shrink-0 grid-cols-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {[
              { id: 'cartao' as const, rotulo: 'Cartão', icon: BookOpen },
              { id: 'mapa' as const, rotulo: 'Mapa', icon: MapIcon },
              { id: 'combate' as const, rotulo: 'Combate', icon: Swords },
            ].map((item) => {
              const Icon = item.icon
              const ativa = abaRetrato === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAbaRetrato(item.id)}
                  className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
                    ativa ? 'text-[var(--accent-amber)]' : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {ativa && (
                    <span className="absolute top-0 left-1/4 right-1/4 h-0.5 rounded-full bg-[var(--accent-amber)]" />
                  )}
                  <Icon className="h-5 w-5" />
                  {item.rotulo}
                </button>
              )
            })}
          </nav>
        </div>
      )}

      {/* Gavetas, Sheets e Modais */}
      <BehaviorsDrawer open={comportamentosOpen} onClose={() => setComportamentosOpen(false)} />
      <ToolsSheet open={toolsOpen} aba={toolsAba} onAbaChange={setToolsAba} onClose={() => setToolsOpen(false)} />
      <TimePassesModal onAbrirCombate={abrirCombate} />
      <MinisDrawer open={minisOpen} onClose={() => setMinisOpen(false)} />
      <SearchDrawer open={searchOpen} onClose={() => setSearchOpen(false)} />
      <JournalDrawer open={journalOpen} onClose={() => setJournalOpen(false)} />
      <SettingsDrawer open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <PreviouslyModal open={resumoOpen} onClose={() => setResumoOpen(false)} />
    </div>
  )
}
