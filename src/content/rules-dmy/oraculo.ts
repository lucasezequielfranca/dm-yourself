/**
 * Escala oficial do Oráculo Mínimo de CD (MinDCO) e da tabela social
 * Persuasão / Intimidação / Enganação (DM Yourself, pp. 42–43, 45–46, 64).
 */

export interface FaixaMinDCO {
  valor: 1 | 2 | 3 | 4 | 5 | 6
  rotulo: string
  resposta: string
  exemplo: string
  cd: number
  dificuldade: string
  riscoSocial: string
}

export const ESCALA_MINDCO: readonly FaixaMinDCO[] = [
  {
    valor: 1,
    rotulo: '1 (ou menos)',
    resposta: 'Não, e...',
    exemplo: 'Você não consegue o que queria, e as coisas ficam piores do que imaginava.',
    cd: 30,
    dificuldade: 'Quase impossível',
    riscoSocial: 'Chance altíssima de morte (ou pior)',
  },
  {
    valor: 2,
    rotulo: '2',
    resposta: 'Não',
    exemplo: 'Você não consegue o que queria.',
    cd: 25,
    dificuldade: 'Muito difícil',
    riscoSocial: 'Grande risco ou sacrifício',
  },
  {
    valor: 3,
    rotulo: '3',
    resposta: 'Não, mas...',
    exemplo: 'Você não consegue o que queria, mas há uma consolação.',
    cd: 20,
    dificuldade: 'Difícil',
    riscoSocial: 'Pequeno risco ou sacrifício',
  },
  {
    valor: 4,
    rotulo: '4',
    resposta: 'Sim, mas...',
    exemplo: 'Você consegue o que queria, mas há uma complicação ou custo a pagar.',
    cd: 15,
    dificuldade: 'Moderada',
    riscoSocial: 'Risco ou sacrifício trivial',
  },
  {
    valor: 5,
    rotulo: '5',
    resposta: 'Sim',
    exemplo: 'Você consegue o que queria.',
    cd: 10,
    dificuldade: 'Fácil',
    riscoSocial: 'Sem risco ou sacrifício',
  },
  {
    valor: 6,
    rotulo: '6 (ou mais)',
    resposta: 'Sim, e...',
    exemplo: 'Você consegue o que queria, e ainda melhor do que esperava.',
    cd: 5,
    dificuldade: 'Trivial',
    riscoSocial: 'Nenhum, e a tarefa beneficia o ouvinte',
  },
] as const

export const LEMBRETE_PISTA_OBRIGATORIA =
  'Se a falha impedir o avanço da aventura, converta o "Não" em "Não, mas...": ofereça outro caminho para obter a pista, cobrando um preço financeiro, emocional ou físico.'
