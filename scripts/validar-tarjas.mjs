#!/usr/bin/env node
/**
 * Validador CLI silencioso para pacotes v2.0 (.zip contendo livro.pdf + tarjas.json, ou tarjas.json isolado).
 * Reporta apenas contagens e erros técnicos, sem vazar conteúdo sensível.
 */
import fs from 'node:fs'
import { strFromU8, unzipSync } from 'fflate'

const target = process.argv[2]
if (!target) {
  console.error('Uso: node scripts/validar-tarjas.mjs <arquivo.zip|tarjas.json>')
  process.exit(1)
}

const bytes = new Uint8Array(fs.readFileSync(target))
const isZip = target.toLowerCase().endsWith('.zip') || (bytes[0] === 0x50 && bytes[1] === 0x4b)

let raw
let temPdf = false
if (isZip) {
  const files = unzipSync(bytes)
  const keys = Object.keys(files).filter((k) => !k.endsWith('/') && !k.includes('__MACOSX'))
  temPdf = keys.some((k) => k.toLowerCase().endsWith('.pdf'))
  const jsonKey = keys.find((k) => k.toLowerCase().endsWith('tarjas.json')) ?? keys.find((k) => k.toLowerCase().endsWith('.json'))
  if (!jsonKey) {
    console.log(JSON.stringify({ ok: false, erros: ['tarjas.json ausente no .zip'] }, null, 2))
    process.exit(1)
  }
  raw = JSON.parse(strFromU8(files[jsonKey]))
} else {
  raw = JSON.parse(strFromU8(bytes))
}

const erros = []
if (isZip && !temPdf) erros.push('Nenhum .pdf encontrado no .zip')
if (raw?.schema_version !== '2.0') erros.push('schema_version deve ser "2.0"')
if (!raw?.livro_id || typeof raw.livro_id !== 'string') erros.push('livro_id ausente ou inválido')
if (!raw?.titulo || typeof raw.titulo !== 'string') erros.push('titulo ausente ou inválido')
if (!Number.isInteger(raw?.total_paginas) || raw.total_paginas < 1) erros.push('total_paginas inválido')
if (!Array.isArray(raw?.tarjas)) erros.push('tarjas deve ser um array')

const ids = new Set()
const porPagina = new Map()
for (const [i, t] of (raw?.tarjas ?? []).entries()) {
  if (!t.id || ids.has(t.id)) erros.push(`tarjas[${i}].id ausente ou duplicado`)
  ids.add(t.id)
  if (!Number.isInteger(t.pagina) || t.pagina < 1 || t.pagina > raw.total_paginas) {
    erros.push(`tarjas[${i}].pagina fora do intervalo`)
  }
  if (!(t.x >= 0 && t.x <= 1 && t.y >= 0 && t.y <= 1 && t.w > 0 && t.h > 0 && t.x + t.w <= 1.005 && t.y + t.h <= 1.005)) {
    erros.push(`tarjas[${i}] coordenadas fora de [0..1]`)
  }
  if (!t.label || typeof t.label !== 'string') erros.push(`tarjas[${i}].label ausente`)
  porPagina.set(t.pagina, (porPagina.get(t.pagina) ?? 0) + 1)
}

console.log(
  JSON.stringify(
    {
      ok: erros.length === 0,
      resumo: {
        schema_version: raw?.schema_version,
        total_paginas: raw?.total_paginas,
        total_tarjas: raw?.tarjas?.length ?? 0,
        paginas_com_tarjas: porPagina.size,
        sumario_itens: raw?.sumario?.length ?? 0,
        tem_pdf_no_zip: isZip ? temPdf : null,
      },
      erros,
    },
    null,
    2
  )
)

process.exit(erros.length === 0 ? 0 : 1)
