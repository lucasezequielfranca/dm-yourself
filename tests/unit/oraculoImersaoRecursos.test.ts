import { describe, expect, it } from 'vitest'
import { quantidadeDadosMinDCO, rolarMinDCO } from '../../src/domain/rules/oraculo'
import { rolarImersaoBasica, rolarImersaoEstendida } from '../../src/domain/rules/imersao'
import {
  aplicarDescansoLongoRecursos,
  limitePlotArmour,
  podeUsarPlotArmour,
  sortearConsequenciaGrave,
  sortearHistoriaFuga,
  subirNivelPlotArmour,
  usarPlotArmour,
} from '../../src/domain/rules/recursos'

const seqRng = (valores: number[]) => {
  let i = 0
  return () => valores[i++ % valores.length]
}

describe('Oráculo MinDCO', () => {
  it('cancela fatores menores entre si e usa dados extras de vantagem/desvantagem', () => {
    expect(quantidadeDadosMinDCO(2, 1)).toEqual({ saldoMenores: 1, qtdDados: 2, modo: 'vantagem' })
    expect(quantidadeDadosMinDCO(1, 3)).toEqual({ saldoMenores: -2, qtdDados: 3, modo: 'desvantagem' })
    expect(quantidadeDadosMinDCO(2, 2)).toEqual({ saldoMenores: 0, qtdDados: 1, modo: 'normal' })
  })

  it('aplica fatores maiores (+1/-1) e limita escala de CD 5 a 30', () => {
    const vant = rolarMinDCO({ menoresPos: 2, menoresNeg: 1, maioresPos: 1, maioresNeg: 0, dadosFisicos: [2, 5] })
    expect(vant.dadoEscolhido).toBe(5)
    expect(vant.resultadoFinal).toBe(6)
    expect(vant.faixa.cd).toBe(5)
    expect(vant.faixa.resposta).toBe('Sim, e...')

    const desv = rolarMinDCO({ menoresPos: 0, menoresNeg: 1, maioresPos: 0, maioresNeg: 2, dadosFisicos: [2, 6] })
    expect(desv.dadoEscolhido).toBe(2)
    expect(desv.resultadoFinal).toBe(0)
    expect(desv.faixa.cd).toBe(30)
    expect(desv.faixa.resposta).toBe('Não, e...')
  })
})

describe('Tabela de Imersão 1d6 e Estendida', () => {
  it('cobre todos os 6 sentidos básicos e todas as 6 tabelas estendidas', () => {
    expect(rolarImersaoBasica(1).nome).toBe('Olfato')
    expect(rolarImersaoBasica(6).nome).toContain('Sexto Sentido')
    const r = seqRng([0, 0.5, 0.99, 0.1, 0.2])
    expect(rolarImersaoEstendida(1, { incluirIntensidade: true }, r).titulo).toBe('Musgo')
    expect(rolarImersaoEstendida(2, { ambienteSom: 'assentamento', incluirIntensidade: true }, r).detalhe).toContain('Assentamento')
    expect(rolarImersaoEstendida(2, { ambienteSom: 'subterraneo' }, r).detalhe).toContain('Subterrâneo')
    expect(rolarImersaoEstendida(3, { modoVisao: 'ambiente' }, r).titulo).toContain('...')
    expect(rolarImersaoEstendida(3, { modoVisao: 'npc' }, r).detalhe).toContain('inimigo/NPC')
    expect(rolarImersaoEstendida(4, {}, r).detalhe).toContain('origem:')
    expect(rolarImersaoEstendida(5, {}, seqRng([0, 0, 0, 0])).detalhe).toContain('Fala')
    expect(rolarImersaoEstendida(5, {}, seqRng([0.9, 0.9, 0.9, 0, 0])).detalhe).toContain('gesto')
    expect(rolarImersaoEstendida(6, {}, r).titulo.length).toBeGreaterThan(0)
  })
})

describe('Recursos do Jogador e Plot Armour', () => {
  it('aplica limites de Plot Armour por dificuldade (ilimitado/5/1)', () => {
    expect(limitePlotArmour('facil')).toBeNull()
    expect(limitePlotArmour('normal')).toBe(5)
    expect(limitePlotArmour('dificil')).toBe(1)

    let st = { disponivelNoNivel: true, usosVitalicios: 0 }
    expect(podeUsarPlotArmour(st, 'dificil')).toBe(true)
    st = usarPlotArmour(st, 'dificil')
    expect(st).toEqual({ disponivelNoNivel: false, usosVitalicios: 1 })
    st = subirNivelPlotArmour(st, 'dificil')
    expect(st.disponivelNoNivel).toBe(false)

    const facil = subirNivelPlotArmour({ disponivelNoNivel: false, usosVitalicios: 9 }, 'facil')
    expect(facil.disponivelNoNivel).toBe(true)

    expect(aplicarDescansoLongoRecursos(1)).toEqual({ herosLuck: 3, hindsight: 3, resistenciaUsos: 1 })
    expect(sortearHistoriaFuga(1).rolagem).toBe(1)
    expect(sortearConsequenciaGrave(8).rolagem).toBe(8)
  })
})
