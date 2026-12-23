/**
 * Registro de Tempo em Ticks (5 min/tick; 12 ticks = 1 hora → Passagem de Tempo),
 * Descanso Curto/Longo em viagem e duração de tocha (DM Yourself, pp. 33–34).
 */
import { d, ladosDe, type Rng } from '../dice'
import type { FaixaEncontro } from '../schema/pacote'
import { parseFaixa } from '../validation/validarPacote'

export const TICKS_POR_HORA = 12
export const MINUTOS_POR_TICK = 5
export const TICKS_CIDADE_LOCAL = 6 // 30 minutos
export const TICKS_TOCHA_PADRAO = 12 // 1 hora

export type PeriodoDia = 'manha' | 'tarde' | 'noite'
export const PERIODOS_DIA: readonly { id: PeriodoDia; rotulo: string }[] = [
  { id: 'manha', rotulo: 'Manhã' },
  { id: 'tarde', rotulo: 'Tarde' },
  { id: 'noite', rotulo: 'Noite' },
] as const

export function proximoPeriodo(p: PeriodoDia): PeriodoDia {
  if (p === 'manha') return 'tarde'
  if (p === 'tarde') return 'noite'
  return 'manha'
}

export interface ResultadoAdicionarTicks {
  novoTotal: number
  checagensDisparadas: number
  horasCompletas: number
  ticksNaHora: number
}

export function adicionarTicks(ticksAtuais: number, delta: number): ResultadoAdicionarTicks {
  const atual = Math.max(0, Math.floor(ticksAtuais))
  const dlt = Math.max(0, Math.floor(delta))
  const novoTotal = atual + dlt
  const horasAntes = Math.floor(atual / TICKS_POR_HORA)
  const horasDepois = Math.floor(novoTotal / TICKS_POR_HORA)
  return {
    novoTotal,
    checagensDisparadas: Math.max(0, horasDepois - horasAntes),
    horasCompletas: horasDepois,
    ticksNaHora: novoTotal % TICKS_POR_HORA,
  }
}

export type ResultadoPassagemTempoTipo =
  | 'nada'
  | 'desvantagem_surpresa_iniciativa'
  | 'monstro_errante'

export interface ResultadoPassagemTempo {
  d20: number
  tipo: ResultadoPassagemTempoTipo
  titulo: string
  descricao: string
}

export function avaliarPassagemDeTempo(d20: number): ResultadoPassagemTempo {
  const r = Math.max(1, Math.min(20, Math.floor(d20)))
  if (r <= 15) {
    return {
      d20: r,
      tipo: 'nada',
      titulo: 'Nada acontece',
      descricao: 'O tempo passa em relativo silêncio. Você pode seguir explorando normalmente.',
    }
  }
  if (r <= 18) {
    return {
      d20: r,
      tipo: 'desvantagem_surpresa_iniciativa',
      titulo: 'Alerta elevado na masmorra',
      descricao: 'Desvantagem no próximo teste de Surpresa ou Iniciativa.',
    }
  }
  return {
    d20: r,
    tipo: 'monstro_errante',
    titulo: 'Monstro Errante!',
    descricao: 'Você foi surpreendido por patrulha ou criatura vagante. Sorteie na tabela de encontros ou use 1d3 inimigos menores já vistos.',
  }
}

export interface ResultadoTabelaEncontro {
  rolagem: number
  dadoUsado: string
  descricao: string
  daTabela: boolean
}

export function deduzirDadoTabela(tabela: readonly FaixaEncontro[], dadoNotacao?: string): { notacao: string; lados: number } {
  if (dadoNotacao) {
    const lados = ladosDe(dadoNotacao)
    if (lados && lados >= 2) return { notacao: dadoNotacao, lados }
  }
  let max = 0
  for (const item of tabela) {
    const [, b] = parseFaixa(item.faixa)
    if (b > max) max = b
  }
  const lados = max >= 2 ? max : 6
  return { notacao: `1d${lados}`, lados }
}

