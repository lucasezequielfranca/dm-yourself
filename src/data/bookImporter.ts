/**
 * Importador e exportador de livros PDF com tarjas anti-spoiler (.zip ou .pdf + tarjas.json).
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { db as defaultDb, type BookRecord, type DmYourselfPdfDB } from './db'
import {
  ProgressoExportSchema,
  tarjasAtivasDoLivro,
  validarPacoteTarjas,
  type ErroValidacaoTarja,
  type ProgressoExport,
} from '../domain/tarjasSchema'
import { lerMetadadosECapaPdf } from '../services/pdfClient'

export interface ResultadoImportacaoLivro {
  ok: boolean
  livroId?: string
  titulo?: string
  totalPaginas?: number
  totalTarjas?: number
  erros: ErroValidacaoTarja[]
}

function baseName(path: string): string {
  const parts = path.replace(/\\/g, '/').split('/')
  return parts[parts.length - 1] || path
}

function slugify(txt: string): string {
  return (
    txt
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || `livro_${Date.now()}`
  )
}

function stripExt(name: string): string {
  return name.replace(/\.(zip|pdf|json)$/i, '')
}

function toArrayBufferBlob(bytes: Uint8Array, mime: string): Blob {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy], { type: mime })
}

export async function importarArquivoLivro(
  buffer: ArrayBuffer | Uint8Array,
  nomeArquivo: string,
  database: DmYourselfPdfDB = defaultDb,
  opcoes?: { skipPdfParse?: boolean }
): Promise<ResultadoImportacaoLivro> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const isZip =
    nomeArquivo.toLowerCase().endsWith('.zip') ||
    (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b)
  const isPdf =
    !isZip &&
    (nomeArquivo.toLowerCase().endsWith('.pdf') ||
      (bytes.length >= 4 &&
        bytes[0] === 0x25 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x44 &&
        bytes[3] === 0x46))

  let pdfBytes: Uint8Array | null = null
  let rawTarjas: unknown = null

  try {
    if (isZip) {
      const files = unzipSync(bytes)
      const entries = Object.keys(files).filter((k) => !k.endsWith('/') && !k.includes('__MACOSX'))
      const pdfEntry = entries.find((k) => k.toLowerCase().endsWith('.pdf'))
      if (!pdfEntry) {
        return {
          ok: false,
          erros: [
            {
              caminho: '(zip)',
              mensagem: 'Nenhum arquivo .pdf encontrado dentro do .zip.',
            },
          ],
        }
      }
      pdfBytes = files[pdfEntry]

      const jsonEntries = entries.filter((k) => k.toLowerCase().endsWith('.json'))
      const tarjasEntry =
        jsonEntries.find((k) => baseName(k).toLowerCase() === 'tarjas.json') ??
        (jsonEntries.length === 1 ? jsonEntries[0] : undefined)
      if (tarjasEntry) {
        rawTarjas = JSON.parse(strFromU8(files[tarjasEntry]))
      }
    } else if (isPdf) {
      pdfBytes = bytes
    } else {
      return {
        ok: false,
        erros: [
          {
            caminho: '(arquivo)',
            mensagem: 'Formato não suportado. Envie um arquivo .zip (PDF + tarjas.json) ou .pdf.',
          },
        ],
      }
    }
  } catch {
    return {
      ok: false,
      erros: [
        {
          caminho: '(arquivo)',
          mensagem: 'Não foi possível ler o arquivo como .zip, .pdf ou JSON válido.',
        },
      ],
    }
  }

  let livroId = slugify(stripExt(nomeArquivo))
  let titulo = stripExt(nomeArquivo).replace(/[_-]+/g, ' ').trim() || 'Livro sem título'
  let subtitulo: string | undefined
  let tarjas: BookRecord['tarjas'] = []
  let sumario: BookRecord['sumario'] = []
  let totalPaginasJson = 0

  if (rawTarjas !== null) {
    const val = validarPacoteTarjas(rawTarjas)
    if (!val.ok || !val.pacote) {
      return { ok: false, erros: val.erros }
    }
    livroId = val.pacote.livro_id
    titulo = val.pacote.titulo
    subtitulo = val.pacote.subtitulo ?? undefined
    tarjas = val.pacote.tarjas
    sumario = val.pacote.sumario
    totalPaginasJson = val.pacote.total_paginas
  }

  let totalPaginas = totalPaginasJson || 1
  let capaBlob: Blob | undefined
  if (!opcoes?.skipPdfParse && typeof document !== 'undefined') {
    try {
      const meta = await lerMetadadosECapaPdf(pdfBytes)
      if (meta.totalPaginas > 0) totalPaginas = meta.totalPaginas
      capaBlob = meta.capaBlob
    } catch {
      if (!totalPaginasJson) {
        return {
          ok: false,
          erros: [
            {
              caminho: '(pdf)',
              mensagem: 'Não foi possível abrir o PDF. Verifique se o arquivo não está corrompido.',
            },
          ],
        }
      }
    }
  }

  const now = Date.now()
  const pdfBlob = toArrayBufferBlob(pdfBytes, 'application/pdf')

  await database.transaction('rw', database.books, database.progress, async () => {
    const existingBook = await database.books.get(livroId)
    await database.books.put({
      id: livroId,
      titulo,
      subtitulo,
      totalPaginas,
      pdfBlob,
      capaBlob: capaBlob ?? existingBook?.capaBlob,
      tarjas,
      sumario,
      updatedAt: now,
    })

    const existingProg = await database.progress.get(livroId)
    if (!existingProg) {
      await database.progress.put({
        livroId,
        paginaAtual: 1,
        tarjasLimpas: [],
        tarjasCustom: [],
        tarjasRemovidasIds: [],
        updatedAt: now,
      })
    } else {
      const idsValidos = new Set([
        ...tarjas.map((t) => t.id),
        ...existingProg.tarjasCustom.map((t) => t.id),
      ])
      await database.progress.put({
        ...existingProg,
        paginaAtual: Math.min(Math.max(1, existingProg.paginaAtual), totalPaginas),
        tarjasLimpas: existingProg.tarjasLimpas.filter((id) => idsValidos.has(id)),
        updatedAt: now,
      })
    }
  })

  return {
    ok: true,
    livroId,
    titulo,
    totalPaginas,
    totalTarjas: tarjas.length,
    erros: [],
  }
}

export async function anexarTarjasJson(
  livroId: string,
  jsonText: string,
  database: DmYourselfPdfDB = defaultDb
): Promise<ResultadoImportacaoLivro> {
  const book = await database.books.get(livroId)
  if (!book) {
    return {
      ok: false,
      erros: [{ caminho: '(livro)', mensagem: 'Livro não encontrado na biblioteca.' }],
    }
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(jsonText)
  } catch {
    return {
      ok: false,
      erros: [{ caminho: '(json)', mensagem: 'O arquivo não é um JSON válido.' }],
    }
  }

  const val = validarPacoteTarjas(parsed)
  if (!val.ok || !val.pacote) {
    return { ok: false, erros: val.erros }
  }

  const now = Date.now()
  await database.transaction('rw', database.books, database.progress, async () => {
    await database.books.update(livroId, {
      titulo: val.pacote!.titulo,
      subtitulo: val.pacote!.subtitulo ?? undefined,
      tarjas: val.pacote!.tarjas,
      sumario: val.pacote!.sumario,
      updatedAt: now,
    })

    const prog = await database.progress.get(livroId)
    if (prog) {
      const idsValidos = new Set([
        ...val.pacote!.tarjas.map((t) => t.id),
        ...prog.tarjasCustom.map((t) => t.id),
      ])
      await database.progress.update(livroId, {
        tarjasLimpas: prog.tarjasLimpas.filter((id) => idsValidos.has(id)),
        updatedAt: now,
      })
    }
  })

  return {
    ok: true,
    livroId,
    titulo: val.pacote.titulo,
    totalPaginas: book.totalPaginas,
    totalTarjas: val.pacote.tarjas.length,
    erros: [],
  }
}

export async function carregarLivroDemo(
  database: DmYourselfPdfDB = defaultDb
): Promise<ResultadoImportacaoLivro> {
  const res = await fetch('./demo/cripta_moleiro_livro.zip')
  if (!res.ok) {
    return {
      ok: false,
      erros: [
        {
          caminho: '(demo)',
          mensagem: 'Livro demonstrativo não pôde ser carregado.',
        },
      ],
    }
  }
  const buf = await res.arrayBuffer()
  return importarArquivoLivro(buf, 'cripta_moleiro_livro.zip', database)
}

export async function exportarProgressoJson(
  livroId: string,
  database: DmYourselfPdfDB = defaultDb
): Promise<Blob> {
  const prog = await database.progress.get(livroId)
  if (!prog) throw new Error('Progresso não encontrado.')
  const payload: ProgressoExport = {
    schema_version: '2.0',
    tipo: 'progresso_tarjas',
    livro_id: livroId,
    pagina_atual: prog.paginaAtual,
    tarjas_limpas: prog.tarjasLimpas,
    tarjas_custom: prog.tarjasCustom,
    tarjas_removidas_ids: prog.tarjasRemovidasIds,
    exportado_em: new Date().toISOString(),
  }
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
}

export async function importarProgressoJson(
  livroId: string,
  jsonText: string,
  database: DmYourselfPdfDB = defaultDb
): Promise<{ ok: boolean; erro?: string }> {
  let raw: unknown
  try {
    raw = JSON.parse(jsonText)
  } catch {
    return { ok: false, erro: 'JSON de progresso inválido.' }
  }
  const parsed = ProgressoExportSchema.safeParse(raw)
  if (!parsed.success) {
    return { ok: false, erro: 'Estrutura de progresso inválida.' }
  }
  const book = await database.books.get(livroId)
  if (!book) return { ok: false, erro: 'Livro não encontrado.' }
  if (parsed.data.livro_id !== livroId) {
    return {
      ok: false,
      erro: `Este progresso pertence a outro livro (${parsed.data.livro_id}).`,
    }
  }
  await database.progress.put({
    livroId,
    paginaAtual: Math.min(Math.max(1, parsed.data.pagina_atual), book.totalPaginas),
    tarjasLimpas: parsed.data.tarjas_limpas,
    tarjasCustom: parsed.data.tarjas_custom,
    tarjasRemovidasIds: parsed.data.tarjas_removidas_ids,
    updatedAt: Date.now(),
  })
  return { ok: true }
}

export async function exportarPacoteEditadoZip(
  livroId: string,
  database: DmYourselfPdfDB = defaultDb
): Promise<Blob> {
  const [book, prog] = await Promise.all([
    database.books.get(livroId),
    database.progress.get(livroId),
  ])
  if (!book) throw new Error('Livro não encontrado.')
  const tarjasFinais = tarjasAtivasDoLivro(
    book.tarjas,
    prog?.tarjasCustom ?? [],
    prog?.tarjasRemovidasIds ?? []
  )
  const pdfBytes = new Uint8Array(await book.pdfBlob.arrayBuffer())
  const tarjasJson = {
    schema_version: '2.0' as const,
    livro_id: book.id,
    titulo: book.titulo,
    subtitulo: book.subtitulo ?? null,
    total_paginas: book.totalPaginas,
    sumario: book.sumario,
    tarjas: tarjasFinais,
  }
  const zipped = zipSync({
    'livro.pdf': [pdfBytes, { level: 0 }],
    'tarjas.json': strToU8(JSON.stringify(tarjasJson, null, 2)),
  })
  return toArrayBufferBlob(zipped, 'application/zip')
}
