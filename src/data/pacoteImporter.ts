/**
 * Importador de Pacotes de Capítulo (.zip ou .json).
 * Valida tecnicamente de forma silenciosa (nunca imprime textos ocultos).
 */
import { strFromU8, unzipSync } from 'fflate'
import {
  assetKey,
  criarConfigPadrao,
  criarProgressoInicial,
  db as defaultDb,
  type DmYourselfDB,
} from './db'
import {
  baseName,
  validarPacote,
  type ProblemaValidacao,
  type ResultadoValidacao,
} from '../domain/validation/validarPacote'

const MIME_POR_EXT: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  svg: 'image/svg+xml',
}

function extDe(nome: string): string {
  const parts = nome.toLowerCase().split('.')
  return parts.length > 1 ? parts[parts.length - 1] : ''
}

export interface ResultadoImportacao extends ResultadoValidacao {
  campanhaId?: string
  capituloId?: string
  imagensSalvas?: number
}

export async function importarPacoteBuffer(
  buffer: ArrayBuffer | Uint8Array,
  nomeArquivo: string,
  database: DmYourselfDB = defaultDb
): Promise<ResultadoImportacao> {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer)
  const isZip =
    nomeArquivo.toLowerCase().endsWith('.zip') ||
    (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b)

  let rawJson: unknown
  const imagens = new Map<string, { blob: Blob; mimeType: string }>()

  try {
    if (isZip) {
      const files = unzipSync(bytes)
      const entries = Object.keys(files).filter((k) => !k.endsWith('/') && !k.includes('__MACOSX'))
      const jsonCandidates = entries.filter((k) => k.toLowerCase().endsWith('.json'))
      const capEntry =
        jsonCandidates.find((k) => baseName(k).toLowerCase() === 'capitulo.json') ??
        (jsonCandidates.length === 1 ? jsonCandidates[0] : undefined)

      if (!capEntry) {
        return {
          ok: false,
          problemas: [
            {
              severidade: 'erro',
              caminho: '(zip)',
              codigo: 'zip.sem_json',
              mensagem: 'Nenhum arquivo capitulo.json (ou JSON único) encontrado no ZIP.',
            },
          ],
        }
      }
      rawJson = JSON.parse(strFromU8(files[capEntry]))

      for (const k of entries) {
        const ext = extDe(k)
        const mime = MIME_POR_EXT[ext]
        if (!mime) continue
        const raw = files[k]
        const copy = new Uint8Array(raw.byteLength)
        copy.set(raw)
        imagens.set(baseName(k), { blob: new Blob([copy], { type: mime }), mimeType: mime })
      }
    } else {
      rawJson = JSON.parse(strFromU8(bytes))
    }
  } catch {
    return {
      ok: false,
      problemas: [
        {
          severidade: 'erro',
          caminho: '(arquivo)',
          codigo: 'parse.invalido',
          mensagem: 'Não foi possível ler o arquivo como JSON ou ZIP válido.',
        } satisfies ProblemaValidacao,
      ],
    }
  }

  const validacao = validarPacote(rawJson, isZip ? new Set(imagens.keys()) : undefined)
  if (!validacao.ok || !validacao.pacote) {
    return validacao
  }
  const pacote = validacao.pacote
  const now = Date.now()

  await database.transaction(
    'rw',
    database.campaigns,
    database.chapters,
    database.assets,
    database.progress,
    database.journal,
    async () => {
      const existingCamp = await database.campaigns.get(pacote.campanha_id)
      if (existingCamp) {
        await database.campaigns.update(pacote.campanha_id, {
          nome: pacote.campanha_nome,
          capituloAtivoId: pacote.capitulo_id,
          updatedAt: now,
        })
      } else {
        await database.campaigns.put({
          id: pacote.campanha_id,
          nome: pacote.campanha_nome,
          dificuldade: 'normal',
          contadoresCustom: [],
          config: criarConfigPadrao(),
          capituloAtivoId: pacote.capitulo_id,
          updatedAt: now,
        })
      }

      await database.chapters.put({
        campanhaId: pacote.campanha_id,
        capituloId: pacote.capitulo_id,
        pacote,
        importedAt: now,
      })

      for (const [bName, img] of imagens.entries()) {
        await database.assets.put({
          key: assetKey(pacote.campanha_id, pacote.capitulo_id, bName),
          campanhaId: pacote.campanha_id,
          mimeType: img.mimeType,
          blob: img.blob,
        })
      }

      const existingProg = await database.progress.get(pacote.campanha_id)
      if (!existingProg) {
        const prog = criarProgressoInicial(pacote)
        await database.progress.put(prog)
        const cartaoIni = pacote.cartoes.find((c) => c.id === prog.salaAtualId)
        await database.journal.add({
          campanhaId: pacote.campanha_id,
          createdAt: now,
          tipo: 'auto',
          cartaoId: prog.salaAtualId,
          titulo: 'Campanha iniciada',
          detalhe: `Entrada em ${cartaoIni?.titulo_neutro ?? prog.salaAtualId} (${pacote.capitulo_nome}).`,
        })
      } else {
        const iniId = pacote.cartao_inicial_id ?? pacote.cartoes[0].id
        const capAnteriorId = existingCamp?.capituloAtivoId
        const salaPorCap = { ...(existingProg.salaPorCapitulo ?? {}) }
        if (capAnteriorId) {
          salaPorCap[capAnteriorId] = existingProg.salaAtualId
        }
        const salaDoCap = salaPorCap[pacote.capitulo_id]
        const salaAlvoId =
          salaDoCap && pacote.cartoes.some((c) => c.id === salaDoCap) ? salaDoCap : iniId
        salaPorCap[pacote.capitulo_id] = salaAlvoId

        const destravados = new Set(existingProg.cartoesDestravados)
        const eraNovoNoCap = !destravados.has(salaAlvoId)
        destravados.add(salaAlvoId)
        const estados = { ...existingProg.estadosSalas }
        if (!estados[salaAlvoId]) estados[salaAlvoId] = 'em_exploracao'
        const cartaoAlvo = pacote.cartoes.find((c) => c.id === salaAlvoId)

        await database.progress.put({
          ...existingProg,
          salaAtualId: salaAlvoId,
          salaPorCapitulo: salaPorCap,
          cartoesDestravados: Array.from(destravados),
          estadosSalas: estados,
          mapaAtivoId: cartaoAlvo?.mapa_id ?? pacote.mapas[0]?.mapa_id ?? existingProg.mapaAtivoId,
        })
        if (eraNovoNoCap) {
          await database.journal.add({
            campanhaId: pacote.campanha_id,
            createdAt: now,
            tipo: 'auto',
            cartaoId: salaAlvoId,
            titulo: `Capítulo importado: ${pacote.capitulo_nome}`,
            detalhe: `Entrada em ${cartaoAlvo?.titulo_neutro ?? salaAlvoId}.`,
          })
        }
      }
    }
  )

  return {
    ...validacao,
    campanhaId: pacote.campanha_id,
    capituloId: pacote.capitulo_id,
    imagensSalvas: imagens.size,
  }
}

export async function importarPacoteArquivo(file: File): Promise<ResultadoImportacao> {
  const buf = await file.arrayBuffer()
  return importarPacoteBuffer(buf, file.name)
}

export async function anexarImagemMapa(
  campanhaId: string,
  capituloId: string,
  imagemArquivo: string,
  file: File,
  database: DmYourselfDB = defaultDb
): Promise<void> {
  const key = assetKey(campanhaId, capituloId, baseName(imagemArquivo))
  await database.assets.put({
    key,
    campanhaId,
    mimeType: file.type || 'image/png',
    blob: file,
  })
}

export async function carregarPacoteTeste(database: DmYourselfDB = defaultDb): Promise<ResultadoImportacao> {
  const res = await fetch('./demo/cripta_moleiro.zip')
  if (!res.ok) {
    return {
      ok: false,
      problemas: [
        {
          severidade: 'erro',
          caminho: '(demo)',
          codigo: 'demo.indisponivel',
          mensagem: 'Pacote demonstrativo não pôde ser carregado.',
        },
      ],
    }
  }
  const buf = await res.arrayBuffer()
  return importarPacoteBuffer(buf, 'cripta_moleiro.zip', database)
}
