/**
 * Cruzamento de demanda de miniaturas (máximo simultâneo por capítulo) × acervo global,
 * com proteção anti-spoiler: chefes ocultos não expõem o nome real no view-model.
 */
import type { MiniaturaCapitulo, TamanhoBase } from '../schema/pacote'

export interface ItemAcervoMiniatura {
  id?: number
  criatura: string
  nomeNormalizado: string
  quantidade: number
  tamanhoBase?: TamanhoBase
}

export type DemandaMiniaturaView =
  | {
      idChave: string
      oculta: true
      maxSimultaneo: number
      tamanhoBase: TamanhoBase
    }
  | {
      idChave: string
      oculta: false
      criatura: string
      maxSimultaneo: number
      tamanhoBase: TamanhoBase
      noAcervo: number
      faltando: number
      eraSpoiler: boolean
    }

export function normalizarNomeCriatura(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/\s+/g, ' ')
}

export function chaveMiniatura(capituloId: string, indice: number): string {
  return `${capituloId}:mini:${indice}`
}

export function calcularDemandaMiniaturas(
  capituloId: string,
  miniaturasCapitulo: readonly MiniaturaCapitulo[],
  acervo: readonly ItemAcervoMiniatura[],
  reveladasIds: ReadonlySet<string>
): DemandaMiniaturaView[] {
  const mapaAcervo = new Map<string, number>()
  for (const item of acervo) {
    const key = item.nomeNormalizado || normalizarNomeCriatura(item.criatura)
    mapaAcervo.set(key, (mapaAcervo.get(key) ?? 0) + item.quantidade)
  }

  return miniaturasCapitulo.map((m, idx) => {
    const idChave = chaveMiniatura(capituloId, idx)
    if (m.spoiler_oculto && !reveladasIds.has(idChave)) {
      // Nome real NUNCA vai para o objeto retornado enquanto oculta!
      return {
        idChave,
        oculta: true,
        maxSimultaneo: m.max_simultaneo,
        tamanhoBase: m.tamanho_base,
      }
    }
    const noAcervo = mapaAcervo.get(normalizarNomeCriatura(m.criatura)) ?? 0
    return {
      idChave,
      oculta: false,
      criatura: m.criatura,
      maxSimultaneo: m.max_simultaneo,
      tamanhoBase: m.tamanho_base,
      noAcervo,
      faltando: Math.max(0, m.max_simultaneo - noAcervo),
      eraSpoiler: m.spoiler_oculto,
    }
  })
}
