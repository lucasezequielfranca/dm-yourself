/**
 * Store Zustand da campanha ativa, persistida transacionalmente no IndexedDB (Dexie).
 */
import { create } from 'zustand'
import {
  db,
  type CampaignConfig,
  type CampaignRecord,
  type ChapterRecord,
  type Combatente,
  type CombateAtivo,
  type ContadorCustom,
  type DecisaoVinculante,
  type IdentidadeSolo,
  type JournalRecord,
  type MarcadorMapa,
  type Missao,
  type ProgressRecord,
  type TipoJournal,
} from '../data/db'
import type { Cartao, Pacote } from '../domain/schema/pacote'
import type { EstadoSala } from '../domain/search/buscarDesbloqueados'
import {
  adicionarTicks,
  avancarTocha,
  proximoPeriodo,
  TICKS_TOCHA_PADRAO,
  type PeriodoDia,
} from '../domain/rules/tempo'
import {
  aplicarDescansoLongoRecursos,
  subirNivelPlotArmour,
  usarHerosLuck,
  usarHindsight,
  usarPlotArmour,
} from '../domain/rules/recursos'
import { calcularPvSolo, type EstadoPerseguicao } from '../domain/combat/combate'
import {
  LIMITE_TEMPO_SEM_LOG,
  type ComportamentosNaoTempo,
} from '../content/rules-dmy/comportamentos'
import type { Dificuldade } from '../content/rules-dmy/dificuldade'

interface AppState {
  carregando: boolean
  campanha: CampaignRecord | null
  capitulos: ChapterRecord[]
  capituloAtivo: ChapterRecord | null
  progresso: ProgressRecord | null
  checagensPendentes: number
  toast: string | null

  setToast: (msg: string | null) => void
  carregarCampanha: (campanhaId: string) => Promise<boolean>
  fecharCampanha: () => void
  trocarCapitulo: (capituloId: string) => Promise<void>
  recarregarAssets: () => Promise<void>

  // Navegação e cartões
  entrarCartao: (cartaoId: string, somarTickSeNovo?: boolean, ticksOverride?: number) => Promise<void>
  revelarMascara: (cartaoId: string, mascaraId: string) => Promise<void>
  ocultarMascara: (cartaoId: string, mascaraId: string) => Promise<void>
  revelarMultiplasMascaras: (cartaoId: string, mascaraIds: string[]) => Promise<void>
  revelarTituloOriginal: (cartaoId: string) => Promise<void>
  definirEstadoSala: (cartaoId: string, estado: EstadoSala) => Promise<void>
  registrarOuvirRevelado: (cartaoAlvoId: string, mascaraIds: string[]) => Promise<void>
  atualizarNotaCartao: (cartaoId: string, texto: string) => Promise<void>
  revelarMontagemMesa: (cartaoId: string) => Promise<void>
  revelarChefeMiniatura: (idChave: string) => Promise<void>

  // Binding Decision, Identidade Solo & Comportamentos
  firmarDecisao: (
    acoesIds: string[],
    textoLivre: string,
    somarTick: boolean,
    viaHindsight?: boolean,
    mascarasEscolhidasIds?: string[]
  ) => Promise<void>
  atualizarIdentidadeSolo: (identidade: IdentidadeSolo) => Promise<void>
  atualizarDeclaracaoIntencao: (texto: string) => Promise<void>
  atualizarHoraInGame: (hora: string) => Promise<void>
  toggleComportamentoTempo: (id: string) => Promise<{ ok: boolean; motivo?: string }>
  atualizarComportamentoNaoTempo: (campo: keyof ComportamentosNaoTempo, valor: string) => Promise<void>
  adicionarComportamentoPessoal: (texto: string) => Promise<void>
  editarComportamentoPessoal: (idx: number, texto: string) => Promise<void>
  removerComportamentoPessoal: (idx: number) => Promise<void>

  // Tempo, período, tocha e contadores
  somarTicks: (delta: number, motivo?: string) => Promise<void>
  consumirChecagemTempo: () => void
  ativarAlertaIniciativa: (ativo: boolean) => Promise<void>
  avancarPeriodoDia: () => Promise<void>
  definirPeriodoDia: (p: PeriodoDia) => Promise<void>
  alternarTocha: () => Promise<void>
  reacenderTocha: () => Promise<void>
  registrarDescansoCurto: (inseguro: boolean, novosDescansosHoje: number) => Promise<void>
  registrarDescansoLongo: () => Promise<void>
  adicionarContador: (nome: string, meta: number | null, nota: string) => Promise<void>
  ajustarContador: (id: string, delta: number) => Promise<{ atingiuMeta: boolean; contador?: ContadorCustom }>
  removerContador: (id: string) => Promise<void>

