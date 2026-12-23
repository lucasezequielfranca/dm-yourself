/**
 * Banco local offline-first (IndexedDB via Dexie).
 * Todas as campanhas, capítulos, imagens de mapas, névoa (PNG), rabiscos S Pen (JSON),
 * progresso, diário e acervo global de miniaturas vivem aqui.
 */
import Dexie, { type EntityTable } from 'dexie'
import type { Pacote, TamanhoBase } from '../domain/schema/pacote'
import type { EstadoSala } from '../domain/search/buscarDesbloqueados'
import type { Dificuldade } from '../content/rules-dmy/dificuldade'
import type { PeriodoDia } from '../domain/rules/tempo'
import {
  COMPORTAMENTOS_NAO_TEMPO_VAZIO,
  type ComportamentosNaoTempo,
} from '../content/rules-dmy/comportamentos'
import type { EstadoPerseguicao } from '../domain/combat/combate'
import { MAX_HEROS_LUCK, MAX_HINDSIGHT } from '../domain/rules/recursos'
import { TICKS_TOCHA_PADRAO } from '../domain/rules/tempo'

export interface ContadorCustom {
  id: string
  nome: string
  valor: number
  meta: number | null
  nota: string
}

export interface CampaignConfig {
  registroTempoAtivo: boolean
  moralProbabilistica: boolean
  modoSPenExclusivo: boolean
  ttsRate: number
  ttsVoiceUri: string
  keepAwake?: boolean
  mapaADireita?: boolean
  exigirBindingDecision?: boolean
  nevoaGuiaSuave?: boolean
}

export interface IdentidadeSolo {
  nomePj: string
  nivel: number
  nomeSidekick: string
  papelSidekick: string
  tracosIdeaisVinculosDefeitos: string
}

export type TipoMarcadorMapa = 'porta_trancada' | 'armadilha' | 'tesouro' | 'nota'

export interface MarcadorMapa {
  id: string
  x: number // 0..1
  y: number // 0..1
  tipo: TipoMarcadorMapa
  rotulo?: string
}

export interface CampaignRecord {
  id: string
  nome: string
  dificuldade: Dificuldade
  contadoresCustom: ContadorCustom[]
  config: CampaignConfig
  capituloAtivoId: string
  updatedAt: number
}

export interface ChapterRecord {
  campanhaId: string
  capituloId: string
  pacote: Pacote
  importedAt: number
}

export interface AssetRecord {
  key: string // `${campanhaId}/${capituloId}/${baseName}`
  campanhaId: string
  mimeType: string
  blob: Blob
}

export interface DecisaoVinculante {
  cartaoId: string
  acoesIds: string[]
  textoLivre: string
  registradaEm: number
  hindsightUsado: boolean
  mascarasEscolhidasIds?: string[]
}

export interface Missao {
  id: string
  texto: string
  concluida: boolean
}

export interface Combatente {
  id: string
  nome: string
  iniciativa: number
  pvAtual: number
  pvMaxSolo: number
  pvOriginal: number
  ca: number
  danoMedio: string
  arquetipoIa: string
  resumoTatico: string
  statBlockCompleto: string
  condicoes: string[]
  fugindoPorMoeda: boolean
  taticoRevelado: boolean
  statBlockRevelado: boolean
  recarga?: string
  acoesLendariasMax?: number
  acoesLendariasRestantes?: number
  acoesCovil?: boolean
}

export interface CombateAtivo {
  cartaoId: string | null
  rodada: number
  turnoIdx: number
  combatentes: Combatente[]
}

export interface ProgressRecord {
  campanhaId: string
  salaAtualId: string
  salaPorCapitulo?: Record<string, string>
  cartoesDestravados: string[]
  titulosRevelados: string[]
  estadosSalas: Record<string, EstadoSala>
  mascarasReveladas: Record<string, string[]>
  testesOuvirRevelados: Record<string, string[]>
  notasPorCartao?: Record<string, string>
  decisaoVinculanteAtual: DecisaoVinculante | null
  decisoesPorCartao?: Record<string, DecisaoVinculante[]>
  declaracaoIntencao?: string
  horaInGame?: string
  identidadeSolo?: IdentidadeSolo
  salasReveladasNoMapa?: string[]
  ticks: number
  descansosCurtosHoje: number
  periodoDia: PeriodoDia
  tocha: { acesa: boolean; ticksRestantes: number }
  alertaDesvantagemIniciativa: boolean
  herosLuck: number
  hindsight: number
  resistenciaAprimorada: { usos: number; max: number }
  plotArmour: { disponivelNoNivel: boolean; usosVitalicios: number }
  comportamentos: {
    tempoIds: string[]
    naoTempo: ComportamentosNaoTempo
    pessoais: string[]
  }
  acompanhantes: string[]
  missoes: Missao[]
  pinosPorMapa: Record<string, { x: number; y: number }>
  marcadoresPorMapa?: Record<string, MarcadorMapa[]>
  reguaPxPorMapa?: Record<string, number>
  mapaAtivoId: string | null
  combateAtivo: CombateAtivo | null
  perseguicaoAtiva: EstadoPerseguicao | null
  minisChefesRevelados: string[]
  montagensReveladas: string[]
}

export interface FogRecord {
  key: string // `${campanhaId}/${capituloId}/${mapaId}`
  campanhaId: string
  blob: Blob
  width: number
  height: number
  updatedAt: number
}

