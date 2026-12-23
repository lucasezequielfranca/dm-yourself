/**
 * Validador silencioso CLI para pacotes de capítulo (.zip ou .json).
 * Uso: node scripts/validar-pacote.mjs caminho/para/pacote.zip
 *
 * REGRA ANTI-SPOILER: nunca imprime textos ocultos, títulos originais, nomes de monstros
 * nem trechos das palavras suspeitas encontradas na auditoria cega.
 */
import fs from 'node:fs'
import path from 'node:path'
import { unzipSync, strFromU8 } from 'fflate'

const PADROES_SPOILER = [
  /\b(cd|dc)\s*\d+/i,
  /\barmadilhas?\b/i,
  /\bportas?\s+secretas?\b/i,
  /\bemboscadas?\b/i,
  /\bsecret[oa]s?\b/i,
  /\bescondid[oa]s?\b/i,
  /\bse\s+o\s+jogador\b/i,
]

const TIPOS_REGIAO = new Set(['masmorra', 'cidade_segura', 'cidade_perigosa', 'viagem'])
const TIPOS_CARTAO = new Set(['sala', 'vila', 'evento_estrada', 'npc', 'encontro'])
const TIPOS_MASCARA = new Set(['elemento_visivel', 'segredo_neutro', 'condicional', 'npc_topico', 'stat_block'])
const TAMANHOS_OK = new Set(['Pequeno', 'Medio', 'Grande', 'Enorme'])

function baseName(p) {
  const parts = String(p).split(/[\\/]/)
  return parts[parts.length - 1]
}

