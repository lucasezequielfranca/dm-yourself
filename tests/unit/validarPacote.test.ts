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
    expect(res.resumo).toEqual({
      cartoes: 5,
      mapas: 1,
      mascaras: 14,
      testes: 4,
      saidasOcultas: 1,
      miniaturasComuns: 1,
      miniaturasOcultas: 1,
      avisosSpoiler: 0,
    })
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

  it('normaliza acentos, sinônimos de tamanho, travessões de faixa e tipo de região', () => {
    const pacote = {
      schema_version: '1.0',
      campanha_id: 'camp_norm',
      campanha_nome: 'Teste Norm',
      capitulo_id: 'cap_1',
      capitulo_nome: 'Cap 1',
      tipo_regiao: 'Cidade Segura',
      tabela_encontros: [{ faixa: '1–4', descricao: 'Nada' }],
      miniaturas_capitulo: [
        { criatura: 'A', max_simultaneo: 1, tamanho_base: 'Médio', spoiler_oculto: false },
        { criatura: 'B', max_simultaneo: 2, tamanho_base: 'Tiny', spoiler_oculto: false },
      ],
      cartoes: [
        {
          id: 'vila_01',
          tipo: 'vila',
          titulo_neutro: 'Praça da Vila',
          texto_caixa_visivel: 'Uma praça tranquila ao entardecer.',
        },
      ],
    }

    const res = validarPacote(pacote)
    expect(res.ok).toBe(true)
    expect(res.pacote?.tipo_regiao).toBe('cidade_segura')
    expect(res.pacote?.tabela_encontros[0].faixa).toBe('1-4')
    expect(res.pacote?.miniaturas_capitulo[0].tamanho_base).toBe('Medio')
    expect(res.pacote?.miniaturas_capitulo[1].tamanho_base).toBe('Pequeno')
  })

  it('emite link.quebrado quando combate.oculto_por_mascara_id aponta para máscara inexistente', () => {
    const pacote = {
      schema_version: '1.0',
      campanha_id: 'camp_comb',
      campanha_nome: 'Teste Comb',
      capitulo_id: 'cap_1',
      capitulo_nome: 'Cap 1',
      tipo_regiao: 'masmorra',
      cartoes: [
        {
          id: 'area_01',
          tipo: 'sala',
          titulo_neutro: 'Área 1',
          texto_caixa_visivel: 'Uma sala silenciosa.',
          combate: {
            tem_encontro: true,
            oculto_por_mascara_id: 'mask_inexistente',
            inimigos: [],
          },
        },
      ],
    }

    const res = validarPacote(pacote)
    expect(res.ok).toBe(false)
    expect(
      res.problemas.some(
        (p) =>
          p.severidade === 'erro' &&
          p.codigo === 'link.quebrado' &&
          p.caminho === 'cartoes[0].combate.oculto_por_mascara_id'
      )
    ).toBe(true)
  })

  it('auditoria cega emite aviso de spoiler sem vazar o termo suspeito detectado', () => {
    const pacote = {
      schema_version: '1.0',
      campanha_id: 'camp_audit',
      campanha_nome: 'Teste Audit',
      capitulo_id: 'cap_1',
      capitulo_nome: 'Cap 1',
      tipo_regiao: 'masmorra',
      cartoes: [
        {
          id: 'area_01',
          tipo: 'sala',
          titulo_neutro: 'Corredor com armadilha antiga',
          texto_caixa_visivel: 'Um piso rachado exige CD 15 para perceber algo.',
        },
      ],
    }

    const res = validarPacote(pacote)
    expect(res.ok).toBe(true)
    const avisos = res.problemas.filter((p) => p.codigo === 'spoiler.termo_suspeito')
    expect(avisos).toHaveLength(2)
    expect(res.resumo?.avisosSpoiler).toBe(2)

    const dump = JSON.stringify(res.problemas).toLowerCase()
    expect(dump).not.toContain('armadilha')
    expect(dump).not.toContain('cd 15')
  })

  it('aceita ponto_inicial e posicao_mapa válidos e rejeita coordenadas fora de [0,1]', () => {
    const invalido = {
      schema_version: '1.0',
      campanha_id: 'camp_pos',
      campanha_nome: 'Teste Pos',
      capitulo_id: 'cap_1',
      capitulo_nome: 'Cap 1',
      tipo_regiao: 'masmorra',
      mapas: [
        {
          mapa_id: 'm1',
          nome: 'M1',
          imagem_arquivo: 'm1.png',
          fog_inicial_ativa: true,
          ponto_inicial: { x: 1.5, y: 0.2, raio: 0.1 },
        },
      ],
      cartoes: [
        {
          id: 'area_01',
          tipo: 'sala',
          titulo_neutro: 'Área 1',
          mapa_id: 'm1',
          posicao_mapa: { x: 0.25, y: 0.75, raio: 0.12 },
          texto_caixa_visivel: 'Uma sala tranquila.',
        },
      ],
    }

    const resInv = validarPacote(invalido)
    expect(resInv.ok).toBe(false)
    expect(resInv.problemas.some((p) => p.caminho.includes('ponto_inicial.x'))).toBe(true)

    const valido = {
      ...invalido,
      mapas: [{ ...invalido.mapas[0], ponto_inicial: { x: 0.25, y: 0.75, raio: 0.12 } }],
    }
    const resVal = validarPacote(valido)
    expect(resVal.ok).toBe(true)
    expect(resVal.pacote?.mapas[0].ponto_inicial).toEqual({ x: 0.25, y: 0.75, raio: 0.12 })
    expect(resVal.pacote?.cartoes[0].posicao_mapa).toEqual({ x: 0.25, y: 0.75, raio: 0.12 })
  })
})