  // Recursos
  gastarHerosLuck: () => Promise<void>
  ajustarHerosLuck: (valor: number) => Promise<void>
  gastarHindsight: () => Promise<void>
  ajustarHindsight: (valor: number) => Promise<void>
  gastarResistenciaAprimorada: () => Promise<void>
  definirMaxResistencia: (max: number) => Promise<void>
  ativarPlotArmour: (historia: string, consequencia: string) => Promise<void>
  subirNivel: () => Promise<void>

  // Resumo / Campanha
  atualizarAcompanhantes: (lista: string[]) => Promise<void>
  adicionarMissao: (texto: string) => Promise<void>
  alternarMissao: (id: string) => Promise<void>
  removerMissao: (id: string) => Promise<void>
  atualizarConfig: (parcial: Partial<CampaignConfig>) => Promise<void>
  definirDificuldade: (dif: Dificuldade) => Promise<void>

  // Mapa
  definirMapaAtivo: (mapaId: string) => Promise<void>
  atualizarPinoMapa: (mapaId: string, pos: { x: number; y: number }) => Promise<void>
  adicionarMarcadorMapa: (mapaId: string, m: Omit<MarcadorMapa, 'id'>) => Promise<void>
  removerMarcadorMapa: (mapaId: string, marcadorId: string) => Promise<void>
  definirReguaPx: (mapaId: string, px: number) => Promise<void>
  marcarSalaReveladaNoMapa: (cartaoId: string) => Promise<void>

  // Combate & Perseguição
  iniciarCombateDoCartao: (cartao: Cartao) => Promise<void>
  adicionarCombatenteManual: (c: Omit<Combatente, 'id' | 'condicoes' | 'fugindoPorMoeda' | 'taticoRevelado' | 'statBlockRevelado'>) => Promise<void>
  atualizarCombate: (combate: CombateAtivo | null) => Promise<void>
  encerrarCombate: (resumo: string) => Promise<void>
  atualizarPerseguicao: (p: EstadoPerseguicao | null) => Promise<void>

  // Diário
  adicionarDiario: (tipo: TipoJournal, titulo: string, detalhe: string, cartaoId?: string) => Promise<void>
}

let toastTimer: number | null = null

