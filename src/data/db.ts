/**
 * Banco local offline-first (IndexedDB via Dexie) para o Leitor de PDF com Tarjas v3.
 */
import Dexie, { type EntityTable } from 'dexie'
import type { SecaoSumario, Tarja } from '../domain/tarjasSchema'

export interface BookRecord {
  id: string
  titulo: string
  subtitulo?: string
  totalPaginas: number
  pdfBlob: Blob
  capaBlob?: Blob
  tarjas: Tarja[]
  sumario: SecaoSumario[]
  updatedAt: number
}

export interface BookProgressRecord {
  livroId: string
  paginaAtual: number
  tarjasLimpas: string[]
  tarjasCustom: Tarja[]
  tarjasRemovidasIds: string[]
  updatedAt: number
}

export interface ReaderPrefsRecord {
  key: 'global'
  toqueDuploParaLimpar: boolean
  manterTelaAcesa: boolean
  layoutSpread: boolean
}

export const PREFS_PADRAO: ReaderPrefsRecord = {
  key: 'global',
  toqueDuploParaLimpar: false,
  manterTelaAcesa: true,
  layoutSpread: false,
}

export class DmYourselfPdfDB extends Dexie {
  books!: EntityTable<BookRecord, 'id'>
  progress!: EntityTable<BookProgressRecord, 'livroId'>
  prefs!: EntityTable<ReaderPrefsRecord, 'key'>

  constructor(name = 'dm-yourself-pdf-v3') {
    super(name)
    this.version(1).stores({
      books: 'id, titulo, updatedAt',
      progress: 'livroId, updatedAt',
      prefs: 'key',
    })
  }
}

export const db = new DmYourselfPdfDB()