export function sortearTabelaEncontros(
  tabela: readonly FaixaEncontro[],
  dadoNotacao?: string,
  valorFisico?: number,
  rng?: Rng
): ResultadoTabelaEncontro {
  if (tabela.length === 0) {
    const qtd = valorFisico !== undefined ? Math.max(1, Math.min(3, Math.floor(valorFisico))) : d(3, rng)
    return {
      rolagem: qtd,
      dadoUsado: '1d3',
      descricao: `Sem tabela neste capítulo: sugestão oficial de ${qtd} inimigo(s) menor(es) já visto(s) na área.`,
      daTabela: false,
    }
  }
  const { notacao, lados } = deduzirDadoTabela(tabela, dadoNotacao)
  const rolagem = valorFisico !== undefined ? Math.floor(valorFisico) : d(lados, rng)
  const encontrado = tabela.find((f) => {
    const [a, b] = parseFaixa(f.faixa)
    return rolagem >= a && rolagem <= b
  })
  if (!encontrado) {
    return {
      rolagem,
      dadoUsado: notacao,
      descricao: `Resultado ${rolagem} fora das faixas cadastradas. Sugestão: 1d3 inimigos menores já vistos.`,
      daTabela: false,
    }
  }
  return { rolagem, dadoUsado: notacao, descricao: encontrado.descricao, daTabela: true }
}

export type AlertaDescansoCurto = 'ok' | 'recomendado_excedido' | 'maximo_excedido'

export function resolverDescansoCurto(inseguro: boolean, descansosHojeAntes: number) {
  const novosDescansos = descansosHojeAntes + 1
  const alertaLimite: AlertaDescansoCurto =
    novosDescansos > 2 ? 'maximo_excedido' : novosDescansos === 2 ? 'recomendado_excedido' : 'ok'
  return {
    deltaTicks: TICKS_POR_HORA,
    disparaChecagem: inseguro,
    novosDescansosHoje: novosDescansos,
    alertaLimite,
  }
}

export type TerrenoViagem = 'seguro' | 'normal' | 'perigoso'
export const CD_SOBREVIVENCIA_VIAGEM: Record<TerrenoViagem, number> = {
  seguro: 10,
  normal: 15,
  perigoso: 20,
}

export function resolverDescansoLongoViagem(
  terreno: TerrenoViagem,
  totalSobrevivencia: number,
  d20EncontroFisico?: number,
  rng?: Rng
) {
  const cd = CD_SOBREVIVENCIA_VIAGEM[terreno]
  const passouSobrevivencia = totalSobrevivencia >= cd
  if (passouSobrevivencia) {
    return {
      cd,
      passouSobrevivencia: true,
      d20Encontro: null as number | null,
      houveEncontro: false,
    }
  }
  const roll = d20EncontroFisico !== undefined ? Math.floor(d20EncontroFisico) : d(20, rng)
  return {
    cd,
    passouSobrevivencia: false,
    d20Encontro: roll,
    houveEncontro: roll >= 18,
  }
}

export function avancarTocha(ticksRestantes: number, acesa: boolean, deltaTicks: number) {
  if (!acesa || deltaTicks <= 0) return { ticksRestantes, apagouAgora: false, acesa }
  const novo = Math.max(0, ticksRestantes - deltaTicks)
  const apagouAgora = ticksRestantes > 0 && novo === 0
  return {
    ticksRestantes: novo,
    apagouAgora,
    acesa: novo > 0,
  }
}

const FASES_LUA = [
  'Lua Nova',
  'Crescente côncava',
  'Quarto Crescente',
  'Crescente gibosa',
  'Lua Cheia',
  'Minguante gibosa',
  'Quarto Minguante',
  'Minguante côncava',
] as const

/** Sorteia hora in-game (1d12 + AM/PM) e fase da lua (1d8) (DM Yourself, p. 24). */
export function sortearHoraELua(rng?: Rng): {
  hora: string
  periodoSugerido: PeriodoDia
  faseLua: string
} {
  const h = d(12, rng)
  const pm = d(2, rng) === 2
  const faseLua = FASES_LUA[d(8, rng) - 1]
  const periodoSugerido: PeriodoDia = !pm
    ? h >= 6 && h < 12
      ? 'manha'
      : 'noite'
    : h === 12 || h < 6
      ? 'tarde'
      : 'noite'
  return {
    hora: `${h}:00 ${pm ? 'PM' : 'AM'}`,
    periodoSugerido,
    faseLua,
  }
}

/** Rolagem de prazo contra o relógio: role 1dN; dispara no 1 (DM Yourself, p. 34). */
export function rolarPrazoContraRelogio(
  faces: number,
  rng?: Rng
): { dado: number; disparou: boolean } {
  const f = Math.max(2, Math.floor(faces))
  const r = d(f, rng)
  return { dado: r, disparou: r === 1 }
}
