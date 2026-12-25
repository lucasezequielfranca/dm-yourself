import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { strToU8, zipSync } from 'fflate'
import { DmYourselfPdfDB } from '../../src/data/db'
import {
  anexarTarjasJson,
  exportarPacoteEditadoZip,
  exportarProgressoJson,
  importarArquivoLivro,
  importarProgressoJson,
} from '../../src/data/bookImporter'

describe('bookImporter', () => {
  let testDb: DmYourselfPdfDB

  beforeEach(() => {
    testDb = new DmYourselfPdfDB(`test_pdf_v3_${Math.random().toString(36).slice(2)}`)
  })

  function criarZipFake(tarjasExtra?: unknown) {
    const pdfFake = strToU8('%PDF-1.4\n%fake\n%%EOF')
    const tarjas = tarjasExtra ?? {
      schema_version: '2.0',
      livro_id: 'livro_teste',
      titulo: 'Livro de Teste',
      total_paginas: 3,
      sumario: [{ titulo: 'Capítulo 1', pagina: 1 }],
      tarjas: [
        { id: 't1', pagina: 1, x: 0.1, y: 0.1, w: 0.5, h: 0.1, label: 'Segredo 1' },
        { id: 't2', pagina: 2, x: 0.2, y: 0.2, w: 0.4, h: 0.2, label: 'Segredo 2' },
      ],
    }
    return zipSync({
      'livro.pdf': pdfFake,
      'tarjas.json': strToU8(JSON.stringify(tarjas)),
    })
  }

  it('importa pacote .zip e preserva tarjasLimpas ao reimportar', async () => {
    const z1 = criarZipFake()
    const r1 = await importarArquivoLivro(z1, 'teste.zip', testDb, { skipPdfParse: true })
    expect(r1.ok).toBe(true)
    expect(r1.livroId).toBe('livro_teste')
    expect(r1.totalTarjas).toBe(2)

    await testDb.progress.update('livro_teste', { paginaAtual: 2, tarjasLimpas: ['t1'] })

    const r2 = await importarArquivoLivro(z1, 'teste.zip', testDb, { skipPdfParse: true })
    expect(r2.ok).toBe(true)
    const prog = await testDb.progress.get('livro_teste')
    expect(prog?.paginaAtual).toBe(2)
    expect(prog?.tarjasLimpas).toEqual(['t1'])
  })

  it('importa PDF avulso e anexa tarjas.json posteriormente', async () => {
    const pdfBytes = strToU8('%PDF-1.4\n%fake\n%%EOF')
    const r1 = await importarArquivoLivro(pdfBytes, 'meu_modulo.pdf', testDb, { skipPdfParse: true })
    expect(r1.ok).toBe(true)
    expect(r1.totalTarjas).toBe(0)

    const r2 = await anexarTarjasJson(
      r1.livroId!,
      JSON.stringify({
        schema_version: '2.0',
        livro_id: r1.livroId!,
        titulo: 'Meu Módulo Tarjado',
        total_paginas: 1,
        tarjas: [{ id: 'a1', pagina: 1, x: 0.1, y: 0.2, w: 0.3, h: 0.1, label: 'Oculto' }],
      }),
      testDb
    )
    expect(r2.ok).toBe(true)
    expect(r2.totalTarjas).toBe(1)
  })

  it('exporta e restaura progresso e exporta .zip editado com tarjas custom', async () => {
    const r1 = await importarArquivoLivro(criarZipFake(), 'teste.zip', testDb, { skipPdfParse: true })
    await testDb.progress.update(r1.livroId!, {
      paginaAtual: 3,
      tarjasLimpas: ['t2'],
      tarjasCustom: [{ id: 'c1', pagina: 1, x: 0.2, y: 0.3, w: 0.3, h: 0.1, label: 'Manual', origem: 'manual' }],
      tarjasRemovidasIds: ['t1'],
    })

    const expBlob = await exportarProgressoJson(r1.livroId!, testDb)
    const expTxt = await expBlob.text()
    await testDb.progress.update(r1.livroId!, { paginaAtual: 1, tarjasLimpas: [], tarjasCustom: [], tarjasRemovidasIds: [] })

    const imp = await importarProgressoJson(r1.livroId!, expTxt, testDb)
    expect(imp.ok).toBe(true)
    const pRestaurado = await testDb.progress.get(r1.livroId!)
    expect(pRestaurado?.paginaAtual).toBe(3)
    expect(pRestaurado?.tarjasLimpas).toEqual(['t2'])

    const zipBlob = await exportarPacoteEditadoZip(r1.livroId!, testDb)
    expect(zipBlob.size).toBeGreaterThan(50)
  })

  it('rejeita .zip sem PDF', async () => {
    const bad = zipSync({ 'tarjas.json': strToU8('{}') })
    const res = await importarArquivoLivro(bad, 'bad.zip', testDb, { skipPdfParse: true })
    expect(res.ok).toBe(false)
    expect(res.erros[0].caminho).toBe('(zip)')
  })
})
