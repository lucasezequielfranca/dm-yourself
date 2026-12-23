import { describe, expect, it } from 'vitest'
import {
  calcularServicoMagiaNpc,
  calcularXpSoloPorPj,
  calcularXpSoloTotal,
  custoRecrutarSidekick,
  dividirTesouroSolo,
  rolarCompradorSuspeito,
  TABELA_LOJAS_MAGICAS,
} from '../../src/domain/rules/recompensas'

describe('recompensas (DM Yourself pp. 6, 43–44)', () => {
  it('calcula XP solo a partir do total do encontro (75% dividido por 2)', () => {
    expect(calcularXpSoloTotal(400)).toEqual({
      xpTotalPool: 300,
      xpPorPersonagem: 150,
    })
    expect(calcularXpSoloTotal(-10)).toEqual({
      xpTotalPool: 0,
      xpPorPersonagem: 0,
    })
  })

  it('calcula XP solo a partir do XP por PJ original (×1,5)', () => {
    expect(calcularXpSoloPorPj(200)).toBe(300)
    expect(calcularXpSoloPorPj(0)).toBe(0)
  })

  it('calcula serviço de magia de NPC nível 1–2 como sempre disponível', () => {
    const res = calcularServicoMagiaNpc(1, 2, 0, 0)
    expect(res.disponivelAutomaticamente).toBe(true)
    expect(res.cdEncontrar).toBeNull()
    expect(res.custoTotalPo).toBe(30) // (1 + 2) * 10 + 0
  })

  it('calcula serviço de magia de NPC nível 3+ com CD e custo de materiais', () => {
    const res = calcularServicoMagiaNpc(3, 2, 100, 250)
    expect(res.disponivelAutomaticamente).toBe(false)
    expect(res.cdEncontrar).toBe(16) // 10 + 2*3
    // 3^2 * 10 + 2*100 + Math.round(0.1*250) = 90 + 200 + 25 = 315
    expect(res.custoTotalPo).toBe(315)
  })

  it('expõe a tabela de lojas mágicas completa', () => {
    expect(TABELA_LOJAS_MAGICAS).toHaveLength(3)
  })

  it('divide tesouro 50/50 entre PJ e Acompanhante', () => {
    expect(dividirTesouroSolo(100)).toEqual({ pj: 50, sidekick: 50 })
    expect(dividirTesouroSolo(101)).toEqual({ pj: 50.5, sidekick: 50.5 })
  })

  it('calcula custo adiantado para recrutar Sidekick (nível × 10 po)', () => {
    expect(custoRecrutarSidekick(3)).toBe(30)
    expect(custoRecrutarSidekick(0)).toBe(10)
  })

  it('avalia risco de comprador suspeito (d100 + mod ≤ 25 = golpe)', () => {
    expect(rolarCompradorSuspeito(0, 25)).toEqual({ d100: 25, total: 25, roubado: true })
    expect(rolarCompradorSuspeito(10, 20)).toEqual({ d100: 20, total: 30, roubado: false })
  })
})
