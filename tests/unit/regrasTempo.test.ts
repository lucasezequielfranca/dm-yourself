import { describe, expect, it } from 'vitest'
import {
  adicionarTicks,
  avaliarPassagemDeTempo,
  avancarTocha,
  resolverDescansoCurto,
  resolverDescansoLongoViagem,
  rolarPrazoContraRelogio,
  sortearHoraELua,
  sortearTabelaEncontros,
} from '../../src/domain/rules/tempo'

describe('regras de tempo e descanso', () => {
  it('soma ticks e dispara checagem a cada 12 ticks (1 hora)', () => {
    expect(adicionarTicks(0, 1)).toEqual({
      novoTotal: 1,
      checagensDisparadas: 0,
      horasCompletas: 0,
      ticksNaHora: 1,
    })
    expect(adicionarTicks(11, 1)).toEqual({
      novoTotal: 12,
      checagensDisparadas: 1,
      horasCompletas: 1,
      ticksNaHora: 0,
    })
    expect(adicionarTicks(10, 26)).toEqual({
      novoTotal: 36,
      checagensDisparadas: 3,
      horasCompletas: 3,
      ticksNaHora: 0,
    })
  })

  it('classifica fielmente as faixas 1–15, 16–18 e 19–20 da Passagem de Tempo', () => {
    for (const r of [1, 8, 15]) expect(avaliarPassagemDeTempo(r).tipo).toBe('nada')
    for (const r of [16, 17, 18]) expect(avaliarPassagemDeTempo(r).tipo).toBe('desvantagem_surpresa_iniciativa')
    for (const r of [19, 20]) expect(avaliarPassagemDeTempo(r).tipo).toBe('monstro_errante')
  })

  it('resolve descanso curto (12 ticks, alerta em 2 e >2 por dia)', () => {
    expect(resolverDescansoCurto(true, 0)).toEqual({
      deltaTicks: 12,
      disparaChecagem: true,
      novosDescansosHoje: 1,
      alertaLimite: 'ok',
    })
    expect(resolverDescansoCurto(false, 1).alertaLimite).toBe('recomendado_excedido')
    expect(resolverDescansoCurto(true, 2).alertaLimite).toBe('maximo_excedido')
  })

  it('resolve descanso longo em viagem (CD 10/15/20, encontro em 18+ se falhar)', () => {
    expect(resolverDescansoLongoViagem('seguro', 10).houveEncontro).toBe(false)
    expect(resolverDescansoLongoViagem('normal', 14, 17).houveEncontro).toBe(false)
    expect(resolverDescansoLongoViagem('normal', 14, 18).houveEncontro).toBe(true)
    expect(resolverDescansoLongoViagem('perigoso', 19, 20)).toMatchObject({
      cd: 20,
      passouSobrevivencia: false,
      d20Encontro: 20,
      houveEncontro: true,
    })
  })

  it('sorteia na tabela de encontros ou sugere 1d3 inimigos menores se vazia', () => {
    const tabela = [
      { faixa: '1-4', descricao: 'Patrulha' },
      { faixa: '5-6', descricao: 'Tremor' },
    ]
    expect(sortearTabelaEncontros(tabela, '1d6', 3)).toMatchObject({ rolagem: 3, descricao: 'Patrulha', daTabela: true })
    expect(sortearTabelaEncontros(tabela, undefined, 6)).toMatchObject({ dadoUsado: '1d6', descricao: 'Tremor', daTabela: true })
    expect(sortearTabelaEncontros([], undefined, 2)).toMatchObject({ dadoUsado: '1d3', rolagem: 2, daTabela: false })
  })

  it('reduz duração da tocha apenas quando acesa', () => {
    expect(avancarTocha(12, false, 3)).toEqual({ ticksRestantes: 12, apagouAgora: false, acesa: false })
    expect(avancarTocha(2, true, 3)).toEqual({ ticksRestantes: 0, apagouAgora: true, acesa: false })
  })

  it('sorteia hora in-game (1d12 + AM/PM) e fase da lua (1d8)', () => {
    const seq = [0.7, 0.1, 0.5] // h=9, AM, fase=5 (Lua Cheia)
    let i = 0
    const rng = () => seq[i++] ?? 0
    const res = sortearHoraELua(rng)
    expect(res).toEqual({ hora: '9:00 AM', periodoSugerido: 'manha', faseLua: 'Lua Cheia' })
  })

  it('rola prazo contra o relógio disparando exatamente no 1', () => {
    expect(rolarPrazoContraRelogio(12, () => 0)).toEqual({ dado: 1, disparou: true })
    expect(rolarPrazoContraRelogio(12, () => 0.5)).toEqual({ dado: 7, disparou: false })
  })
})
