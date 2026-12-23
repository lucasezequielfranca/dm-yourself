/**
 * Visualização editorial de um cartão (folio de RPG limpo, sem caixas aninhadas).
 *
 * Proteção anti-spoiler e fluxo DM Yourself:
 * 1) Título neutro + texto seguro (com leitura TTS + Imersão 1d6 inline).
 * 2) Binding Decision real: enquanto não firmada (quando exigida), resolução,
 *    testes silenciosos, detalhes protegidos e encontro permanecem fora do DOM.
 * 3) Objetos/tópicos visíveis escolhidos na decisão abrem automaticamente.
 * 4) Saídas sempre visíveis com Ouvir em Portas integrado e modal de abordagem.
 */
import { useEffect, useState } from 'react'
import {
  ArrowRight,
  Dices,
  Ear,
  Lock,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Square,
  Swords,
  Volume2,
} from 'lucide-react'
import type { SentidoBasico } from '../../content/rules-dmy/imersao'
import {
  rolarImersaoBasica,
  rolarImersaoEstendida,
  type ResultadoImersaoEstendida,
} from '../../domain/rules/imersao'
import { ESTADOS_SALA, type EstadoSala } from '../../domain/search/buscarDesbloqueados'
import { useAppStore } from '../../stores/useAppStore'
import { falarTexto, pararTTS, suportaTTS } from '../../services/tts'
import { RevealGuard } from '../../ui/RevealGuard'
import { BindingDecisionCard } from '../binding/BindingDecisionCard'
import { ListenAtDoorsBox, SilentCheckPanel } from '../silent-check/SilentCheckPanel'
import { Modal } from '../../ui/Overlay'

const TIPO_LABEL: Record<string, string> = {
  sala: 'Sala',
  vila: 'Vila / Local',
  evento_estrada: 'Evento de Estrada',
  npc: 'NPC',
  encontro: 'Encontro',
}

const ABORDAGENS_ENTRADA = [
  'Entrar furtivo',
  'Procurar armadilhas',
  'Seguir Comportamentos Padrão',
] as const

interface CardViewProps {
  onAbrirCombate: () => void
  onAbrirPadroes?: () => void
}

function sugerirPericiaPorDecisao(acoes: string[]): string | undefined {
  const txt = acoes.join(' ').toLowerCase()
  if (txt.includes('armadilha')) return 'Percepção'
  if (txt.includes('portas') || txt.includes('tesouro')) return 'Investigação'
  if (txt.includes('conversar')) return 'Persuasão'
  return undefined
}

