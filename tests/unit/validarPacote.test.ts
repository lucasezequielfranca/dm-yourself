import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { validarPacote } from '../../src/domain/validation/validarPacote'

describe('validarPacote (validador silencioso)', () => {
  it('valida o pacote fictício A Cripta do Moleiro sem erros', () => {
    const raw = fs.readFileSync(path.resolve('test-package/capitulo.json'), 'utf8')
    const json = JSON.parse(raw)
    const res = validarPacote(json, new Set(['cripta_moleiro.png']))
    expect(res.ok).toBe(true)
    expect(res.problemas.filter((p) => p.severidade === 'erro')).toHaveLength(0)
    expect(res.resumo).toEqual({ cartoes: 5, mapas: 1, mascaras: 14, testes: 4 })
  })

  it('NUNCA vaza textos ocultos ou sentinelas secretas em mensagens de erro ou aviso', () => {
    const SENTINELAS = [
      'SEGREDO_UNICO_ALPHA_999',
      'SEGREDO_TITULO_BETA_888',
      'SEGREDO_STAT_GAMMA_777',
      'SEGREDO_TATICO_DELTA_666',
      'SEGREDO_ENCONTRO_EPSILON_555',
      'SEGREDO_TEXTO_ZETA_444',
      'SEGREDO_CRIATURA_ETA_333',
    ]
    const quebrado = {
      schema_version: '1.0',
      campanha_id: 'camp_quebrada',
      campanha_nome: 'Teste',
      capitulo_id: 'cap_1',
      capitulo_nome: 'Cap',
      tipo_regiao: 'masmorra',
      mapas: [{ mapa_id: 'm1', nome: 'M1', imagem_arquivo: 'nao_existe.png', fog_inicial_ativa: true }],
      tabela_encontros: [
        { faixa: '5-2', descricao: SENTINELAS[4] },
      ],
      miniaturas_capitulo: [
        { criatura: SENTINELAS[6], max_simultaneo: 1, tamanho_base: 'Grande', spoiler_oculto: true },
      ],
      cartoes: [
        {
          id: 'area_01',
          tipo: 'sala',
          titulo_neutro: 'Área 1',
          titulo_original_oculto: SENTINELAS[1],
          mapa_id: 'mapa_inexistente',
          texto_caixa_visivel: SENTINELAS[5],
          saidas_visiveis: [{ rotulo: 'Saída', destino_id: 'area_fantasma' }],
          saidas_ocultas: [{ rotulo: 'Oculta', destino_id: 'area_99', revelada_por_mascara_id: 'mask_nao_existe' }],
          blocos_mascarados: [
            { id: 'm_dup', tipo: 'segredo_neutro', rotulo: 'Detalhes', conteudo: SENTINELAS[0] },
            { id: 'm_dup', tipo: 'segredo_neutro', rotulo: 'Detalhes', conteudo: SENTINELAS[0] },
          ],
          testes_silenciosos: [
            { id: 't1', pericia: 'Percepção', cd: 15, revela_mascara_id: 'mask_fantasma' },
          ],
          combate: {
            tem_encontro: true,
            montagem_mesa: '',
            inimigos: [
              {
                nome: SENTINELAS[6],
                quantidade: 1,
                pv_original: 10,
                ca: 12,
                dano_medio: '4 (1d6+1)',
                arquetipo_ia: 'Básica',
                resumo_tatico: SENTINELAS[3],
                stat_block_completo: SENTINELAS[2],
              },
            ],
          },
        },
        {
          id: 'area_01', // ID duplicado
          tipo: 'sala',
          titulo_neutro: 'Área 2',
          texto_caixa_visivel: SENTINELAS[5],
        },
      ],
    }

    const res = validarPacote(quebrado, new Set())
    expect(res.ok).toBe(false)
    expect(res.problemas.length).toBeGreaterThanOrEqual(6)
    const dump = JSON.stringify(res.problemas)
    for (const s of SENTINELAS) {
      expect(dump).not.toContain(s)
    }
  })

  it('rejeita schema inválido sem imprimir valores recebidos', () => {
    const res = validarPacote({ cartoes: [{ id: 'x', conteudo: 'SEGREDO_INJECAO_123' }] })
    expect(res.ok).toBe(false)
    expect(JSON.stringify(res.problemas)).not.toContain('SEGREDO_INJECAO_123')
  })
})