function normStr(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

function normTam(val) {
  const n = normStr(val)
  if (['pequeno', 'small', 'miudo', 'minimo', 'minusculo', 'tiny'].includes(n)) return 'Pequeno'
  if (['medio', 'medium'].includes(n)) return 'Medio'
  if (['grande', 'large'].includes(n)) return 'Grande'
  if (['enorme', 'huge', 'imenso', 'colossal', 'gargantuan'].includes(n)) return 'Enorme'
  return val
}

function parseFaixa(f) {
  const clean = String(f).replace(/[–—]/g, '-').trim()
  if (!/^\d+(\s*-\s*\d+)?$/.test(clean)) return null
  const m = clean.split('-').map((x) => parseInt(x.trim(), 10))
  return [m[0], m.length > 1 ? m[1] : m[0]]
}

function validar(data, imagensZip) {
  const erros = []
  const avisos = []
  const err = (c, cod, msg) => erros.push({ caminho: c, codigo: cod, mensagem: msg })
  const av = (c, cod, msg) => avisos.push({ caminho: c, codigo: cod, mensagem: msg })

  if (!data || typeof data !== 'object') {
    err('(raiz)', 'schema.tipo', 'Raiz do JSON precisa ser um objeto.')
    return { ok: false, erros, avisos }
  }

  for (const k of ['schema_version', 'campanha_id', 'campanha_nome', 'capitulo_id', 'capitulo_nome']) {
    if (typeof data[k] !== 'string' || !data[k].trim()) err(k, 'campo.obrigatorio', 'Campo obrigatório ausente ou vazio.')
  }
  const regiaoNorm = typeof data.tipo_regiao === 'string' ? normStr(data.tipo_regiao).replace(/[\s-]+/g, '_') : ''
  if (!TIPOS_REGIAO.has(regiaoNorm)) err('tipo_regiao', 'valor.invalido', 'Tipo de região fora da lista permitida.')

  const validarPosicao = (pos, campo) => {
    if (pos == null) return
    if (typeof pos !== 'object') {
      err(campo, 'schema.tipo', 'Posição de mapa inválida.')
      return
    }
    if (typeof pos.x !== 'number' || pos.x < 0 || pos.x > 1 || typeof pos.y !== 'number' || pos.y < 0 || pos.y > 1) {
      err(campo, 'valor.invalido', 'Coordenadas x e y devem estar entre 0 e 1.')
    }
    if (pos.raio !== undefined && (typeof pos.raio !== 'number' || pos.raio < 0.03 || pos.raio > 0.5)) {
      err(`${campo}.raio`, 'valor.invalido', 'Raio da sala deve estar entre 0.03 e 0.5.')
    }
  }

  const mapas = Array.isArray(data.mapas) ? data.mapas : []
  const mapaIds = new Set()
  mapas.forEach((m, i) => {
    if (!m?.mapa_id) err(`mapas[${i}].mapa_id`, 'campo.obrigatorio', 'ID de mapa ausente.')
    else if (mapaIds.has(m.mapa_id)) err(`mapas[${i}].mapa_id`, 'id.duplicado', `ID de mapa duplicado: ${m.mapa_id}`)
    else mapaIds.add(m.mapa_id)
    validarPosicao(m?.ponto_inicial, `mapas[${i}].ponto_inicial`)
    if (imagensZip && m?.imagem_arquivo && !imagensZip.has(baseName(m.imagem_arquivo))) {
      av(`mapas[${i}].imagem_arquivo`, 'imagem.ausente', `Imagem do mapa ${m.mapa_id} ausente no ZIP.`)
    }
  })

  if (!Array.isArray(data.cartoes) || data.cartoes.length === 0) {
    err('cartoes', 'campo.obrigatorio', 'Lista de cartões ausente ou vazia.')
    return { ok: false, erros, avisos }
  }

  const cartaoIds = new Set()
  data.cartoes.forEach((c, i) => {
    if (!c?.id) err(`cartoes[${i}].id`, 'campo.obrigatorio', 'ID de cartão ausente.')
    else if (cartaoIds.has(c.id)) err(`cartoes[${i}].id`, 'id.duplicado', `ID de cartão duplicado: ${c.id}`)
    else cartaoIds.add(c.id)
  })

  if (data.cartao_inicial_id && !cartaoIds.has(data.cartao_inicial_id)) {
    err('cartao_inicial_id', 'link.quebrado', `Cartão inicial inexistente: ${data.cartao_inicial_id}`)
  }

  let mascaras = 0
  let testes = 0
  let saidasOcultas = 0
  let avisosSpoiler = 0

  const checarSpoiler = (campo, val, ref) => {
    if (typeof val !== 'string' || !val) return
    if (PADROES_SPOILER.some((re) => re.test(val))) {
      avisosSpoiler++
      av(campo, 'spoiler.termo_suspeito', `${ref}: possível termo sensível em campo visível.`)
    }
  }

  data.cartoes.forEach((c, i) => {
    const base = `cartoes[${i}]`
    if (!TIPOS_CARTAO.has(c?.tipo)) err(`${base}.tipo`, 'valor.invalido', `Cartão ${c?.id}: tipo inválido.`)
    if (!c?.titulo_neutro) err(`${base}.titulo_neutro`, 'campo.obrigatorio', `Cartão ${c?.id}: título neutro ausente.`)
    if (c?.mapa_id && !mapaIds.has(c.mapa_id)) {
      err(`${base}.mapa_id`, 'link.quebrado', `Cartão ${c.id}: mapa inexistente ${c.mapa_id}.`)
    }
    validarPosicao(c?.posicao_mapa, `${base}.posicao_mapa`)

    checarSpoiler(`${base}.titulo_neutro`, c?.titulo_neutro, `Cartão ${c?.id}`)
    checarSpoiler(`${base}.texto_caixa_visivel`, c?.texto_caixa_visivel, `Cartão ${c?.id}`)

    ;(Array.isArray(c?.saidas_visiveis) ? c.saidas_visiveis : []).forEach((s, j) => {
      if (!cartaoIds.has(s?.destino_id)) {
        err(`${base}.saidas_visiveis[${j}].destino_id`, 'link.quebrado', `Cartão ${c.id}: destino inexistente ${s?.destino_id}.`)
      }
      checarSpoiler(`${base}.saidas_visiveis[${j}].rotulo`, s?.rotulo, `Cartão ${c.id} (saída ${j})`)
    })

    const mIds = new Set()
    ;(Array.isArray(c?.blocos_mascarados) ? c.blocos_mascarados : []).forEach((m, j) => {
      mascaras++
      if (!TIPOS_MASCARA.has(m?.tipo)) err(`${base}.blocos_mascarados[${j}].tipo`, 'valor.invalido', `Cartão ${c.id}: tipo de máscara inválido.`)
      if (!m?.id) err(`${base}.blocos_mascarados[${j}].id`, 'campo.obrigatorio', `Cartão ${c.id}: ID de máscara ausente.`)
      else if (mIds.has(m.id)) err(`${base}.blocos_mascarados[${j}].id`, 'id.duplicado', `Cartão ${c.id}: máscara duplicada ${m.id}.`)
      else mIds.add(m.id)
      checarSpoiler(`${base}.blocos_mascarados[${j}].rotulo`, m?.rotulo, `Cartão ${c.id} (máscara ${m?.id})`)
    })

    ;(Array.isArray(c?.saidas_ocultas) ? c.saidas_ocultas : []).forEach((s, j) => {
      saidasOcultas++
      if (!cartaoIds.has(s?.destino_id)) {
        err(`${base}.saidas_ocultas[${j}].destino_id`, 'link.quebrado', `Cartão ${c.id}: saída oculta para ID inexistente ${s?.destino_id}.`)
      }
      if (!mIds.has(s?.revelada_por_mascara_id)) {
        err(`${base}.saidas_ocultas[${j}].revelada_por_mascara_id`, 'link.quebrado', `Cartão ${c.id}: saída oculta sem máscara válida ${s?.revelada_por_mascara_id}.`)
      }
    })

    const tIds = new Set()
    ;(Array.isArray(c?.testes_silenciosos) ? c.testes_silenciosos : []).forEach((t, j) => {
      testes++
      if (!t?.id) err(`${base}.testes_silenciosos[${j}].id`, 'campo.obrigatorio', `Cartão ${c.id}: ID de teste ausente.`)
      else if (tIds.has(t.id)) err(`${base}.testes_silenciosos[${j}].id`, 'id.duplicado', `Cartão ${c.id}: teste duplicado ${t.id}.`)
      else tIds.add(t.id)
      if (!mIds.has(t?.revela_mascara_id)) {
        err(`${base}.testes_silenciosos[${j}].revela_mascara_id`, 'link.quebrado', `Cartão ${c.id}: teste ${t?.id} revela máscara inexistente ${t?.revela_mascara_id}.`)
      }
      if (typeof t?.cd !== 'number' || t.cd < 1 || t.cd > 40) {
        err(`${base}.testes_silenciosos[${j}].cd`, 'valor.invalido', `Cartão ${c.id}: CD inválida no teste ${t?.id}.`)
      }
    })

    if (c?.combate?.oculto_por_mascara_id && !mIds.has(c.combate.oculto_por_mascara_id)) {
      err(`${base}.combate.oculto_por_mascara_id`, 'link.quebrado', `Cartão ${c.id}: combate oculto aponta para máscara inexistente ${c.combate.oculto_por_mascara_id}.`)
    }
    if (c?.combate?.tem_encontro && (!Array.isArray(c.combate.inimigos) || c.combate.inimigos.length === 0)) {
      av(`${base}.combate.inimigos`, 'combate.sem_inimigos', `Cartão ${c.id}: encontro marcado sem inimigos.`)
    }
  })

  ;(Array.isArray(data.tabela_encontros) ? data.tabela_encontros : []).forEach((f, i) => {
    const r = parseFaixa(f?.faixa)
    if (!r || r[0] > r[1]) err(`tabela_encontros[${i}].faixa`, 'faixa.invalida', 'Faixa inválida na tabela de encontros.')
  })

  const minis = Array.isArray(data.miniaturas_capitulo) ? data.miniaturas_capitulo : []
  let miniaturasOcultas = 0
  minis.forEach((m, i) => {
    if (!TAMANHOS_OK.has(normTam(m?.tamanho_base))) {
      err(`miniaturas_capitulo[${i}].tamanho_base`, 'valor.invalido', 'Tamanho de base fora da lista permitida.')
    }
    if (m?.spoiler_oculto) miniaturasOcultas++
  })

  return {
    ok: erros.length === 0,
    resumo: {
      cartoes: data.cartoes.length,
      mapas: mapas.length,
      mascaras,
      testes,
      saidasOcultas,
      miniaturasComuns: minis.length - miniaturasOcultas,
      miniaturasOcultas,
      avisosSpoiler,
    },
    erros,
    avisos,
  }
}

const alvo = process.argv[2]
if (!alvo) {
  console.error('Uso: node scripts/validar-pacote.mjs <arquivo.zip|arquivo.json>')
  process.exit(2)
}

const full = path.resolve(alvo)
if (!fs.existsSync(full)) {
  console.error(`Arquivo não encontrado: ${alvo}`)
  process.exit(2)
}

const buf = fs.readFileSync(full)
const isZip = full.toLowerCase().endsWith('.zip') || (buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4b)

let json
let imagensZip
try {
  if (isZip) {
    const files = unzipSync(new Uint8Array(buf))
    const entries = Object.keys(files).filter((k) => !k.endsWith('/') && !k.includes('__MACOSX'))
    const jsons = entries.filter((k) => k.toLowerCase().endsWith('.json'))
    const cap = jsons.find((k) => baseName(k).toLowerCase() === 'capitulo.json') ?? (jsons.length === 1 ? jsons[0] : null)
    if (!cap) throw new Error('sem_json')
    json = JSON.parse(strFromU8(files[cap]))
    imagensZip = new Set(
      entries
        .filter((k) => /\.(png|jpe?g|webp|svg)$/i.test(k))
        .map((k) => baseName(k))
    )
  } else {
    json = JSON.parse(buf.toString('utf8'))
  }
} catch {
  console.log(JSON.stringify({ ok: false, erro: 'Falha ao ler arquivo como JSON ou ZIP válido.' }, null, 2))
  process.exit(1)
}

const resultado = validar(json, imagensZip)
console.log(JSON.stringify(resultado, null, 2))
process.exit(resultado.ok ? 0 : 1)