export function CardView({ onAbrirCombate, onAbrirPadroes }: CardViewProps) {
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
    adicionarDiario,
  } = useAppStore()

  const [lendo, setLendo] = useState(false)
  const [saidaPendente, setSaidaPendente] = useState<{ rotulo: string; destino_id: string } | null>(null)
  const [abordagem, setAbordagem] = useState<string>('')
  const [ouvirSaidasAberto, setOuvirSaidasAberto] = useState(false)
  const [imersaoSentido, setImersaoSentido] = useState<SentidoBasico | null>(null)
  const [imersaoDetalhe, setImersaoDetalhe] = useState<ResultadoImersaoEstendida | null>(null)

  const cartao = capituloAtivo?.pacote.cartoes.find((c) => c.id === progresso?.salaAtualId)

  useEffect(() => {
    void pararTTS()
    setLendo(false)
    setSaidaPendente(null)
    setAbordagem('')
    setOuvirSaidasAberto(false)
    setImersaoSentido(null)
    setImersaoDetalhe(null)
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
  const isCidadeSegura = capituloAtivo.pacote.tipo_regiao === 'cidade_segura'

  const topicosNpc = cartao.blocos_mascarados.filter((m) => m.tipo === 'npc_topico')
  const outrosBlocos = cartao.blocos_mascarados.filter((m) => m.tipo !== 'npc_topico')
  const opcoesVisiveisBinding = cartao.blocos_mascarados
    .filter((m) => m.tipo === 'elemento_visivel' || m.tipo === 'npc_topico')
    .map((m) => ({
      id: m.id,
      rotulo: m.topico || m.rotulo,
      tipo: m.tipo as 'elemento_visivel' | 'npc_topico',
    }))

  const temConteudoProtegido =
    cartao.blocos_mascarados.length > 0 ||
    cartao.testes_silenciosos.length > 0 ||
    Boolean(cartao.combate?.tem_encontro)
  const decisoesSala = progresso.decisoesPorCartao?.[cartao.id] ?? []
  const decisaoFirmadaNaSala =
    progresso.decisaoVinculanteAtual?.cartaoId === cartao.id ||
    decisoesSala.length > 0 ||
    (progresso.mascarasReveladas[cartao.id]?.length ?? 0) > 0
  const exigirGate = campanha.config.exigirBindingDecision !== false
  const resolucaoLiberada = !exigirGate || !temConteudoProtegido || decisaoFirmadaNaSala

  const ultimaDecisao =
    progresso.decisaoVinculanteAtual?.cartaoId === cartao.id
      ? progresso.decisaoVinculanteAtual
      : decisoesSala[decisoesSala.length - 1] ?? null
  const periciaSugerida = ultimaDecisao
    ? sugerirPericiaPorDecisao(ultimaDecisao.acoesIds)
    : undefined
  const escolhidasDecisaoSet = new Set(
    decisoesSala.flatMap((d) => d.mascarasEscolhidasIds ?? [])
  )

  const saidasOcultasLiberadas = cartao.saidas_ocultas.filter((s) =>
    reveladas.has(s.revelada_por_mascara_id)
  )
  const todasSaidas = [
    ...cartao.saidas_visiveis.map((s) => ({ ...s, oculta: false })),
    ...saidasOcultasLiberadas.map((s) => ({
      rotulo: s.rotulo,
      destino_id: s.destino_id,
      oculta: true,
    })),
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

  const handleRolarImersao = () => {
    const s = rolarImersaoBasica()
    setImersaoSentido(s)
    setImersaoDetalhe(null)
  }

  const handleRolarImersaoEstendida = () => {
    if (!imersaoSentido) return
    const res = rolarImersaoEstendida(imersaoSentido.id, {
      ambienteSom: isCidadeSegura ? 'assentamento' : 'subterraneo',
      modoVisao: cartao.tipo === 'npc' ? 'npc' : 'ambiente',
      incluirIntensidade: true,
    })
    setImersaoDetalhe(res)
  }

  const handleClicarSaida = (s: { rotulo: string; destino_id: string }) => {
    const destDestravado = progresso.cartoesDestravados.includes(s.destino_id)
    if (destDestravado) {
      void entrarCartao(s.destino_id, false)
    } else {
      setAbordagem('')
      setSaidaPendente(s)
    }
  }

  const confirmarEntradaNova = async (ticksOverride?: number) => {
    if (!saidaPendente) return
    const dest = saidaPendente.destino_id
    const rotulo = saidaPendente.rotulo
    const ab = abordagem
    setSaidaPendente(null)
    await entrarCartao(dest, ticksOverride === undefined, ticksOverride)
    if (ab) {
      await adicionarDiario('decisao', `Abordagem: ${rotulo}`, ab, dest)
    }
  }

  const pistasOuvirDoCartao = (progresso.testesOuvirRevelados[cartao.id] ?? [])
    .map((id) => cartao.blocos_mascarados.find((m) => m.id === id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m))

  const montagemRevelada = progresso.montagensReveladas.includes(cartao.id)

  return (
    <div className="space-y-6 pb-10">
      {/* Cabeçalho editorial do cartão */}
      <header className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-widest">
              <span className="text-[var(--accent-amber)]">
                {TIPO_LABEL[cartao.tipo] ?? cartao.tipo}
              </span>
              {isCidadeSegura && (
                <>
                  <span className="text-[var(--text-muted)]">·</span>
                  <span className="text-[var(--accent-green)]">Cidade segura</span>
                </>
              )}
            </div>
            <h2 className="folio-title text-3xl font-bold leading-tight text-[var(--text-primary)]">
              {cartao.titulo_neutro}
            </h2>
          </div>

          <select
            value={estadoAtual}
            onChange={(e) => void definirEstadoSala(cartao.id, e.target.value as EstadoSala)}
            aria-label="Marcador de estado da sala"
            className="h-10 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-amber)] focus:outline-none"
          >
            {ESTADOS_SALA.map((st) => (
              <option key={st.id} value={st.id}>
                {st.rotulo}
              </option>
            ))}
          </select>
        </div>

        {/* Título original do livro protegido por RevealGuard */}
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

      {/* Descrição inicial segura (pergaminho escuro) + TTS + Imersão 1d6 inline */}
      {cartao.texto_caixa_visivel && (
        <section className="space-y-3 rounded-2xl border border-[var(--accent-amber)]/25 bg-[var(--bg-parchment-dark)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[var(--accent-amber)]">
              Descrição inicial (segura)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="inline-immersion-btn"
                onClick={handleRolarImersao}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 text-xs font-medium text-[var(--accent-amber)] hover:border-[var(--accent-amber)]/60"
                title="Rolar 1d6 na tabela sensorial de imersão (DM Yourself p. 19)"
              >
                <Dices className="h-3.5 w-3.5" />
                Imersão 1d6
              </button>
              {suportaTTS() && (
                <button
                  type="button"
                  onClick={handleToggleTTS}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                    lendo
                      ? 'border-[var(--accent-red)]/50 bg-[var(--accent-red)]/15 text-[var(--accent-red)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-primary)] hover:border-[var(--accent-amber)]/60'
                  }`}
                >
                  {lendo ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5 text-[var(--accent-amber)]" />
                  )}
                  {lendo ? 'Parar' : 'Ouvir'}
                </button>
              )}
            </div>
          </div>

          <p className="boxed-narrative text-[var(--text-primary)]">
            {cartao.texto_caixa_visivel}
          </p>

          {imersaoSentido && (
            <div
              data-testid="inline-immersion-result"
              className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[var(--accent-amber)]/35 bg-[var(--bg-surface)]/80 px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <div className="font-semibold text-[var(--accent-amber)]">
                  Imersão (d6 = {imersaoSentido.id}) — {imersaoSentido.nome}
                </div>
                <p className="text-[var(--text-secondary)]">
                  {imersaoDetalhe ? imersaoDetalhe.detalhe : imersaoSentido.exemplos}
                </p>
              </div>
              {!imersaoDetalhe && (
                <button
                  type="button"
                  onClick={handleRolarImersaoEstendida}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--accent-amber)]/40 px-2 py-1 text-[11px] text-[var(--accent-amber)] hover:bg-[var(--accent-amber-soft)]"
                >
                  <Sparkles className="h-3 w-3" />
                  Estendida
                </button>
              )}
            </div>
          )}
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

      {/* Passo 1: Binding Decision (gate real antes da resolução) */}
      <BindingDecisionCard
        cartaoId={cartao.id}
        opcoesVisiveis={opcoesVisiveisBinding}
        exigindoGate={exigirGate && temConteudoProtegido}
        jaFirmada={decisaoFirmadaNaSala}
        onAbrirPadroes={onAbrirPadroes}
      />

      {/* Passo 2: Resolução protegida (só monta no DOM após Binding Decision!) */}
      {!resolucaoLiberada ? (
        <section
          data-testid="resolution-gate-locked"
          className="flex items-start gap-3 rounded-2xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)]/55 p-4 text-sm"
        >
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent-amber)]" />
          <div className="space-y-1">
            <div className="font-semibold text-[var(--text-primary)]">
              Resolução protegida contra spoilers
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Testes silenciosos, detalhes ocultos, assuntos de NPC e eventual encontro tático só são montados na tela depois que você firmar o que vai fazer acima (ou tocar em <strong>Seguir Padrão</strong>).
            </p>
          </div>
        </section>
      ) : (
        <div className="space-y-5">
          {/* Verificador Silencioso */}
          <SilentCheckPanel
            cartao={cartao}
            todasSaidasVisiveis={cartao.saidas_visiveis}
            periciaSugerida={periciaSugerida}
          />

          {/* Tópicos de NPC */}
          {topicosNpc.length > 0 && (
            <section className="space-y-2.5 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                <MessageSquare className="h-4 w-4 text-[var(--accent-amber)]" />
                Assuntos para perguntar
              </div>
              {isCidadeSegura && (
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
                    badge={escolhidasDecisaoSet.has(m.id) ? 'Na decisão' : 'Tópico'}
                    renderRevealed={() => <p>{m.conteudo}</p>}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Blocos mascarados (tarjas anti-spoiler) */}
          {outrosBlocos.length > 0 && (
            <section className="space-y-2.5 border-b border-[var(--border-subtle)] pb-4">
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
                      : escolhidasDecisaoSet.has(m.id)
                        ? 'Na decisão'
                        : m.tipo === 'elemento_visivel'
                          ? 'Visível'
                          : m.tipo === 'stat_block'
                            ? 'Estatísticas'
                            : 'Neutro'
                  return (
                    <div
                      key={m.id}
                      className={
                        condicaoAtiva ? 'rounded-xl ring-1 ring-[var(--accent-amber)]/65' : ''
                      }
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

          {/* Encontro / Montagem de Mesa (ainda protegido por oculto_por_mascara_id!) */}
          {cartao.combate?.tem_encontro &&
            (!cartao.combate.oculto_por_mascara_id ||
              reveladas.has(cartao.combate.oculto_por_mascara_id)) && (
              <section
                data-testid="card-combat-section"
                className="space-y-3 rounded-2xl border border-[var(--accent-red)]/40 bg-[var(--bg-surface)] p-4"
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
        </div>
      )}

      {/* Passo 3: Saídas e Ouvir em Portas (sempre acessível) */}
      {todasSaidas.length > 0 && (
        <section className="space-y-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              Saídas e acessos
            </h3>
            <button
              type="button"
              onClick={() => setOuvirSaidasAberto((v) => !v)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium ${
                ouvirSaidasAberto
                  ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Ear className="h-3.5 w-3.5" />
              Ouvir em Portas
            </button>
          </div>

          {ouvirSaidasAberto && (
            <ListenAtDoorsBox cartao={cartao} todasSaidasVisiveis={cartao.saidas_visiveis} />
          )}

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
                      ? 'border-[var(--accent-amber)]/65 bg-[var(--accent-amber-soft)] hover:bg-[var(--accent-amber)]/25'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--accent-amber)]/55'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="line-clamp-2 text-sm leading-snug font-medium text-[var(--text-primary)]">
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

      {/* Notas rápidas desta sala */}
      <details className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/70 p-3.5">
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

      {/* Confirmação de abordagem ao entrar em área inédita */}
      <Modal
        open={saidaPendente !== null}
        onClose={() => setSaidaPendente(null)}
        title="Entrar em área inédita?"
        subtitle={saidaPendente?.rotulo}
      >
        <div className="space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            Antes de abrir a nova sala, escolha sua abordagem inicial (opcional). A área abre com a resolução protegida até você firmar sua decisão.
          </p>

          <div className="flex flex-wrap gap-2">
            {ABORDAGENS_ENTRADA.map((op) => {
              const ativa = abordagem === op
              return (
                <button
                  key={op}
                  type="button"
                  onClick={() => setAbordagem(ativa ? '' : op)}
                  className={`min-h-[38px] rounded-xl border px-3 text-xs font-medium ${
                    ativa
                      ? 'border-[var(--accent-amber)] bg-[var(--accent-amber-soft)] text-[var(--accent-amber)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  {op}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setSaidaPendente(null)}
              className="touch-btn rounded-xl border border-[var(--border-strong)] px-4 text-sm"
            >
              Ainda não
            </button>
            {isCidadeSegura && campanha.config.registroTempoAtivo ? (
              <>
                <button
                  type="button"
                  onClick={() => void confirmarEntradaNova(0)}
                  className="touch-btn rounded-xl border border-[var(--accent-amber)]/50 bg-[var(--bg-elevated)] px-4 text-sm font-medium text-[var(--accent-amber)]"
                >
                  Entrar (0 ticks)
                </button>
                <button
                  type="button"
                  onClick={() => void confirmarEntradaNova(6)}
                  className="touch-btn rounded-xl bg-[var(--accent-amber)] px-4 text-sm font-semibold text-[#11100d]"
                >
                  Entrar (+30 min)
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => void confirmarEntradaNova()}
                className="touch-btn rounded-xl bg-[var(--accent-amber)] px-5 text-sm font-semibold text-[#11100d]"
              >
                Entrar agora
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  )
}
