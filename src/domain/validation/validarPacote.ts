/**
 * Validador SILENCIOSO de pacotes.
 *
 * Regra de ouro: as mensagens contêm apenas caminho (ex.: `cartoes[2].saidas_visiveis[0].destino_id`),
 * IDs técnicos e o tipo do problema. NUNCA incluem textos ocultos (conteudo, titulo_original_oculto,
 * texto_caixa_visivel, stat_block_completo, resumo_tatico, descricao, criatura…) nem os valores recebidos
 * nem a palavra suspeita encontrada na auditoria cega.
 * Nada aqui escreve no console.
 */
import {
  PacoteSchema,
  PERICIAS_SCHEMA,
  SCHEMA_VERSIONS_SUPORTADAS,
  type Pacote,
} from '../schema/pacote'

export type Severidade = 'erro' | 'aviso'
export interface ProblemaValidacao {
  severidade: Severidade
  caminho: string
  codigo: string
  mensagem: string
}
export interface ResumoValidacao {
  cartoes: number
  mapas: number
  mascaras: number
  testes: number
  saidasOcultas: number
  miniaturasComuns: number
  miniaturasOcultas: number
  avisosSpoiler: number
}
export interface ResultadoValidacao {
  ok: boolean
  pacote?: Pacote
  problemas: ProblemaValidacao[]
  resumo?: ResumoValidacao
}

/** Padrões de risco para auditoria cega em campos visíveis (nunca incluídos na mensagem de aviso). */
const PADROES_SPOILER_VISIVEL: readonly RegExp[] = [
  /\b(cd|dc)\s*\d+/i,
  /\barmadilhas?\b/i,
  /\bportas?\s+secretas?\b/i,
  /\bemboscadas?\b/i,
  /\bsecret[oa]s?\b/i,
  /\bescondid[oa]s?\b/i,
  /\bse\s+o\s+jogador\b/i,
]

function temTermoSuspeito(texto: string): boolean {
  return PADROES_SPOILER_VISIVEL.some((re) => re.test(texto))
}

function caminho(path: ReadonlyArray<PropertyKey>): string {
  let s = ''
  for (const p of path) {
    if (typeof p === 'number') s += `[${p}]`
    else s += (s ? '.' : '') + String(p)
  }
  return s || '(raiz)'
}

const MSG_ZOD: Record<string, string> = {
  invalid_type: 'Campo obrigatório ausente ou com tipo inválido',
  too_small: 'Valor ou quantidade abaixo do mínimo',
  too_big: 'Valor acima do máximo',
  invalid_value: 'Valor fora da lista permitida',
  invalid_format: 'Formato inválido',
  unrecognized_keys: 'Campo não reconhecido',
  invalid_union: 'Estrutura inválida',
}

/**
 * Valida um objeto já lido do JSON.
 * - `arquivosDisponiveis`: nomes de imagem presentes no ZIP (opcional).
 * - `auditarSpoilers`: quando true (padrão), emite avisos silenciosos se campos visíveis
 *   contiverem termos de risco (sem nunca imprimir o texto ou a palavra encontrada).
 */
