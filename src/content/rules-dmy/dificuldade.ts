/**
 * Dificuldades oficiais do DM Yourself (pp. 8–10) e lembretes de combate solo.
 */

export type Dificuldade = 'facil' | 'normal' | 'dificil'

export interface ConfigDificuldade {
  id: Dificuldade
  nome: string
  multiplicadorPv: number
  limitePlotArmourVitalicio: number | null // null = ilimitado (ainda 1/nível)
  grupoEquivalente: number
  resumo: string
  extras: readonly string[]
}

export const DIFICULDADES: Record<Dificuldade, ConfigDificuldade> = {
  facil: {
    id: 'facil',
    nome: 'Fácil',
    multiplicadorPv: 0.75,
    limitePlotArmourVitalicio: null,
    grupoEquivalente: 3,
    resumo: 'Regras do Normal + 5 bônus de sobrevivência.',
    extras: [
      'Iniciativa Aprimorada: PJ e Acompanhante têm Vantagem na Iniciativa.',
      'Resistência Aprimorada: pode converter falha em sucesso automático (⌊bônus prof./2⌋ vezes/dia).',
      'Cura Aprimorada: maximiza PV recuperados de Descanso Curto, Poções e magias/efeitos de cura.',
      'Plot Armour Aprimorado: ainda 1 uso por nível, mas sem limite vitalício.',
      'Poção Aprimorada: beber OU administrar uma poção custa apenas Ação Bônus.',
    ],
  },
  normal: {
    id: 'normal',
    nome: 'Normal',
    multiplicadorPv: 0.75,
    limitePlotArmourVitalicio: 5,
    grupoEquivalente: 3,
    resumo: 'Experiência padrão calibrada do DM Yourself.',
    extras: [
      'Inimigos com 75% dos PV (arredondado para cima).',
      'Inimigos causam dano médio fixo e não dobram dano em crítico.',
      'Plot Armour: 1 por nível, máximo 5 vitalícios.',
      'Beber poção = Ação Bônus (administrar em outro = Ação completa).',
    ],
  },
  dificil: {
    id: 'dificil',
    nome: 'Difícil',
    multiplicadorPv: 1.0,
    limitePlotArmourVitalicio: 1,
    grupoEquivalente: 4,
    resumo: 'Mais letal, mantendo dano médio e sem crítico ×2.',
    extras: [
      'Inimigos com 100% dos PV do bloco de estatísticas.',
      'Plot Armour: apenas 1 uso vitalício.',
      'Escalonamento de encontros trata o grupo como 4 PJs.',
      'Beber poção = Ação Bônus (administrar em outro = Ação completa).',
    ],
  },
} as const

export const REGRA_CLEAVE_MODIFICADO =
  'Cleave modificado: se um ataque corpo a corpo reduzir um inimigo a 0 PV, o dano excedente pode passar para outro inimigo em alcance corpo a corpo (se a jogada de ataque original também o acertaria). Se esse também cair a 0 PV, repita. Vale para ataques à distância se houver outro inimigo diretamente atrás do alvo.'

export const REGRA_POCAO_NORMAL =
  'Poção: beber uma poção custa apenas Ação Bônus (administrar em outra criatura continua sendo uma Ação completa; no Fácil, ambos são Ação Bônus).'
