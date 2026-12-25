import { describe, expect, it } from 'vitest'
import {
  contarProgressoLivro,
  tarjasAtivasDoLivro,
  tarjasDaPagina,
  validarPacoteTarjas,
} from '../../src/domain/tarjasSchema'

describe('tarjasSchema', () => {
  const valid = {
    schema_version: '2.0',
    livro_id: 'cripta_demo',
    titulo: 'A Cripta do Moleiro',
    subtitulo: null,
    total_paginas: 4,
    sumario: [{ titulo: 'Início', pagina: 1 }],
    tarjas: [
      { id: 't1', pagina: 1, x: 0.1, y: 0.2, w: 0.4, h: 0.1, label: 'Resumo oculto' },
      { id: 't2', pagina: 2, x: 0.5, y: 0.1, w: 0.4, h: 0.2, label: 'Detalhes ocultos' },
    ],
  }

  it('valida pacote v2.0 válido com subtitulo null', () => {
    const res = validarPacoteTarjas(valid)
    expect(res.ok).toBe(true)
    expect(res.erros).toHaveLength(0)
    expect(res.pacote?.tarjas).toHaveLength(2)
  })

  it('rejeita ID duplicado, página fora do intervalo e coordenadas além de 1', () => {
    const res = validarPacoteTarjas({
      ...valid,
      tarjas: [
        { id: 'dup', pagina: 1, x: 0.1, y: 0.1, w: 0.2, h: 0.2, label: 'A' },
        { id: 'dup', pagina: 9, x: 0.8, y: 0.8, w: 0.4, h: 0.4, label: 'B' },
      ],
    })
    expect(res.ok).toBe(false)
    expect(res.erros.some((e) => e.caminho.includes('id'))).toBe(true)
    expect(res.erros.some((e) => e.caminho.includes('pagina'))).toBe(true)
    expect(res.erros.some((e) => e.caminho.includes('w'))).toBe(true)
    expect(res.erros.some((e) => e.caminho.includes('h'))).toBe(true)
  })

  it('rejeita schema_version incorreto sem vazar conteúdo', () => {
    const res = validarPacoteTarjas({ ...valid, schema_version: '1.0' })
    expect(res.ok).toBe(false)
    expect(res.erros[0].caminho).toBe('schema_version')
  })

  it('filtra tarjas por página, combina custom, exclui removidas e calcula progresso', () => {
    const custom = [
      { id: 'm1', pagina: 2, x: 0.1, y: 0.5, w: 0.2, h: 0.1, label: 'Manual', origem: 'manual' as const },
    ]
    const ativas = tarjasAtivasDoLivro(valid.tarjas.map((t) => ({ ...t, origem: 'auto' as const })), custom, ['t1'])
    expect(ativas.map((t) => t.id)).toEqual(['t2', 'm1'])

    const pag2 = tarjasDaPagina(valid.tarjas.map((t) => ({ ...t, origem: 'auto' as const })), custom, ['t1'], 2)
    expect(pag2.map((t) => t.id)).toEqual(['t2', 'm1'])

    const stats = contarProgressoLivro(
      valid.tarjas.map((t) => ({ ...t, origem: 'auto' as const })),
      custom,
      ['t1'],
      ['t2']
    )
    expect(stats).toEqual({ total: 2, limpas: 1, restantes: 1, percentual: 50 })
  })
})
