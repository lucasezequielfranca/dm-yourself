/**
 * Regras leves de Recompensas, XP Solo e Serviços em Assentamentos
 * (DM Yourself, pp. 43–44) — sem virar ficha automatizada.
 */

export function calcularXpSoloTotal(xpTotalEncontro: number): {
  xpTotalPool: number
  xpPorPersonagem: number
} {
  const base = Math.max(0, Math.floor(xpTotalEncontro))
  const pool = Math.floor(base * 0.75)
  return {
    xpTotalPool: pool,
    xpPorPersonagem: Math.floor(pool / 2),
  }
}

export function calcularXpSoloPorPj(xpPorPjOriginal: number): number {
  const base = Math.max(0, Math.floor(xpPorPjOriginal))
  return Math.floor(base * 1.5)
}

export interface ResultadoServicoMagia {
  disponivelAutomaticamente: boolean
  cdEncontrar: number | null
  formulaCusto: string
  custoTotalPo: number
}

/**
 * Serviços de conjuração em cidades/vilas (DM Yourself, p. 44):
 * - Nível 1–2: sempre disponível; custo = (nível + d3) × 10 po + materiais consumidos.
 * - Nível 3+: Arcanismo (Mago) ou Religião (Clérigo) CD 10 + (2 × nível);
 *   custo = (nível² × 10) + (materiais consumidos × 2) + (materiais não consumidos × 0,1).
 */
export function calcularServicoMagiaNpc(
  nivelMagia: number,
  d3Valor = 2,
  materiaisConsumidos = 0,
  materiaisNaoConsumidos = 0
): ResultadoServicoMagia {
  const niv = Math.max(1, Math.min(9, Math.floor(nivelMagia)))
  const d3 = Math.max(1, Math.min(3, Math.floor(d3Valor)))
  const cons = Math.max(0, materiaisConsumidos)
  const naoCons = Math.max(0, materiaisNaoConsumidos)

  if (niv <= 2) {
    const custo = (niv + d3) * 10 + cons
    return {
      disponivelAutomaticamente: true,
      cdEncontrar: null,
      formulaCusto: `(${niv} + d3[${d3}]) × 10 + ${cons} po`,
      custoTotalPo: custo,
    }
  }

  const cd = 10 + 2 * niv
  const custo = niv * niv * 10 + cons * 2 + Math.round(naoCons * 0.1)
  return {
    disponivelAutomaticamente: false,
    cdEncontrar: cd,
    formulaCusto: `${niv}² × 10 + (${cons} × 2) + (${naoCons} × 0,1)`,
    custoTotalPo: custo,
  }
}

export const TABELA_LOJAS_MAGICAS = [
  {
    assentamento: 'Vila / Cidade pequena',
    estoque: 'Apenas Poções de Cura (50 po) e Cura Maior (150 po).',
  },
  {
    assentamento: 'Cidade grande',
    estoque: 'Role em Tesouro (Hoard): Desafio 0–4 (DMG p. 137).',
  },
  {
    assentamento: 'Metrópole',
    estoque: 'Role em Tesouro (Hoard): Desafio 5–10 (DMG p. 137).',
  },
] as const

/** Divisão de ouro/gemas 50/50 entre PJ e Acompanhante (DM Yourself, p. 43). */
export function dividirTesouroSolo(ouroTotal: number): { pj: number; sidekick: number } {
  const total = Math.max(0, Math.round(ouroTotal * 100) / 100)
  const pj = Math.floor((total / 2) * 100) / 100
  const sidekick = Math.round((total - pj) * 100) / 100
  return { pj, sidekick }
}

/** Custo adiantado para recrutar um novo Acompanhante em assentamento (nível × 10 po, p. 6). */
export function custoRecrutarSidekick(nivelPj: number): number {
  return Math.max(1, Math.floor(nivelPj)) * 10
}

/** Risco ao vender item mágico para comprador suspeito (d100 + mod ≤ 25 = roubado, p. 43). */
export function rolarCompradorSuspeito(
  modificadorRaridade: number,
  d100Valor?: number
): { d100: number; total: number; roubado: boolean } {
  const r =
    d100Valor !== undefined
      ? Math.max(1, Math.min(100, Math.floor(d100Valor)))
      : Math.floor(Math.random() * 100) + 1
  const total = r + Math.floor(modificadorRaridade)
  return {
    d100: r,
    total,
    roubado: total <= 25,
  }
}