export function validarPacote(
  dados: unknown,
  arquivosDisponiveis?: Set<string>,
  auditarSpoilers = true
): ResultadoValidacao {
  const problemas: ProblemaValidacao[] = []
  const erro = (c: string, codigo: string, mensagem: string) =>
    problemas.push({ severidade: 'erro', caminho: c, codigo, mensagem })
  const aviso = (c: string, codigo: string, mensagem: string) =>
    problemas.push({ severidade: 'aviso', caminho: c, codigo, mensagem })

  const parsed = PacoteSchema.safeParse(dados)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      erro(caminho(issue.path), `schema.${issue.code}`, MSG_ZOD[issue.code] ?? 'Estrutura inválida')
    }
    return { ok: false, problemas }
  }
  const p = parsed.data

  if (!SCHEMA_VERSIONS_SUPORTADAS.includes(p.schema_version)) {
    aviso(
      'schema_version',
      'versao.desconhecida',
      `Versão de schema não testada (suportadas: ${SCHEMA_VERSIONS_SUPORTADAS.join(', ')})`
    )
  }

  // Mapas
  const mapaIds = new Set<string>()
  p.mapas.forEach((m, i) => {
    if (mapaIds.has(m.mapa_id)) erro(`mapas[${i}].mapa_id`, 'id.duplicado', `ID de mapa duplicado: ${m.mapa_id}`)
    mapaIds.add(m.mapa_id)
    if (arquivosDisponiveis && !arquivosDisponiveis.has(baseName(m.imagem_arquivo))) {
      aviso(
        `mapas[${i}].imagem_arquivo`,
        'imagem.ausente',
        `Imagem do mapa ${m.mapa_id} não encontrada no pacote (pode ser adicionada depois)`
      )
    }
  })

  // Cartões
  const cartaoIds = new Set<string>()
  p.cartoes.forEach((c, i) => {
    if (cartaoIds.has(c.id)) erro(`cartoes[${i}].id`, 'id.duplicado', `ID de cartão duplicado: ${c.id}`)
    cartaoIds.add(c.id)
  })

  if (p.cartao_inicial_id && !cartaoIds.has(p.cartao_inicial_id)) {
    erro('cartao_inicial_id', 'link.quebrado', `Cartão inicial inexistente: ${p.cartao_inicial_id}`)
  }

  let totalMascaras = 0
  let totalTestes = 0
  let totalSaidasOcultas = 0
  let avisosSpoiler = 0

  const checarSpoiler = (campo: string, texto: string, rotuloId: string) => {
    if (!auditarSpoilers || !texto) return
    if (temTermoSuspeito(texto)) {
      avisosSpoiler++
      aviso(
        campo,
        'spoiler.termo_suspeito',
        `${rotuloId}: possível termo sensível em campo visível (revise antes de jogar)`
      )
    }
  }

  p.cartoes.forEach((c, i) => {
    const base = `cartoes[${i}]`
    if (c.mapa_id && !mapaIds.has(c.mapa_id)) {
      erro(`${base}.mapa_id`, 'link.quebrado', `Cartão ${c.id} aponta para mapa inexistente: ${c.mapa_id}`)
    }

    checarSpoiler(`${base}.titulo_neutro`, c.titulo_neutro, `Cartão ${c.id}`)
    checarSpoiler(`${base}.texto_caixa_visivel`, c.texto_caixa_visivel, `Cartão ${c.id}`)

    c.saidas_visiveis.forEach((s, j) => {
      if (!cartaoIds.has(s.destino_id)) {
        erro(
          `${base}.saidas_visiveis[${j}].destino_id`,
          'link.quebrado',
          `Cartão ${c.id}: saída aponta para ID inexistente ${s.destino_id}`
        )
      }
      checarSpoiler(`${base}.saidas_visiveis[${j}].rotulo`, s.rotulo, `Cartão ${c.id} (saída ${j})`)
    })

    const mascaraIds = new Set<string>()
    c.blocos_mascarados.forEach((m, j) => {
      totalMascaras++
      if (mascaraIds.has(m.id)) {
        erro(`${base}.blocos_mascarados[${j}].id`, 'id.duplicado', `Cartão ${c.id}: ID de máscara duplicado ${m.id}`)
      }
      mascaraIds.add(m.id)
      if (m.tipo === 'condicional' && !m.condicao && !m.rotulo) {
        aviso(
          `${base}.blocos_mascarados[${j}]`,
          'condicional.sem_condicao',
          `Cartão ${c.id}: máscara condicional ${m.id} sem condição declarada`
        )
      }
      checarSpoiler(`${base}.blocos_mascarados[${j}].rotulo`, m.rotulo, `Cartão ${c.id} (máscara ${m.id})`)
    })

    c.saidas_ocultas.forEach((s, j) => {
      totalSaidasOcultas++
      if (!cartaoIds.has(s.destino_id)) {
        erro(
          `${base}.saidas_ocultas[${j}].destino_id`,
          'link.quebrado',
          `Cartão ${c.id}: saída oculta aponta para ID inexistente ${s.destino_id}`
        )
      }
      if (!mascaraIds.has(s.revelada_por_mascara_id)) {
        erro(
          `${base}.saidas_ocultas[${j}].revelada_por_mascara_id`,
          'link.quebrado',
          `Cartão ${c.id}: saída oculta depende de máscara inexistente ${s.revelada_por_mascara_id}`
        )
      }
    })

    const testeIds = new Set<string>()
    c.testes_silenciosos.forEach((t, j) => {
      totalTestes++
      if (testeIds.has(t.id)) {
        erro(`${base}.testes_silenciosos[${j}].id`, 'id.duplicado', `Cartão ${c.id}: ID de teste duplicado ${t.id}`)
      }
      testeIds.add(t.id)
      if (!mascaraIds.has(t.revela_mascara_id)) {
        erro(
          `${base}.testes_silenciosos[${j}].revela_mascara_id`,
          'link.quebrado',
          `Cartão ${c.id}: teste ${t.id} revela máscara inexistente ${t.revela_mascara_id}`
        )
      }
      if (!(PERICIAS_SCHEMA as readonly string[]).includes(t.pericia)) {
        aviso(
          `${base}.testes_silenciosos[${j}].pericia`,
          'pericia.fora_da_lista',
          `Cartão ${c.id}: teste ${t.id} usa perícia fora da lista padrão`
        )
      }
    })

    if (c.combate?.oculto_por_mascara_id && !mascaraIds.has(c.combate.oculto_por_mascara_id)) {
      erro(
        `${base}.combate.oculto_por_mascara_id`,
        'link.quebrado',
        `Cartão ${c.id}: combate oculto depende de máscara inexistente ${c.combate.oculto_por_mascara_id}`
      )
    }

    if (c.combate?.tem_encontro && c.combate.inimigos.length === 0) {
      aviso(`${base}.combate.inimigos`, 'combate.sem_inimigos', `Cartão ${c.id}: encontro marcado sem inimigos listados`)
    }
  })

  // Tabela de encontros: faixas coerentes
  const usados = new Set<number>()
  p.tabela_encontros.forEach((f, i) => {
    const [a, b] = parseFaixa(f.faixa)
    if (a > b) erro(`tabela_encontros[${i}].faixa`, 'faixa.invalida', 'Faixa com início maior que o fim')
    for (let n = a; n <= b; n++) {
      if (usados.has(n)) aviso(`tabela_encontros[${i}].faixa`, 'faixa.sobreposta', `Valor ${n} aparece em mais de uma faixa`)
      usados.add(n)
    }
  })

  const miniaturasOcultas = p.miniaturas_capitulo.filter((m) => m.spoiler_oculto).length
  const miniaturasComuns = p.miniaturas_capitulo.length - miniaturasOcultas

  const ok = !problemas.some((x) => x.severidade === 'erro')
  return {
    ok,
    pacote: ok ? p : undefined,
    problemas,
    resumo: {
      cartoes: p.cartoes.length,
      mapas: p.mapas.length,
      mascaras: totalMascaras,
      testes: totalTestes,
      saidasOcultas: totalSaidasOcultas,
      miniaturasComuns,
      miniaturasOcultas,
      avisosSpoiler,
    },
  }
}

export function parseFaixa(faixa: string): [number, number] {
  const m = faixa.split('-').map((x) => parseInt(x.trim(), 10))
  return [m[0], m.length > 1 ? m[1] : m[0]]
}

export function baseName(path: string): string {
  const parts = path.split(/[\\/]/)
  return parts[parts.length - 1]
}