export const useAppStore = create<AppState>((set, get) => {
  async function persistProgress(prox: ProgressRecord) {
    set({ progresso: prox })
    await db.progress.put(prox)
  }

  async function persistCampaign(camp: CampaignRecord) {
    const updated = { ...camp, updatedAt: Date.now() }
    set({ campanha: updated })
    await db.campaigns.put(updated)
  }

  async function logDiario(campanhaId: string, tipo: TipoJournal, titulo: string, detalhe: string, cartaoId?: string) {
    const entry: JournalRecord = {
      campanhaId,
      createdAt: Date.now(),
      tipo,
      cartaoId,
      titulo,
      detalhe,
    }
    await db.journal.add(entry)
  }

  function showToast(msg: string | null) {
    set({ toast: msg })
    if (toastTimer !== null) window.clearTimeout(toastTimer)
    if (msg) {
      toastTimer = window.setTimeout(() => {
        if (get().toast === msg) set({ toast: null })
      }, 3200)
    }
  }

  function pacoteAtivo(): Pacote | null {
    return get().capituloAtivo?.pacote ?? null
  }

  return {
    carregando: false,
    campanha: null,
    capitulos: [],
    capituloAtivo: null,
    progresso: null,
    checagensPendentes: 0,
    toast: null,

    setToast: showToast,

    carregarCampanha: async (campanhaId) => {
      set({ carregando: true })
      const [camp, caps, prog] = await Promise.all([
        db.campaigns.get(campanhaId),
        db.chapters.where('campanhaId').equals(campanhaId).toArray(),
        db.progress.get(campanhaId),
      ])
      if (!camp || caps.length === 0 || !prog) {
        set({ carregando: false, campanha: null, capitulos: [], capituloAtivo: null, progresso: null })
        return false
      }
      const capAtivo = caps.find((c) => c.capituloId === camp.capituloAtivoId) ?? caps[0]
      let progAjustado = prog
      const existeNoCap = capAtivo.pacote.cartoes.some((c) => c.id === prog.salaAtualId)
      if (!existeNoCap) {
        const salvo = prog.salaPorCapitulo?.[capAtivo.capituloId]
        const iniId =
          salvo && capAtivo.pacote.cartoes.some((c) => c.id === salvo)
            ? salvo
            : capAtivo.pacote.cartao_inicial_id ?? capAtivo.pacote.cartoes[0].id
        const destravados = new Set(prog.cartoesDestravados)
        destravados.add(iniId)
        progAjustado = {
          ...prog,
          salaAtualId: iniId,
          salaPorCapitulo: { ...(prog.salaPorCapitulo ?? {}), [capAtivo.capituloId]: iniId },
          cartoesDestravados: Array.from(destravados),
        }
        await db.progress.put(progAjustado)
      }
      set({
        carregando: false,
        campanha: camp,
        capitulos: caps,
        capituloAtivo: capAtivo,
        progresso: progAjustado,
        checagensPendentes: 0,
      })
      return true
    },

    fecharCampanha: () => {
      set({ campanha: null, capitulos: [], capituloAtivo: null, progresso: null, checagensPendentes: 0 })
    },

    trocarCapitulo: async (capituloId) => {
      const { campanha, capitulos, capituloAtivo, progresso } = get()
      if (!campanha || !progresso) return
      const cap = capitulos.find((c) => c.capituloId === capituloId)
      if (!cap) return
      const salaPorCap = { ...(progresso.salaPorCapitulo ?? {}) }
      if (capituloAtivo) salaPorCap[capituloAtivo.capituloId] = progresso.salaAtualId

      await persistCampaign({ ...campanha, capituloAtivoId: capituloId })
      const salvo = salaPorCap[capituloId]
      const iniId =
        salvo && cap.pacote.cartoes.some((c) => c.id === salvo)
          ? salvo
          : cap.pacote.cartao_inicial_id ?? cap.pacote.cartoes[0].id
      salaPorCap[capituloId] = iniId

      const destravados = new Set(progresso.cartoesDestravados)
      destravados.add(iniId)
      set({ capituloAtivo: cap })
      await persistProgress({
        ...progresso,
        salaAtualId: iniId,
        salaPorCapitulo: salaPorCap,
        cartoesDestravados: Array.from(destravados),
        mapaAtivoId: cap.pacote.mapas[0]?.mapa_id ?? progresso.mapaAtivoId,
      })
    },

    recarregarAssets: async () => {
      const { progresso } = get()
      if (progresso) set({ progresso: { ...progresso } })
    },

    entrarCartao: async (cartaoId, somarTickSeNovo = true, ticksOverride) => {
      const { progresso, campanha, capituloAtivo } = get()
      const pac = pacoteAtivo()
      if (!progresso || !campanha || !pac) return
      const cartao = pac.cartoes.find((c) => c.id === cartaoId)
      if (!cartao) return

      const jaDestravado = progresso.cartoesDestravados.includes(cartaoId)
      const destravados = jaDestravado
        ? progresso.cartoesDestravados
        : [...progresso.cartoesDestravados, cartaoId]
      const estadosSalas = { ...progresso.estadosSalas }
      if (!estadosSalas[cartaoId] || estadosSalas[cartaoId] === 'nao_visitada') {
        estadosSalas[cartaoId] = 'em_exploracao'
      }
      const salaPorCap = { ...(progresso.salaPorCapitulo ?? {}) }
      if (capituloAtivo) salaPorCap[capituloAtivo.capituloId] = cartaoId

      const pinosPorMapa = { ...progresso.pinosPorMapa }
      const jaReveladaMapa = (progresso.salasReveladasNoMapa ?? []).includes(cartaoId)
      if (cartao.mapa_id && cartao.posicao_mapa && (!jaDestravado || !jaReveladaMapa)) {
        pinosPorMapa[cartao.mapa_id] = { x: cartao.posicao_mapa.x, y: cartao.posicao_mapa.y }
      }

      const prox: ProgressRecord = {
        ...progresso,
        salaAtualId: cartaoId,
        salaPorCapitulo: salaPorCap,
        cartoesDestravados: destravados,
        estadosSalas,
        pinosPorMapa,
        mapaAtivoId: cartao.mapa_id ?? progresso.mapaAtivoId,
      }
      await persistProgress(prox)

      if (!jaDestravado) {
        await logDiario(campanha.id, 'auto', `Entrou em ${cartao.titulo_neutro}`, `Nova área destravada (${cartao.tipo}).`, cartaoId)
        const deltaTicks = ticksOverride !== undefined ? ticksOverride : somarTickSeNovo && cartao.tipo !== 'npc' ? 1 : 0
        if (deltaTicks > 0 && campanha.config.registroTempoAtivo) {
          await get().somarTicks(deltaTicks, `Entrada em ${cartao.titulo_neutro}`)
        }
      }
    },

    revelarMascara: async (cartaoId, mascaraId) => {
      const { progresso } = get()
      if (!progresso) return
      const atuais = progresso.mascarasReveladas[cartaoId] ?? []
      if (atuais.includes(mascaraId)) return
      await persistProgress({
        ...progresso,
        mascarasReveladas: { ...progresso.mascarasReveladas, [cartaoId]: [...atuais, mascaraId] },
      })
    },

    ocultarMascara: async (cartaoId, mascaraId) => {
      const { progresso } = get()
      if (!progresso) return
      const atuais = progresso.mascarasReveladas[cartaoId] ?? []
      if (!atuais.includes(mascaraId)) return
      await persistProgress({
        ...progresso,
        mascarasReveladas: {
          ...progresso.mascarasReveladas,
          [cartaoId]: atuais.filter((id) => id !== mascaraId),
        },
      })
    },

    atualizarNotaCartao: async (cartaoId, texto) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        notasPorCartao: { ...(progresso.notasPorCartao ?? {}), [cartaoId]: texto },
      })
    },

    revelarMultiplasMascaras: async (cartaoId, mascaraIds) => {
      const { progresso } = get()
      if (!progresso || mascaraIds.length === 0) return
      const atuais = new Set(progresso.mascarasReveladas[cartaoId] ?? [])
      mascaraIds.forEach((id) => atuais.add(id))
      await persistProgress({
        ...progresso,
        mascarasReveladas: { ...progresso.mascarasReveladas, [cartaoId]: Array.from(atuais) },
      })
    },

    revelarTituloOriginal: async (cartaoId) => {
      const { progresso } = get()
      if (!progresso || progresso.titulosRevelados.includes(cartaoId)) return
      await persistProgress({
        ...progresso,
        titulosRevelados: [...progresso.titulosRevelados, cartaoId],
      })
    },

    definirEstadoSala: async (cartaoId, estado) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        estadosSalas: { ...progresso.estadosSalas, [cartaoId]: estado },
      })
    },

    registrarOuvirRevelado: async (cartaoAlvoId, mascaraIds) => {
      const { progresso } = get()
      if (!progresso || mascaraIds.length === 0) return
      const atuais = new Set(progresso.testesOuvirRevelados[cartaoAlvoId] ?? [])
      mascaraIds.forEach((id) => atuais.add(id))
      await persistProgress({
        ...progresso,
        testesOuvirRevelados: {
          ...progresso.testesOuvirRevelados,
          [cartaoAlvoId]: Array.from(atuais),
        },
      })
    },

    revelarMontagemMesa: async (cartaoId) => {
      const { progresso } = get()
      if (!progresso || progresso.montagensReveladas.includes(cartaoId)) return
      await persistProgress({
        ...progresso,
        montagensReveladas: [...progresso.montagensReveladas, cartaoId],
      })
    },

    revelarChefeMiniatura: async (idChave) => {
      const { progresso } = get()
      if (!progresso || progresso.minisChefesRevelados.includes(idChave)) return
      await persistProgress({
        ...progresso,
        minisChefesRevelados: [...progresso.minisChefesRevelados, idChave],
      })
    },

    firmarDecisao: async (
      acoesIds,
      textoLivre,
      somarTick,
      viaHindsight = false,
      mascarasEscolhidasIds = []
    ) => {
      const { progresso, campanha } = get()
      const pac = pacoteAtivo()
      if (!progresso || !campanha || !pac) return
      const salaId = progresso.salaAtualId
      const cartao = pac.cartoes.find((c) => c.id === salaId)
      const decisao: DecisaoVinculante = {
        cartaoId: salaId,
        acoesIds,
        textoLivre: textoLivre.trim(),
        registradaEm: Date.now(),
        hindsightUsado: viaHindsight,
        mascarasEscolhidasIds: mascarasEscolhidasIds.length > 0 ? mascarasEscolhidasIds : undefined,
      }
      const prevLista = progresso.decisoesPorCartao?.[salaId] ?? []
      const decisoesPorCartao = {
        ...(progresso.decisoesPorCartao ?? {}),
        [salaId]: [...prevLista, decisao],
      }

      const mascarasAtuais = new Set(progresso.mascarasReveladas[salaId] ?? [])
      if (cartao && mascarasEscolhidasIds.length > 0) {
        const permitidas = new Set(
          cartao.blocos_mascarados
            .filter((m) => m.tipo === 'elemento_visivel' || m.tipo === 'npc_topico')
            .map((m) => m.id)
        )
        for (const mid of mascarasEscolhidasIds) {
          if (permitidas.has(mid)) mascarasAtuais.add(mid)
        }
      }

      await persistProgress({
        ...progresso,
        decisaoVinculanteAtual: decisao,
        decisoesPorCartao,
        mascarasReveladas: {
          ...progresso.mascarasReveladas,
          [salaId]: Array.from(mascarasAtuais),
        },
      })
      const resumo = [...acoesIds, textoLivre.trim()].filter(Boolean).join(' · ') || 'Ação livre'
      await logDiario(
        campanha.id,
        'decisao',
        `${viaHindsight ? 'Hindsight — ' : ''}${cartao?.titulo_neutro ?? salaId}`,
        resumo,
        salaId
      )
      showToast(
        viaHindsight
          ? 'Decisão atualizada via Hindsight.'
          : 'Binding Decision firmada — resolução liberada!'
      )
      if (somarTick && campanha.config.registroTempoAtivo) {
        await get().somarTicks(1, 'Binding Decision longa')
      }
    },

    atualizarIdentidadeSolo: async (identidade) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        identidadeSolo: identidade,
        acompanhantes: identidade.nomeSidekick.trim()
          ? [identidade.nomeSidekick.trim()]
          : progresso.acompanhantes,
      })
    },

    atualizarDeclaracaoIntencao: async (texto) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, declaracaoIntencao: texto })
    },

    atualizarHoraInGame: async (hora) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, horaInGame: hora })
    },

    toggleComportamentoTempo: async (id) => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha) return { ok: false }
      const atuais = progresso.comportamentos.tempoIds
      if (atuais.includes(id)) {
        await persistProgress({
          ...progresso,
          comportamentos: {
            ...progresso.comportamentos,
            tempoIds: atuais.filter((x) => x !== id),
          },
        })
        return { ok: true }
      }
      if (!campanha.config.registroTempoAtivo && atuais.length >= LIMITE_TEMPO_SEM_LOG) {
        return {
          ok: false,
          motivo: 'Sem Registro de Tempo ativo, o limite oficial é de 3 comportamentos. Ative o Registro de Tempo nas Configurações para liberar mais.',
        }
      }
      await persistProgress({
        ...progresso,
        comportamentos: {
          ...progresso.comportamentos,
          tempoIds: [...atuais, id],
        },
      })
      return { ok: true }
    },

    atualizarComportamentoNaoTempo: async (campo, valor) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        comportamentos: {
          ...progresso.comportamentos,
          naoTempo: { ...progresso.comportamentos.naoTempo, [campo]: valor },
        },
      })
    },

    adicionarComportamentoPessoal: async (texto) => {
      const { progresso } = get()
      const limpo = texto.trim()
      if (!progresso || !limpo) return
      await persistProgress({
        ...progresso,
        comportamentos: {
          ...progresso.comportamentos,
          pessoais: [...progresso.comportamentos.pessoais, limpo],
        },
      })
    },

    editarComportamentoPessoal: async (idx, texto) => {
      const { progresso } = get()
      if (!progresso) return
      const next = [...progresso.comportamentos.pessoais]
      next[idx] = texto
      await persistProgress({
        ...progresso,
        comportamentos: { ...progresso.comportamentos, pessoais: next },
      })
    },

    removerComportamentoPessoal: async (idx) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        comportamentos: {
          ...progresso.comportamentos,
          pessoais: progresso.comportamentos.pessoais.filter((_, i) => i !== idx),
        },
      })
    },

    somarTicks: async (delta, motivo) => {
      const { progresso, campanha, checagensPendentes } = get()
      if (!progresso || !campanha || delta <= 0) return
      const res = adicionarTicks(progresso.ticks, delta)
      const tocha = avancarTocha(progresso.tocha.ticksRestantes, progresso.tocha.acesa, delta)
      await persistProgress({
        ...progresso,
        ticks: res.novoTotal,
        tocha: { acesa: tocha.acesa, ticksRestantes: tocha.ticksRestantes },
      })
      if (tocha.apagouAgora) {
        await logDiario(campanha.id, 'auto', 'Tocha apagou', 'A duração da tocha chegou a zero.')
        showToast('Sua tocha apagou!')
      } else if (motivo) {
        showToast(`+${delta} tick (${delta * 5} min) — ${motivo}`)
      }
      if (res.checagensDisparadas > 0) {
        set({ checagensPendentes: checagensPendentes + res.checagensDisparadas })
      }
    },

    consumirChecagemTempo: () => {
      set((s) => ({ checagensPendentes: Math.max(0, s.checagensPendentes - 1) }))
    },

    ativarAlertaIniciativa: async (ativo) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, alertaDesvantagemIniciativa: ativo })
    },

    avancarPeriodoDia: async () => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, periodoDia: proximoPeriodo(progresso.periodoDia) })
    },

    definirPeriodoDia: async (p) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, periodoDia: p })
    },

    alternarTocha: async () => {
      const { progresso } = get()
      if (!progresso) return
      const acesa = !progresso.tocha.acesa
      const ticksRestantes =
        acesa && progresso.tocha.ticksRestantes <= 0 ? TICKS_TOCHA_PADRAO : progresso.tocha.ticksRestantes
      await persistProgress({ ...progresso, tocha: { acesa, ticksRestantes } })
    },

    reacenderTocha: async () => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, tocha: { acesa: true, ticksRestantes: TICKS_TOCHA_PADRAO } })
      showToast('Nova tocha acesa (12 ticks / 1 hora).')
    },

    registrarDescansoCurto: async (inseguro, novosDescansosHoje) => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha) return
      await persistProgress({ ...progresso, descansosCurtosHoje: novosDescansosHoje })
      await logDiario(
        campanha.id,
        'auto',
        'Descanso curto',
        inseguro ? 'Realizado em local inseguro (+12 ticks + checagem).' : 'Realizado em local seguro (+12 ticks).'
      )
      await get().somarTicks(12, 'Descanso curto')
    },

    registrarDescansoLongo: async () => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha) return
      const rec = aplicarDescansoLongoRecursos(progresso.resistenciaAprimorada.max)
      await persistProgress({
        ...progresso,
        herosLuck: rec.herosLuck,
        hindsight: rec.hindsight,
        resistenciaAprimorada: { ...progresso.resistenciaAprimorada, usos: rec.resistenciaUsos },
        descansosCurtosHoje: 0,
        periodoDia: 'manha',
      })
      await logDiario(
        campanha.id,
        'auto',
        'Descanso longo concluído',
        "Hero's Luck (3/3), Hindsight (3/3) e descansos curtos diários restaurados."
      )
      showToast('Descanso longo: recursos diários restaurados.')
    },

    adicionarContador: async (nome, meta, nota) => {
      const { campanha } = get()
      if (!campanha || !nome.trim()) return
      const novo: ContadorCustom = {
        id: `cnt_${Date.now()}`,
        nome: nome.trim(),
        valor: 0,
        meta,
        nota: nota.trim(),
      }
      await persistCampaign({
        ...campanha,
        contadoresCustom: [...campanha.contadoresCustom, novo],
      })
    },

    ajustarContador: async (id, delta) => {
      const { campanha } = get()
      if (!campanha) return { atingiuMeta: false }
      let alvo: ContadorCustom | undefined
      const lista = campanha.contadoresCustom.map((c) => {
        if (c.id !== id) return c
        alvo = { ...c, valor: Math.max(0, c.valor + delta) }
        return alvo
      })
      await persistCampaign({ ...campanha, contadoresCustom: lista })
      const atingiuMeta = Boolean(alvo && alvo.meta !== null && alvo.valor >= alvo.meta)
      if (atingiuMeta && alvo) {
        await logDiario(campanha.id, 'auto', `Contador atingiu meta: ${alvo.nome}`, `Valor ${alvo.valor}/${alvo.meta}. ${alvo.nota}`)
      }
      return { atingiuMeta, contador: alvo }
    },

    removerContador: async (id) => {
      const { campanha } = get()
      if (!campanha) return
      await persistCampaign({
        ...campanha,
        contadoresCustom: campanha.contadoresCustom.filter((c) => c.id !== id),
      })
    },

    gastarHerosLuck: async () => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha || progresso.herosLuck <= 0) return
      const n = usarHerosLuck(progresso.herosLuck)
      await persistProgress({ ...progresso, herosLuck: n })
      await logDiario(campanha.id, 'auto', "Hero's Luck usado", `Restam ${n}/3 usos hoje.`)
      showToast(`Hero's Luck usado (${n}/3 restantes).`)
    },

    ajustarHerosLuck: async (valor) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, herosLuck: Math.max(0, Math.min(3, valor)) })
    },

    gastarHindsight: async () => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha || progresso.hindsight <= 0) return
      const n = usarHindsight(progresso.hindsight)
      await persistProgress({ ...progresso, hindsight: n })
      await logDiario(campanha.id, 'auto', 'Hindsight usado', `Restam ${n}/3 usos hoje.`)
    },

    ajustarHindsight: async (valor) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, hindsight: Math.max(0, Math.min(3, valor)) })
    },

    gastarResistenciaAprimorada: async () => {
      const { progresso } = get()
      if (!progresso || progresso.resistenciaAprimorada.usos <= 0) return
      await persistProgress({
        ...progresso,
        resistenciaAprimorada: {
          ...progresso.resistenciaAprimorada,
          usos: progresso.resistenciaAprimorada.usos - 1,
        },
      })
    },

    definirMaxResistencia: async (max) => {
      const { progresso } = get()
      if (!progresso) return
      const m = Math.max(1, Math.min(6, max))
      await persistProgress({
        ...progresso,
        resistenciaAprimorada: { max: m, usos: Math.min(m, progresso.resistenciaAprimorada.usos) },
      })
    },

    ativarPlotArmour: async (historia, consequencia) => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha) return
      const novo = usarPlotArmour(progresso.plotArmour, campanha.dificuldade)
      await persistProgress({ ...progresso, plotArmour: novo })
      await logDiario(
        campanha.id,
        'auto',
        'Plot Armour ativado!',
        `Fuga: ${historia} | Consequência: ${consequencia}`
      )
      showToast('Plot Armour ativado e registrado no Diário.')
    },

    subirNivel: async () => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha) return
      const novo = subirNivelPlotArmour(progresso.plotArmour, campanha.dificuldade)
      await persistProgress({ ...progresso, plotArmour: novo })
      showToast(
        novo.disponivelNoNivel
          ? 'Novo nível! Plot Armour recarregado.'
          : 'Novo nível registrado (limite vitalício de Plot Armour já atingido).'
      )
    },

    atualizarAcompanhantes: async (lista) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, acompanhantes: lista })
    },

    adicionarMissao: async (texto) => {
      const { progresso } = get()
      const t = texto.trim()
      if (!progresso || !t) return
      const nova: Missao = { id: `q_${Date.now()}`, texto: t, concluida: false }
      await persistProgress({ ...progresso, missoes: [...progresso.missoes, nova] })
    },

    alternarMissao: async (id) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        missoes: progresso.missoes.map((m) => (m.id === id ? { ...m, concluida: !m.concluida } : m)),
      })
    },

    removerMissao: async (id) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        missoes: progresso.missoes.filter((m) => m.id !== id),
      })
    },

    atualizarConfig: async (parcial) => {
      const { campanha } = get()
      if (!campanha) return
      await persistCampaign({
        ...campanha,
        config: { ...campanha.config, ...parcial },
      })
    },

    definirDificuldade: async (dif) => {
      const { campanha } = get()
      if (!campanha) return
      await persistCampaign({ ...campanha, dificuldade: dif })
      showToast(`Dificuldade alterada para ${dif === 'facil' ? 'Fácil' : dif === 'normal' ? 'Normal' : 'Difícil'}.`)
    },

    definirMapaAtivo: async (mapaId) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, mapaAtivoId: mapaId })
    },

    atualizarPinoMapa: async (mapaId, pos) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        pinosPorMapa: { ...progresso.pinosPorMapa, [mapaId]: pos },
      })
    },

    adicionarMarcadorMapa: async (mapaId, m) => {
      const { progresso } = get()
      if (!progresso) return
      const atuais = progresso.marcadoresPorMapa?.[mapaId] ?? []
      const novo: MarcadorMapa = {
        ...m,
        id: `mk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      }
      await persistProgress({
        ...progresso,
        marcadoresPorMapa: {
          ...(progresso.marcadoresPorMapa ?? {}),
          [mapaId]: [...atuais, novo],
        },
      })
    },

    removerMarcadorMapa: async (mapaId, marcadorId) => {
      const { progresso } = get()
      if (!progresso) return
      const atuais = progresso.marcadoresPorMapa?.[mapaId] ?? []
      await persistProgress({
        ...progresso,
        marcadoresPorMapa: {
          ...(progresso.marcadoresPorMapa ?? {}),
          [mapaId]: atuais.filter((x) => x.id !== marcadorId),
        },
      })
    },

    definirReguaPx: async (mapaId, px) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({
        ...progresso,
        reguaPxPorMapa: {
          ...(progresso.reguaPxPorMapa ?? {}),
          [mapaId]: Math.max(8, Math.min(400, px)),
        },
      })
    },

    marcarSalaReveladaNoMapa: async (cartaoId) => {
      const { progresso } = get()
      if (!progresso) return
      const atuais = progresso.salasReveladasNoMapa ?? []
      if (atuais.includes(cartaoId)) return
      await persistProgress({
        ...progresso,
        salasReveladasNoMapa: [...atuais, cartaoId],
      })
    },

    iniciarCombateDoCartao: async (cartao) => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha || !cartao.combate?.tem_encontro) return
      const combatentes: Combatente[] = []
      cartao.combate.inimigos.forEach((ini, idxGrupo) => {
        const pvSolo = calcularPvSolo(ini.pv_original, campanha.dificuldade)
        for (let i = 1; i <= ini.quantidade; i++) {
          combatentes.push({
            id: `cmb_${Date.now()}_${idxGrupo}_${i}`,
            nome: ini.quantidade > 1 ? `${ini.nome} #${i}` : ini.nome,
            iniciativa: 10,
            pvAtual: pvSolo,
            pvMaxSolo: pvSolo,
            pvOriginal: ini.pv_original,
            ca: ini.ca,
            danoMedio: ini.dano_medio,
            arquetipoIa: ini.arquetipo_ia,
            resumoTatico: ini.resumo_tatico,
            statBlockCompleto: ini.stat_block_completo,
            condicoes: [],
            fugindoPorMoeda: false,
            taticoRevelado: false,
            statBlockRevelado: false,
            recarga: ini.recarga,
            acoesLendariasMax: ini.acoes_lendarias,
            acoesLendariasRestantes: ini.acoes_lendarias,
            acoesCovil: ini.acoes_covil,
          })
        }
      })
      const montagens = progresso.montagensReveladas.includes(cartao.id)
        ? progresso.montagensReveladas
        : [...progresso.montagensReveladas, cartao.id]
      await persistProgress({
        ...progresso,
        montagensReveladas: montagens,
        estadosSalas: { ...progresso.estadosSalas, [cartao.id]: 'inimigos_vivos' },
        combateAtivo: { cartaoId: cartao.id, rodada: 1, turnoIdx: 0, combatentes },
      })
      await logDiario(campanha.id, 'auto', `Combate iniciado (${cartao.titulo_neutro})`, `${combatentes.length} inimigo(s) com PV ajustado (${campanha.dificuldade}).`, cartao.id)
    },

    adicionarCombatenteManual: async (c) => {
      const { progresso } = get()
      if (!progresso) return
      const novo: Combatente = {
        ...c,
        id: `cmb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        condicoes: [],
        fugindoPorMoeda: false,
        taticoRevelado: false,
        statBlockRevelado: false,
      }
      const base = progresso.combateAtivo ?? { cartaoId: null, rodada: 1, turnoIdx: 0, combatentes: [] }
      await persistProgress({
        ...progresso,
        combateAtivo: { ...base, combatentes: [...base.combatentes, novo] },
      })
    },

    atualizarCombate: async (combate) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, combateAtivo: combate })
    },

    encerrarCombate: async (resumo) => {
      const { progresso, campanha } = get()
      if (!progresso || !campanha) return
      await persistProgress({ ...progresso, combateAtivo: null })
      await logDiario(campanha.id, 'auto', 'Combate encerrado', resumo, progresso.salaAtualId)
      showToast('Combate encerrado e registrado no Diário.')
    },

    atualizarPerseguicao: async (p) => {
      const { progresso } = get()
      if (!progresso) return
      await persistProgress({ ...progresso, perseguicaoAtiva: p })
    },

    adicionarDiario: async (tipo, titulo, detalhe, cartaoId) => {
      const { campanha, progresso } = get()
      if (!campanha) return
      await logDiario(campanha.id, tipo, titulo, detalhe, cartaoId ?? progresso?.salaAtualId)
    },
  }
})
