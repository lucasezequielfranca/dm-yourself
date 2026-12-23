/**
 * Verificador Silencioso de Testes e Ouvir em Portas (Doc §3.4.C e livro pp. 28, 34–35).
 *
 * REGRA ANTI-SPOILER:
 * A mensagem de falha é IDÊNTICA à mensagem de sala sem segredos:
 * "Você não encontrou nada fora do comum".
 */
import type { Cartao } from '../schema/pacote'

export const MENSAGEM_NADA_ENCONTRADO = 'Você não encontrou nada fora do comum'

export const PERICIAS_VERIFICADOR = [
  'Genérico',
  'Percepção',
  'Investigação',
  'Persuasão',
  'Intuição',
  'Ouvir',
] as const

export function normalizarPericia(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

export interface ResultadoVerificadorSala {
  revelouIds: string[]
  mensagem: string
}

export function verificarSala(
  cartao: Cartao,
  mascarasReveladas: ReadonlySet<string>,
  pericia: string,
  total: number
): ResultadoVerificadorSala {
  const periciaNorm = normalizarPericia(pericia)
  const isGenerico = periciaNorm === 'generico' || periciaNorm === ''
  const revelouIds: string[] = []

  for (const t of cartao.testes_silenciosos) {
    if (mascarasReveladas.has(t.revela_mascara_id)) continue
    const tNorm = normalizarPericia(t.pericia)
    if (isGenerico) {
      // Genérico não testa Ouvir em portas automaticamente (Ouvir tem fluxo próprio)
      if (tNorm === 'ouvir') continue
    } else if (tNorm !== periciaNorm) {
      continue
    }
    if (total >= t.cd) {
      revelouIds.push(t.revela_mascara_id)
    }
  }

  if (revelouIds.length === 0) {
    return { revelouIds: [], mensagem: MENSAGEM_NADA_ENCONTRADO }
  }
  const unicos = Array.from(new Set(revelouIds))
  return {
    revelouIds: unicos,
    mensagem:
      unicos.length === 1
        ? '1 detalhe oculto foi destravado nesta sala.'
        : `${unicos.length} detalhes ocultos foram destravados nesta sala.`,
  }
}

export type FaixaOuvir = 'nada' | 'combate_ativo' | 'conversa_normal' | 'passos_ou_dormindo'

export interface ResultadoOuvir {
  total: number
  faixa: FaixaOuvir
  resumoRegra: string
  revelouIds: string[]
  pistasReveladas: { id: string; conteudo: string }[]
}

/**
 * Regra oficial de Ouvir em Portas (livro p. 28, Doc §3.4.C):
 * - < 10: nada
 * - CD 10 (10–14): combate ativo
 * - CD 15 (15–19): conversa normal
 * - CD 20 (≥ 20): passos solitários ou criaturas dormindo
 *
 * Se um cartão alvo (sala atual ou saída visível) for informado, avalia também
 * testes silenciosos de `Ouvir` pendentes SEM destravar o cartão de destino.
 */
export function avaliarOuvirEmPortas(
  totalPercepcao: number,
  cartaoAlvo?: Cartao,
  mascarasReveladas?: ReadonlySet<string>
): ResultadoOuvir {
  const total = Math.floor(totalPercepcao)
  let faixa: FaixaOuvir
  let resumoRegra: string

  if (total < 10) {
    faixa = 'nada'
    resumoRegra = 'Nada audível (resultado abaixo de 10).'
  } else if (total < 15) {
    faixa = 'combate_ativo'
    resumoRegra = 'CD 10 atingida: se houver combate ativo atrás da porta, você ouviria.'
  } else if (total < 20) {
    faixa = 'conversa_normal'
    resumoRegra = 'CD 15 atingida: você ouviria combate ativo ou conversa normal.'
  } else {
    faixa = 'passos_ou_dormindo'
    resumoRegra = 'CD 20 atingida: você ouviria até passos solitários ou criaturas dormindo.'
  }

  const revelouIds: string[] = []
  const pistasReveladas: { id: string; conteudo: string }[] = []

  if (cartaoAlvo) {
    for (const t of cartaoAlvo.testes_silenciosos) {
      if (normalizarPericia(t.pericia) !== 'ouvir') continue
      if (mascarasReveladas?.has(t.revela_mascara_id)) continue
      if (total >= t.cd) {
        const mask = cartaoAlvo.blocos_mascarados.find((m) => m.id === t.revela_mascara_id)
        if (mask && !revelouIds.includes(mask.id)) {
          revelouIds.push(mask.id)
          pistasReveladas.push({ id: mask.id, conteudo: mask.conteudo })
        }
      }
    }
  }

  return { total, faixa, resumoRegra, revelouIds, pistasReveladas }
}
