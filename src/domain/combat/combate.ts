/**
 * Regras calibradas de Combate Solo, Moral, Início de Encontro, Sorteio de Alvo
 * e Perseguição Abstrata (DM Yourself pp. 8–10, 36–41, 62).
 */
import { d, sortear, type Rng } from '../dice'
import { DIFICULDADES, type Dificuldade } from '../../content/rules-dmy/dificuldade'

/** PV solo: 75% arredondado para cima no Fácil e Normal; 100% no Difícil. */
export function calcularPvSolo(pvOriginal: number, dificuldade: Dificuldade): number {
  const base = Math.max(1, Math.floor(pvOriginal))
  const mult = DIFICULDADES[dificuldade].multiplicadorPv
  return Math.max(1, Math.ceil(base * mult))
}

/** Limiar de moral padrão: 33% (um terço) dos PV iniciais da luta. */
export function limiarMoral33(pvInicialLuta: number): number {
  return Math.floor(Math.max(0, pvInicialLuta) / 3)
}

export interface EstadoMoral {
  pvBaixo: boolean
  precisaJogarMoeda: boolean
  limiar: number
  metade: number
}

/**
 * Avalia gatilho de fuga/rendição.
 * - Padrão: PV atual > 0 e ≤ ⌊PV inicial / 3⌋.
 * - Opcional probabilístico: abaixo de 50% dos PV iniciais, jogar cara ou coroa
 *   no início de cada turno (coroa = foge; cara = ignora até o próximo turno;
 *   acima ou igual a 50%, reseta).
 */
export function avaliarMoral(
  pvAtual: number,
  pvInicialLuta: number,
  modoProbabilistico: boolean,
  fugindoPorMoeda: boolean
): EstadoMoral {
  const limiar = limiarMoral33(pvInicialLuta)
  const metade = pvInicialLuta / 2
  if (pvAtual <= 0) {
    return { pvBaixo: false, precisaJogarMoeda: false, limiar, metade }
  }
  if (!modoProbabilistico) {
    return {
      pvBaixo: pvAtual <= limiar,
      precisaJogarMoeda: false,
      limiar,
      metade,
    }
  }
  if (pvAtual >= metade) {
    return { pvBaixo: false, precisaJogarMoeda: false, limiar, metade }
  }
  return {
    pvBaixo: fugindoPorMoeda,
    precisaJogarMoeda: !fugindoPorMoeda,
    limiar,
    metade,
  }
}

export interface EntradaInicioEncontro {
  ambiente: 'interior' | 'exterior'
  d10A?: number
  d10B?: number
  d12Cobertura?: number
  d12Alerta?: number
  rng?: Rng
}

export interface ResultadoInicioEncontro {
  ambiente: 'interior' | 'exterior'
  distanciaTexto: string
  distanciaMetros: number | null
  d10s: [number, number] | null
  d12Cobertura: number
  cobertura: string
  d12Alerta: number
  alerta: string
}

export function avaliarCoberturaD12(r: number): string {
  if (r <= 9) return 'Nenhuma cobertura'
  if (r <= 11) return 'Meia cobertura (+2 CA / +2 resistência Des)'
  return 'Três quartos de cobertura (+5 CA / +5 resistência Des)'
}

export function avaliarAlertaD12(r: number): string {
  if (r === 1) return 'Inimigos surpresos'
  if (r === 2) return 'Inimigos com Desvantagem na Iniciativa'
  if (r <= 10) return 'Normal (sem surpresa)'
  if (r === 11) return 'Grupo com Desvantagem na Iniciativa'
  return 'Grupo surpreso'
}

export function gerarInicioEncontro(entrada: EntradaInicioEncontro): ResultadoInicioEncontro {
  const { ambiente, rng } = entrada
  let d10s: [number, number] | null = null
  let distanciaMetros: number | null = null
  let distanciaTexto = 'Centro da sala / área'

  if (ambiente === 'exterior') {
    const a = entrada.d10A !== undefined ? Math.max(1, Math.min(10, Math.floor(entrada.d10A))) : d(10, rng)
    const b = entrada.d10B !== undefined ? Math.max(1, Math.min(10, Math.floor(entrada.d10B))) : d(10, rng)
    d10s = [a, b]
    distanciaMetros = (a + b) * 3
    distanciaTexto = `${distanciaMetros} m (${a} + ${b} × 3 m)`
  }

  const d12Cob =
    entrada.d12Cobertura !== undefined
      ? Math.max(1, Math.min(12, Math.floor(entrada.d12Cobertura)))
      : d(12, rng)
  const d12Ale =
    entrada.d12Alerta !== undefined
      ? Math.max(1, Math.min(12, Math.floor(entrada.d12Alerta)))
      : d(12, rng)

  return {
    ambiente,
    distanciaTexto,
    distanciaMetros,
    d10s,
    d12Cobertura: d12Cob,
    cobertura: avaliarCoberturaD12(d12Cob),
    d12Alerta: d12Ale,
    alerta: avaliarAlertaD12(d12Ale),
  }
}

export function sortearAlvo(candidatos: readonly string[], rng?: Rng): string | null {
  const limpos = candidatos.map((c) => c.trim()).filter(Boolean)
  if (limpos.length === 0) return null
  return sortear(limpos, rng)
}

export interface TentativaPerseguicao {
  pericia: string
  sucesso: boolean
  nota?: string
}

export interface EstadoPerseguicao {
  papel: 'perseguindo' | 'fugindo'
  sucessos: number
  falhas: number
  tentativas: TentativaPerseguicao[]
  status: 'em_andamento' | 'vitoria' | 'derrota'
}

export function criarPerseguicao(papel: 'perseguindo' | 'fugindo' = 'perseguindo'): EstadoPerseguicao {
  return { papel, sucessos: 0, falhas: 0, tentativas: [], status: 'em_andamento' }
}

function norm(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function avancarPerseguicaoAbstrata(
  estado: EstadoPerseguicao,
  tentativa: TentativaPerseguicao
): { ok: true; estado: EstadoPerseguicao } | { ok: false; erro: string } {
  if (estado.status !== 'em_andamento') {
    return { ok: false, erro: 'A perseguição já foi encerrada. Reinicie para começar outra.' }
  }
  const nome = tentativa.pericia.trim()
  if (!nome) return { ok: false, erro: 'Informe a perícia ou ação utilizada.' }
  if (estado.tentativas.some((t) => norm(t.pericia) === norm(nome))) {
    return { ok: false, erro: `A perícia "${nome}" já foi usada nesta perseguição.` }
  }
  const sucessos = estado.sucessos + (tentativa.sucesso ? 1 : 0)
  const falhas = estado.falhas + (tentativa.sucesso ? 0 : 1)
  const status = sucessos >= 3 ? 'vitoria' : falhas >= 3 ? 'derrota' : 'em_andamento'
  return {
    ok: true,
    estado: {
      ...estado,
      sucessos,
      falhas,
      status,
      tentativas: [...estado.tentativas, { ...tentativa, pericia: nome }],
    },
  }
}

export const OPOSICOES_PERSEGUICAO: readonly string[] = [
  'Mesma perícia contra mesma perícia (ex.: Atletismo × Atletismo)',
  'Percepção ↔ Furtividade',
  'Enganação ↔ Intuição',
  'Ataque à distância: se acertar, conta como 1 sucesso (sem causar dano).',
] as const
