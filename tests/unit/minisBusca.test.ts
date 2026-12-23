import { describe, expect, it } from 'vitest'
import type { Cartao, MiniaturaCapitulo } from '../../src/domain/schema/pacote'
import { calcularDemandaMiniaturas, chaveMiniatura, normalizarNomeCriatura } from '../../src/domain/minis/miniaturas'
import { buscarCartoesDestravados } from '../../src/domain/search/buscarDesbloqueados'

describe('miniaturas anti-spoiler', () => {
  const cap: MiniaturaCapitulo[] = [
    { criatura: 'Rato-Goblin Saqueador', max_simultaneo: 3, tamanho_base: 'Pequeno', spoiler_oculto: false },
    { criatura: 'Golem de Farinha e Pedra', max_simultaneo: 1, tamanho_base: 'Grande', spoiler_oculto: true },
  ]
  const acervo = [{ criatura: 'rato-goblin saqueador', nomeNormalizado: normalizarNomeCriatura('rato-goblin saqueador'), quantidade: 2 }]

  it('cruza faltantes e oculta nome de chefe no próprio objeto view-model', () => {
    const view = calcularDemandaMiniaturas('cap_01', cap, acervo, new Set())
    expect(view[0]).toMatchObject({ oculta: false, noAcervo: 2, faltando: 1 })
    expect(view[1]).toEqual({
      idChave: chaveMiniatura('cap_01', 1),
      oculta: true,
      maxSimultaneo: 1,
      tamanhoBase: 'Grande',
    })
    expect(JSON.stringify(view)).not.toContain('Golem')

    const revelada = calcularDemandaMiniaturas('cap_01', cap, acervo, new Set([chaveMiniatura('cap_01', 1)]))
    expect(revelada[1]).toMatchObject({ oculta: false, criatura: 'Golem de Farinha e Pedra', faltando: 1 })
  })
})

describe('busca anti-spoiler', () => {
  const cartoes: Cartao[] = [
    {
      id: 'a1',
      tipo: 'sala',
      titulo_neutro: 'Área 1',
      titulo_original_oculto: 'Vestíbulo Secreto',
      texto_caixa_visivel: 'Uma escada úmida.',
      saidas_visiveis: [],
      saidas_ocultas: [],
      blocos_mascarados: [
        { id: 'm1', tipo: 'segredo_neutro', rotulo: 'Detalhes', condicao: null, conteudo: 'Chave Dourada' },
      ],
      testes_silenciosos: [],
    },
    {
      id: 'a2',
      tipo: 'sala',
      titulo_neutro: 'Área 2',
      titulo_original_oculto: 'Câmara do Dragão',
      texto_caixa_visivel: 'Dragão dormindo.',
      saidas_visiveis: [],
      saidas_ocultas: [],
      blocos_mascarados: [],
      testes_silenciosos: [],
    },
  ]

  it('nunca encontra cartões travados, títulos fechados nem máscaras não reveladas', () => {
    expect(buscarCartoesDestravados(cartoes, new Set(['a1']), new Set(), {}, 'dragao')).toEqual([])
    expect(buscarCartoesDestravados(cartoes, new Set(['a1']), new Set(), {}, 'vestibulo')).toEqual([])
    expect(buscarCartoesDestravados(cartoes, new Set(['a1']), new Set(), {}, 'chave dourada')).toEqual([])

    expect(buscarCartoesDestravados(cartoes, new Set(['a1']), new Set(['a1']), {}, 'vestibulo')).toHaveLength(1)
    expect(
      buscarCartoesDestravados(cartoes, new Set(['a1']), new Set(), { a1: ['m1'] }, 'chave dourada')
    ).toHaveLength(1)
  })
})
