/**
 * Exportação e Importação de Backup Completo (.zip) contendo:
 * campanhas, capítulos, progresso, máscaras reveladas, névoa (PNG), rabiscos S Pen,
 * mapas (imagens), contadores, diário e acervo global de miniaturas.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import {
  db as defaultDb,
  type CampaignRecord,
  type ChapterRecord,
  type DmYourselfDB,
  type DoodleRecord,
  type JournalRecord,
  type MiniRecord,
  type ProgressRecord,
} from '../db'

interface AssetMeta {
  key: string
  campanhaId: string
  mimeType: string
  zipPath: string
}

interface FogMeta {
  key: string
  campanhaId: string
  width: number
  height: number
  updatedAt: number
  zipPath: string
}

interface BackupData {
  campaigns: CampaignRecord[]
  chapters: ChapterRecord[]
  progress: ProgressRecord[]
  doodles: DoodleRecord[]
  journal: JournalRecord[]
  minis: MiniRecord[]
  assets: AssetMeta[]
  fog: FogMeta[]
}

interface BackupManifest {
  formato: 'dmy-backup'
  versao: 1
  criadoEm: string
  resumo: {
    campanhas: number
    capitulos: number
    diario: number
    miniaturas: number
    mapas: number
    nevoas: number
  }
}

async function blobToUint8(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer())
  }
  return new Uint8Array(await new Response(blob).arrayBuffer())
}

function safeName(key: string): string {
  return key.replace(/[^a-zA-Z0-9._-]/g, '_')
}

export async function exportarBackupCompleto(database: DmYourselfDB = defaultDb): Promise<Uint8Array> {
  const [campaigns, chapters, progress, doodles, journal, minis, assets, fog] = await Promise.all([
    database.campaigns.toArray(),
    database.chapters.toArray(),
    database.progress.toArray(),
    database.doodles.toArray(),
    database.journal.toArray(),
    database.minis.toArray(),
    database.assets.toArray(),
    database.fog.toArray(),
  ])

  const files: Record<string, Uint8Array> = {}
  const assetsMeta: AssetMeta[] = []
  for (let i = 0; i < assets.length; i++) {
    const a = assets[i]
    const zipPath = `assets/${i}_${safeName(a.key)}`
    files[zipPath] = await blobToUint8(a.blob)
    assetsMeta.push({ key: a.key, campanhaId: a.campanhaId, mimeType: a.mimeType, zipPath })
  }

  const fogMeta: FogMeta[] = []
  for (let i = 0; i < fog.length; i++) {
    const f = fog[i]
    const zipPath = `fog/${i}_${safeName(f.key)}.png`
    files[zipPath] = await blobToUint8(f.blob)
    fogMeta.push({
      key: f.key,
      campanhaId: f.campanhaId,
      width: f.width,
      height: f.height,
      updatedAt: f.updatedAt,
      zipPath,
    })
  }

  const data: BackupData = {
    campaigns,
    chapters,
    progress,
    doodles,
    journal,
    minis,
    assets: assetsMeta,
    fog: fogMeta,
  }

  const manifest: BackupManifest = {
    formato: 'dmy-backup',
    versao: 1,
    criadoEm: new Date().toISOString(),
    resumo: {
      campanhas: campaigns.length,
      capitulos: chapters.length,
      diario: journal.length,
      miniaturas: minis.length,
      mapas: assets.length,
      nevoas: fog.length,
    },
  }

  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2))
  files['data.json'] = strToU8(JSON.stringify(data))

  return zipSync(files, { level: 6 })
}

export async function exportarBackupBlob(database: DmYourselfDB = defaultDb): Promise<Blob> {
  const bytes = await exportarBackupCompleto(database)
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy], { type: 'application/zip' })
}

export interface ResultadoRestauracaoBackup {
  ok: boolean
  erro?: string
  resumo?: BackupManifest['resumo']
}

export async function importarBackupCompleto(
  buffer: ArrayBuffer | Uint8Array,
  modo: 'substituir' | 'mesclar',
  database: DmYourselfDB = defaultDb
): Promise<ResultadoRestauracaoBackup> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  let files: Record<string, Uint8Array>
  let manifest: BackupManifest
  let data: BackupData

  try {
    files = unzipSync(bytes)
    if (!files['manifest.json'] || !files['data.json']) {
      return { ok: false, erro: 'Arquivo de backup incompleto (manifest.json ou data.json ausente).' }
    }
    manifest = JSON.parse(strFromU8(files['manifest.json'])) as BackupManifest
    if (manifest.formato !== 'dmy-backup' || manifest.versao !== 1) {
      return { ok: false, erro: 'Formato ou versão de backup não reconhecido.' }
    }
    data = JSON.parse(strFromU8(files['data.json'])) as BackupData
  } catch {
    return { ok: false, erro: 'Não foi possível ler o arquivo ZIP de backup.' }
  }

  const assetsRecords = data.assets
    .filter((m) => files[m.zipPath])
    .map((m) => {
      const raw = files[m.zipPath]
      const copy = new Uint8Array(raw.byteLength)
      copy.set(raw)
      return {
        key: m.key,
        campanhaId: m.campanhaId,
        mimeType: m.mimeType,
        blob: new Blob([copy], { type: m.mimeType }),
      }
    })

  const fogRecords = data.fog
    .filter((m) => files[m.zipPath])
    .map((m) => {
      const raw = files[m.zipPath]
      const copy = new Uint8Array(raw.byteLength)
      copy.set(raw)
      return {
        key: m.key,
        campanhaId: m.campanhaId,
        width: m.width,
        height: m.height,
        updatedAt: m.updatedAt,
        blob: new Blob([copy], { type: 'image/png' }),
      }
    })

  await database.transaction('rw', database.tables, async () => {
      if (modo === 'substituir') {
        await Promise.all([
          database.campaigns.clear(),
          database.chapters.clear(),
          database.assets.clear(),
          database.progress.clear(),
          database.fog.clear(),
          database.doodles.clear(),
          database.journal.clear(),
          database.minis.clear(),
        ])
        if (data.journal.length) await database.journal.bulkPut(data.journal)
        if (data.minis.length) await database.minis.bulkPut(data.minis)
      } else {
        // Mesclar: atualiza registros por chave natural; diário/miniaturas sem sobrescrever IDs existentes
        const existentesMinis = new Map(
          (await database.minis.toArray()).map((m) => [m.nomeNormalizado, m])
        )
        for (const m of data.minis) {
          const ex = existentesMinis.get(m.nomeNormalizado)
          if (ex && ex.id !== undefined) {
            await database.minis.update(ex.id, { quantidade: m.quantidade, tamanhoBase: m.tamanhoBase })
          } else {
            const { id: _ignored, ...semId } = m
            void _ignored
            await database.minis.add(semId)
          }
        }
        const idsCampanhaImportadas = new Set(data.campaigns.map((c) => c.id))
        for (const cid of idsCampanhaImportadas) {
          await database.journal.where('campanhaId').equals(cid).delete()
        }
        const journalSemId = data.journal.map(({ id: _ignored, ...rest }) => {
          void _ignored
          return rest
        })
        if (journalSemId.length) await database.journal.bulkAdd(journalSemId)
      }

      if (data.campaigns.length) await database.campaigns.bulkPut(data.campaigns)
      if (data.chapters.length) await database.chapters.bulkPut(data.chapters)
      if (data.progress.length) await database.progress.bulkPut(data.progress)
      if (data.doodles.length) await database.doodles.bulkPut(data.doodles)
      if (assetsRecords.length) await database.assets.bulkPut(assetsRecords)
      if (fogRecords.length) await database.fog.bulkPut(fogRecords)
    }
  )

  return { ok: true, resumo: manifest.resumo }
}