export interface PontoSPen {
  x: number // 0..1 normalizado
  y: number // 0..1 normalizado
  p?: number // pressão da S Pen (0..1)
}

export interface TracoSPen {
  id: string
  cor: string
  largura: number // em fração relativa da largura base (ex.: 0.003)
  pontos: PontoSPen[]
}

export interface DoodleRecord {
  key: string // `${campanhaId}/${capituloId}/${mapaId}`
  campanhaId: string
  tracos: TracoSPen[]
  updatedAt: number
}

export type TipoJournal = 'auto' | 'decisao' | 'nota' | 'flashback' | 'rewind'

export interface JournalRecord {
  id?: number
  campanhaId: string
  createdAt: number
  tipo: TipoJournal
  cartaoId?: string
  titulo: string
  detalhe: string
}

export interface MiniRecord {
  id?: number
  criatura: string
  nomeNormalizado: string
  quantidade: number
  tamanhoBase?: TamanhoBase
}

export class DmYourselfDB extends Dexie {
  campaigns!: EntityTable<CampaignRecord, 'id'>
  chapters!: import('dexie').Table<ChapterRecord, [string, string]>
  assets!: EntityTable<AssetRecord, 'key'>
  progress!: EntityTable<ProgressRecord, 'campanhaId'>
  fog!: EntityTable<FogRecord, 'key'>
  doodles!: EntityTable<DoodleRecord, 'key'>
  journal!: EntityTable<JournalRecord, 'id'>
  minis!: EntityTable<MiniRecord, 'id'>

  constructor(name = 'dm-yourself-db') {
    super(name)
    this.version(1).stores({
      campaigns: 'id, nome, updatedAt',
      chapters: '[campanhaId+capituloId], campanhaId',
      assets: 'key, campanhaId',
      progress: 'campanhaId',
      fog: 'key, campanhaId',
      doodles: 'key, campanhaId',
      journal: '++id, campanhaId, createdAt, tipo',
      minis: '++id, nomeNormalizado',
    })
  }
}

export const db = new DmYourselfDB()

export function assetKey(campanhaId: string, capituloId: string, fileBase: string): string {
  return `${campanhaId}/${capituloId}/${fileBase}`
}

export function mapKey(campanhaId: string, capituloId: string, mapaId: string): string {
  return `${campanhaId}/${capituloId}/${mapaId}`
}

export function criarProgressoInicial(pacote: Pacote): ProgressRecord {
  const inicialId = pacote.cartao_inicial_id ?? pacote.cartoes[0].id
  const inicial = pacote.cartoes.find((c) => c.id === inicialId) ?? pacote.cartoes[0]
  const mapaIniId = inicial.mapa_id ?? pacote.mapas[0]?.mapa_id ?? null
  const mapaIni = mapaIniId ? pacote.mapas.find((m) => m.mapa_id === mapaIniId) : undefined
  const posIni = inicial.posicao_mapa ?? mapaIni?.ponto_inicial
  const pinosPorMapa: Record<string, { x: number; y: number }> =
    mapaIniId && posIni ? { [mapaIniId]: { x: posIni.x, y: posIni.y } } : {}

  return {
    campanhaId: pacote.campanha_id,
    salaAtualId: inicial.id,
    salaPorCapitulo: { [pacote.capitulo_id]: inicial.id },
    cartoesDestravados: [inicial.id],
    titulosRevelados: [],
    estadosSalas: { [inicial.id]: 'em_exploracao' },
    mascarasReveladas: {},
    testesOuvirRevelados: {},
    notasPorCartao: {},
    decisaoVinculanteAtual: null,
    decisoesPorCartao: {},
    declaracaoIntencao: '',
    horaInGame: '',
    salasReveladasNoMapa: [],
    ticks: 0,
    descansosCurtosHoje: 0,
    periodoDia: 'manha',
    tocha: { acesa: false, ticksRestantes: TICKS_TOCHA_PADRAO },
    alertaDesvantagemIniciativa: false,
    herosLuck: MAX_HEROS_LUCK,
    hindsight: MAX_HINDSIGHT,
    resistenciaAprimorada: { usos: 1, max: 1 },
    plotArmour: { disponivelNoNivel: true, usosVitalicios: 0 },
    comportamentos: {
      tempoIds: [],
      naoTempo: { ...COMPORTAMENTOS_NAO_TEMPO_VAZIO },
      pessoais: [],
    },
    acompanhantes: ['Acompanhante'],
    missoes: [],
    pinosPorMapa,
    marcadoresPorMapa: {},
    reguaPxPorMapa: {},
    mapaAtivoId: mapaIniId,
    combateAtivo: null,
    perseguicaoAtiva: null,
    minisChefesRevelados: [],
    montagensReveladas: [],
  }
}

export function criarConfigPadrao(): CampaignConfig {
  return {
    registroTempoAtivo: true,
    moralProbabilistica: false,
    modoSPenExclusivo: false,
    ttsRate: 1.0,
    ttsVoiceUri: '',
    keepAwake: false,
    mapaADireita: false,
    exigirBindingDecision: true,
    nevoaGuiaSuave: false,
  }
}

/** Solicita persistência do armazenamento ao navegador (falha silenciosamente se indisponível). */
export async function solicitarPersistenciaArmazenamento(): Promise<void> {
  try {
    await navigator.storage?.persist?.()
  } catch {
    // silenciado de propósito
  }
}
