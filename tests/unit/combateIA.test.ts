import { describe, expect, it } from 'vitest'
import {
  avaliarMoral,
  avancarPerseguicaoAbstrata,
  calcularPvSolo,
  criarPerseguicao,
  gerarInicioEncontro,
  limiarMoral33,
} from '../../src/domain/combat/combate'
import { avaliarPeneiraIA, type ContextoIA } from '../../src/domain/combat/peneiraIA'
import { TABELAS_IA } from '../../src/content/rules-dmy/iaTatica'

const ctxBase: ContextoIA = {
  pvBaixo: false,
  rodada: 2,
  emCorpoACorpo: false,
  alcanceCorpoACorpoMais: false,
  alcanceDistanciaMais: false,
  temCorpoACorpo: true,
  temDistancia: true,
  soproPronto: false,
  requisitos: {},
}

describe('Combate solo e IA tática', () => {
  it('calcula 75% arredondado para cima no Fácil/Normal e 100% no Difícil', () => {
    expect(calcularPvSolo(7, 'normal')).toBe(6) // Goblin
    expect(calcularPvSolo(27, 'normal')).toBe(21) // Bugbear (exemplo oficial p. 36)
    expect(calcularPvSolo(68, 'facil')).toBe(51) // Manticore (exemplo oficial p. 40)
    expect(calcularPvSolo(27, 'dificil')).toBe(27)
  })

  it('avalia moral em 33% e modo probabilístico abaixo de 50%', () => {
    expect(limiarMoral33(21)).toBe(7)
    expect(limiarMoral33(51)).toBe(17)
    expect(avaliarMoral(7, 21, false, false).pvBaixo).toBe(true)
    expect(avaliarMoral(8, 21, false, false).pvBaixo).toBe(false)

    expect(avaliarMoral(10, 21, true, false)).toMatchObject({ pvBaixo: false, precisaJogarMoeda: true })
    expect(avaliarMoral(10, 21, true, true)).toMatchObject({ pvBaixo: true, precisaJogarMoeda: false })
    expect(avaliarMoral(11, 21, true, true)).toMatchObject({ pvBaixo: false, precisaJogarMoeda: false })
  })

  it('gera início de encontro fielmente (interior/exterior 2d10×3m, cobertura e alerta d12)', () => {
    expect(gerarInicioEncontro({ ambiente: 'interior', d12Cobertura: 9, d12Alerta: 1 })).toMatchObject({
      distanciaTexto: 'Centro da sala / área',
      cobertura: 'Nenhuma cobertura',
      alerta: 'Inimigos surpresos',
    })
    expect(
      gerarInicioEncontro({ ambiente: 'exterior', d10A: 4, d10B: 6, d12Cobertura: 11, d12Alerta: 12 })
    ).toMatchObject({
      distanciaMetros: 30,
      d12Cobertura: 11,
      alerta: 'Grupo surpreso',
    })
    expect(gerarInicioEncontro({ ambiente: 'interior', d12Cobertura: 12, d12Alerta: 11 }).cobertura).toContain('Três quartos')
  })

  it('avalia a Peneira de IA de cima para baixo (Goblin, Orc, Mago, Limo, Dragão)', () => {
    const gob = TABELAS_IA.find((t) => t.id === 'goblinoides')!
    // Goblin não usa corpo a corpo+ se ainda não estiver em alcance corpo a corpo
    const g1 = avaliarPeneiraIA(gob, 0, { ...ctxBase, alcanceCorpoACorpoMais: true, alcanceDistanciaMais: true })
    expect(g1.gatilho).toBe('distancia_mais')
    const g2 = avaliarPeneiraIA(gob, 0, {
      ...ctxBase,
      alcanceCorpoACorpoMais: true,
      requisitos: { ja_em_corpo_a_corpo: true },
    })
    expect(g2.gatilho).toBe('corpo_a_corpo_mais')

    // Orc pula distancia_mais (null) e cai em caso_contrario
    const orc = avaliarPeneiraIA(gob, 2, { ...ctxBase, alcanceDistanciaMais: true })
    expect(orc.gatilho).toBe('caso_contrario')

    // Mago: 1ª rodada vs 6ª rodada
    const magos = TABELAS_IA.find((t) => t.id === 'magos')!
    expect(avaliarPeneiraIA(magos, 0, { ...ctxBase, rodada: 1 }).gatilho).toBe('primeira_rodada')
    expect(avaliarPeneiraIA(magos, 0, { ...ctxBase, rodada: 6 }).gatilho).toBe('pv_baixo_ou_rodada6')

    // Limos e Plantas: distância+ antes de corpo a corpo+ (Planta coluna 1)
    const limos = TABELAS_IA.find((t) => t.id === 'limos')!
    expect(
      avaliarPeneiraIA(limos, 1, { ...ctxBase, alcanceCorpoACorpoMais: true, alcanceDistanciaMais: true }).gatilho
    ).toBe('distancia_mais')

    // Dragão com sopro pronto
    const dragoes = TABELAS_IA.find((t) => t.id === 'dragoes')!
    expect(avaliarPeneiraIA(dragoes, 0, { ...ctxBase, soproPronto: true, alcanceDistanciaMais: true }).gatilho).toBe(
      'sopro_e_distancia_mais'
    )
  })

  it('controla perseguição abstrata (3×3) e bloqueia perícias repetidas', () => {
    let p = criarPerseguicao('perseguindo')
    let r = avancarPerseguicaoAbstrata(p, { pericia: 'Atletismo', sucesso: true })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    p = r.estado
    const dup = avancarPerseguicaoAbstrata(p, { pericia: 'atletismo', sucesso: true })
    expect(dup.ok).toBe(false)

    r = avancarPerseguicaoAbstrata(p, { pericia: 'Percepção', sucesso: true })
    if (!r.ok) return
    r = avancarPerseguicaoAbstrata(r.estado, { pericia: 'Acrobacia', sucesso: true })
    expect(r.ok && r.estado.status).toBe('vitoria')
  })
})
