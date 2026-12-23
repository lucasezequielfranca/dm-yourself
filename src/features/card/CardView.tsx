/**
 * Visualização de um cartão flexível (`sala`, `vila`, `evento_estrada`, `npc`, `encontro`).
 * Garante proteção estrita contra spoilers: nenhum texto oculto vai para o DOM antes da revelação.
 */
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Lock,
  MessageSquare,
  Square,
  Swords,
  Volume2,
} from 'lucide-react'
import { ESTADOS_SALA, type EstadoSala } from '../../domain/search/buscarDesbloqueados'
import { useAppStore } from '../../stores/useAppStore'
import { falarTexto, pararTTS, suportaTTS } from '../../services/tts'
import { RevealGuard } from '../../ui/RevealGuard'
import { BindingDecisionCard } from '../binding/BindingDecisionCard'
import { SilentCheckPanel } from '../silent-check/SilentCheckPanel'
import { Modal } from '../../ui/Overlay'

const TIPO_LABEL: Record<string, string> = {
  sala: 'Sala',
  vila: 'Vila / Local',
  evento_estrada: 'Evento de Estrada',
  npc: 'NPC',
  encontro: 'Encontro',
}

interface CardViewProps {
  onAbrirCombate: () => void
}

export function CardView({ onAbrirCombate }: CardViewProps) {
  const {
    campanha,
    capituloAtivo,
    progresso,
    entrarCartao,
    revelarMascara,
    ocultarMascara,
    atualizarNotaCartao,
    revelarTituloOriginal,
    definirEstadoSala,
    revelarMontagemMesa,
    iniciarCombateDoCartao,
  } = useAppStore()

  const [lendo, setLendo] = useState(false)
  const [saidaPendente, setSaidaPendente] = useState<{ rotulo: string; destino_id: string } | null>(null)

  const cartao = capituloAtivo?.pacote.cartoes.find((c) => c.id === progresso?.salaAtualId)

  useEffect(() => {
    void pararTTS()
    setLendo(false)
    setSaidaPendente(null)
  }, [cartao?.id])

  if (!campanha || !capituloAtivo || !progresso || !cartao) {
    return (
      <div className="p-6 text-sm text-[var(--text-secondary)]">
        Nenhum cartão carregado.
      </div>
    )
  }

  const reveladas = new Set(progresso.mascarasReveladas[cartao.id] ?? [])
  const tituloRevelado = progresso.titulosRevelados.includes(cartao.id)
  const estadoAtual: EstadoSala = progresso.estadosSalas[cartao.id] ?? 'em_exploracao'

  const topicosNpc = cartao.blocos_mascarados.filter((m) => m.tipo === 'npc_topico')
  const outrosBlocos = cartao.blocos_mascarados.filter((m) => m.tipo !== 'npc_topico')

  const saidasOcultasLiberadas = cartao.saidas_ocultas.filter((s) =>
    reveladas.has(s.revelada_por_mascara_id)
  )
  const todasSaidas = [
    ...cartao.saidas_visiveis.map((s) => ({ ...s, oculta: false })),
    ...saidasOcultasLiberadas.map((s) => ({ rotulo: s.rotulo, destino_id: s.destino_id, oculta: true })),
  ]

  const handleToggleTTS = async () => {
    if (lendo) {
      await pararTTS()
      setLendo(false)
      return
    }
    setLendo(true)
    await falarTexto(cartao.texto_caixa_visivel, {
      rate: campanha.config.ttsRate,
      voiceUri: campanha.config.ttsVoiceUri,
      onEnd: () => setLendo(false),
    })
  }

  const handleClicarSaida = (s: { rotulo: string; destino_id: string }) => {
    const destDestravado = progresso.cartoesDestravados.includes(s.destino_id)
    if (destDestravado) {
      void entrarCartao(s.destino_id, false)
    } else {
      setSaidaPendente(s)
    }
  }

  const confirmarEntradaNova = async () => {
    if (!saidaPendente) return
    const dest = saidaPendente.destino_id
    setSaidaPendente(null)
    await entrarCartao(dest, true)
  }

  const pistasOuvirDoCartao = (progresso.testesOuvirRevelados[cartao.id] ?? [])
    .map((id) => cartao.blocos_mascarados.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))

  const montagemRevelada = progresso.montagensReveladas.includes(cartao.id)

  return (
    <div className="space-y-4 pb-8">
      {/* Cabeçalho do cartão */}
      <header className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
                {TIPO_LABEL[cartao.tipo] ?? cartao.tipo}
              </span>
              {capituloAtivo.pacote.tipo_regiao === 'cidade_segura' && (
                <span className="rounded-md bg-[var(--accent-green)]/15 px-2 py-0.5 text-[11px] font-medium text-[var(--accent-green)]">
                  Cidade segura
                </span>
              )}
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              {cartao.titulo_neutro}
            </h2>
          </div>

          <select
            value={estadoAtual}
            onChange={(e) => void definirEstadoSala(cartao.id, e.target.value as EstadoSala)}
            aria-label="Marcador de estado da sala"
            className="h-11 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-amber)] focus:outline-none"
          >
            {ESTADOS_SALA.map((st) => (
              <option key={st.id} value={st.id}>
                {st.rotulo}
              </option>
            ))}
          </select>
        </div>

        {/* Título original do livro sempre protegido por RevealGuard */}
        {cartao.titulo_original_oculto && (
          <RevealGuard
            compact
            revealed={tituloRevelado}
            onReveal={() => void revelarTituloOriginal(cartao.id)}
            label={tituloRevelado ? 'Título original do módulo' : 'Revelar título original do módulo'}
            renderRevealed={() => (
              <span className="font-semibold text-[var(--text-primary)]">
                {cartao.titulo_original_oculto}
              </span>
            )}
          />
        )}
      </header>

      {/* Texto descritivo em caixa + TTS */}
      {cartao.texto_caixa_visivel && (
        <section className="rounded-2xl border border-[var(--accent-amber)]/30 bg-[#1a1d24] p-4 shadow-inner">
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-amber)]">
              Descrição inicial (segura)
            </span>
            {suportaTTS() && (
              <button
                type="button"
                onClick={handleToggleTTS}
                className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium ${
                  lendo
                    ? 'border-[var(--accent-red)]/50 bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-amber)]/60'
                }`}
              >
                {lendo ? <Square className="h-3.5 w-3.5 fill-current" /> : <Volume2 className="h-3.5 w-3.5 text-[var(--accent-amber)]" />}
                {lendo ? 'Parar' : 'Ouvir'}
              </button>
            )}
          </div>
          <p className="boxed-narrative text-[15px] text-[var(--text-primary)]">
            {cartao.texto_caixa_visivel}
          </p>
        </section>
      )}

      {/* Pistas auditivas previamente ouvidas da porta */}
      {pistasOuvirDoCartao.length > 0 && (
        <section className="rounded-xl border border-[var(--accent-blue)]/40 bg-[var(--accent-blue)]/10 p-3.5 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent-blue)]">
            Ouvido antes de entrar
          </div>
          {pistasOuvirDoCartao.map((p) => (
            <p key={p.id} className="mt-1 text-[var(--text-primary)]">
              {p.conteudo}
            </p>
          ))}
        </section>
      )}

      {/* Decisão Vinculante (Binding Decision) */}
      <BindingDecisionCard cartaoId={cartao.id} />

      {/* Verificador Silencioso + Ouvir em Portas */}
      <SilentCheckPanel cartao={cartao} todasSaidasVisiveis={cartao.saidas_visiveis} />

      {/* Tópicos de NPC */}
      {topicosNpc.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
            <MessageSquare className="h-4 w-4 text-[var(--accent-amber)]" />
            Assuntos para perguntar
          </div>
          {capituloAtivo.pacote.tipo_regiao === 'cidade_segura' && (
            <p className="text-xs text-[var(--accent-green)]">
              Cidade segura: 1 boato grátis por NPC (sem necessidade de rolagem).
            </p>
          )}
          <div className="space-y-2">
            {topicosNpc.map((m) => (
              <RevealGuard
                key={m.id}
                revealed={reveladas.has(m.id)}
                onReveal={() => void revelarMascara(cartao.id, m.id)}
                onHide={() => void ocultarMascara(cartao.id, m.id)}
                label={m.topico || m.rotulo}
                badge="Tópico"
                renderRevealed={() => <p>{m.conteudo}</p>}
              />
            ))}
          </div>
        </section>
      )}

      {/* Blocos mascarados (tarjas anti-spoiler estilo Reddit) */}
      {outrosBlocos.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Detalhes protegidos
          </h3>
          <div className="space-y-2.5">
            {outrosBlocos.map((m) => {
              const condNorm = (m.condicao ?? '')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .trim()
              const condicaoAtiva =
                m.tipo === 'condicional' &&
                Boolean(condNorm) &&
                condNorm.includes(progresso.periodoDia)

              const badge =
                m.tipo === 'condicional'
                  ? m.condicao
                    ? condicaoAtiva
                      ? `Condição ativa: ${m.condicao}`
                      : `Condição: ${m.condicao}`
                    : 'Condicional'
                  : m.tipo === 'elemento_visivel'
                    ? 'Visível'
                    : m.tipo === 'stat_block'
                      ? 'Estatísticas'
                      : 'Neutro'
              return (
                <div
                  key={m.id}
                  className={condicaoAtiva ? 'rounded-xl ring-1 ring-[var(--accent-amber)]/60' : ''}
                >
                  <RevealGuard
                    revealed={reveladas.has(m.id)}
                    onReveal={() => void revelarMascara(cartao.id, m.id)}
                    onHide={() => void ocultarMascara(cartao.id, m.id)}
                    label={m.rotulo}
                    badge={badge}
                    renderRevealed={() => <p>{m.conteudo}</p>}
                  />
                </div>
              )
            })}
          </div>
        </section>
      )}

      {/* Notas rápidas desta sala */}
      <details className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
        <summary className="cursor-pointer text-sm font-semibold text-[var(--text-primary)]">
          Notas desta sala
          {(progresso.notasPorCartao?.[cartao.id] ?? '').trim() && (
            <span className="ml-2 rounded-md bg-[var(--accent-amber-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent-amber)]">
              com nota
            </span>
          )}
        </summary>
        <textarea
          rows={3}
          value={progresso.notasPorCartao?.[cartao.id] ?? ''}
          onChange={(e) => void atualizarNotaCartao(cartao.id, e.target.value)}
          placeholder="Ex.: deixei duas tochas encostadas na parede; porta precisa de chave prateada…"
          className="mt-3 w-full rounded-xl border border-[var(--border-strong)] bg-[var(--bg-inset)] p-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-amber)] focus:outline-none"
        />
      </details>

      {/* Encontro / Montagem de Mesa (oculto até revelar máscara quando oculto_por_mascara_id está definido) */}
      {cartao.combate?.tem_encontro &&
        (!cartao.combate.oculto_por_mascara_id ||
          reveladas.has(cartao.combate.oculto_por_mascara_id)) && (
        <section
          data-testid="card-combat-section"
          className="space-y-3 rounded-2xl border border-[var(--accent-red)]/35 bg-[var(--bg-surface)] p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Swords className="h-4 w-4 text-[var(--accent-red)]" />
              Cena tática / Encontro
            </div>
            <button
              type="button"
              onClick={async () => {
                await iniciarCombateDoCartao(cartao)
                onAbrirCombate()
              }}
              className="touch-btn-sm inline-flex items-center gap-2 rounded-xl bg-[var(--accent-red)] px-4 text-xs font-semibold text-white hover:brightness-110"
            >
              <Swords className="h-3.5 w-3.5" />
              Iniciar Combate da Sala
            </button>
          </div>
          {cartao.combate.montagem_mesa && (
            <RevealGuard
              revealed={montagemRevelada}
              onReveal={() => void revelarMontagemMesa(cartao.id)}
              label="Resumo de Montagem de Mesa"
              badge="Tático"
              renderRevealed={() => <p>{cartao.combate!.montagem_mesa}</p>}
            />
          )}
        </section>
      )}

      {/* Saídas */}
      {todasSaidas.length > 0 && (
        <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Saídas e acessos
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {todasSaidas.map((s) => {
              const destCartao = capituloAtivo.pacote.cartoes.find((c) => c.id === s.destino_id)
              const destDestravado = progresso.cartoesDestravados.includes(s.destino_id)
              const destEstado = progresso.estadosSalas[s.destino_id]
              const rotuloEstado = ESTADOS_SALA.find((e) => e.id === destEstado)?.rotulo
              return (
                <button
                  key={`${s.destino_id}-${s.rotulo}`}
                  type="button"
                  onClick={() => handleClicarSaida(s)}
                  className={`touch-btn flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                    s.oculta
                      ? 'border-[var(--accent-amber)]/60 bg-[var(--accent-amber-soft)] hover:bg-[var(--accent-amber)]/25'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] hover:border-[var(--accent-amber)]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-[var(--text-primary)]">
                      {s.rotulo}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                      {destDestravado ? (
                        <span>
                          {destCartao?.titulo_neutro} · {rotuloEstado ?? 'Visitada'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--accent-amber)]">
                          <Lock className="h-3 w-3" />
                          Inédita (travada)
                        </span>
                      )}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                </button>
              )
            })}
          </div>
        </section>
      )}

      {/* Confirmação ao entrar em área inédita */}
      <Modal
        open={saidaPendente !== null}
        onClose={() => setSaidaPendente(null)}
        title="Entrar em área inédita?"
        subtitle={saidaPendente?.rotulo}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Lembre-se do fluxo do <em>DM Yourself</em>: verifique seus <strong>Comportamentos Padrão</strong> ou faça uma <strong>Binding Decision</strong> antes de abrir a nova sala. Ela será aberta com todas as tarjas travadas
            {campanha.config.registroTempoAtivo ? ' (+1 tick de exploração).' : '.'}
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaidaPendente(null)}
              className="touch-btn rounded-xl border border-[var(--border-strong)] px-4 text-sm"
            >
              Ainda não
            </button>
            <button
              type="button"
              onClick={confirmarEntradaNova}
              className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#111318]"
            >
              Entrar agora
            </button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
