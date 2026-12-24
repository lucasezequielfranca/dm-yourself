/**
 * Schema do Pacote de Capítulo — versão 1.0 (documentação técnica §4)
 * + extensões OPCIONAIS e retrocompatíveis:
 *   - Pacote.cartao_inicial_id: cartão de entrada do capítulo (padrão: primeiro da lista)
 *   - Pacote.tabela_encontros_dado: dado da tabela de encontros (ex.: "1d8")
 *   - Mapa.mapa_regional: se true, fica acessível em todos os capítulos da mesma campanha
 *   - Mapa.px_por_quadrado: calibração opcional da régua de distância (padrão 40 px = 1,5 m)
 *   - Cartao.saidas_ocultas: saídas liberadas quando uma máscara é revelada (ex.: porta secreta)
 *   - Mascara.topico: nome do assunto em máscaras `npc_topico`
 *   - Combate.oculto_por_mascara_id: oculta o painel de combate até essa máscara ser revelada
 *   - Inimigo.recarga / acoes_lendarias / acoes_covil: controles rápidos de chefes
 */
import { z } from 'zod'

export const TIPOS_REGIAO = ['masmorra', 'cidade_segura', 'cidade_perigosa', 'viagem'] as const
export const TIPOS_CARTAO = ['sala', 'vila', 'evento_estrada', 'npc', 'encontro'] as const
export const TIPOS_MASCARA = ['elemento_visivel', 'segredo_neutro', 'condicional', 'npc_topico', 'stat_block'] as const
export const TAMANHOS_BASE = ['Pequeno', 'Medio', 'Grande', 'Enorme'] as const
/** Perícias citadas no schema. Outras são aceitas, mas geram aviso. */
export const PERICIAS_SCHEMA = ['Percepção', 'Investigação', 'Persuasão', 'Intuição', 'Ouvir'] as const

const str = z.string().min(1)

function semAcentosLower(v: string): string {
  return v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function normalizarTamanhoBase(val: unknown): unknown {
  if (typeof val !== 'string') return val
  const n = semAcentosLower(val)
  if (['pequeno', 'small', 'miudo', 'minimo', 'minusculo', 'tiny'].includes(n)) return 'Pequeno'
  if (['medio', 'medium'].includes(n)) return 'Medio'
  if (['grande', 'large'].includes(n)) return 'Grande'
  if (['enorme', 'huge', 'imenso', 'colossal', 'gargantuan'].includes(n)) return 'Enorme'
  return val
}

function normalizarTipoRegiao(val: unknown): unknown {
  if (typeof val !== 'string') return val
  const n = semAcentosLower(val).replace(/[\s-]+/g, '_')
  if ((TIPOS_REGIAO as readonly string[]).includes(n)) return n
  return val
}

function normalizarFaixa(val: unknown): unknown {
  if (typeof val !== 'string') return val
  return val.replace(/[–—]/g, '-').trim()
}

const nullAsUndef = <T extends z.ZodTypeAny>(schema: T) =>
  z.preprocess((v) => (v === null ? undefined : v), schema.optional())

export const PosicaoMapaSchema = z.object({
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  raio: nullAsUndef(z.number().min(0.03).max(0.5)),
})

export const MapaSchema = z.object({
  mapa_id: str,
  nome: str,
  imagem_arquivo: str,
  fog_inicial_ativa: z.boolean(),
  mapa_regional: z.preprocess((v) => (v === null ? undefined : v), z.boolean().optional().default(false)),
  px_por_quadrado: nullAsUndef(z.number().positive()),
  ponto_inicial: PosicaoMapaSchema.nullable().optional(),
})

export const FaixaEncontroSchema = z.object({
  faixa: z.preprocess(normalizarFaixa, z.string().regex(/^\d+(\s*-\s*\d+)?$/)),
  descricao: str,
})

export const MiniaturaCapituloSchema = z.object({
  criatura: str,
  max_simultaneo: z.number().int().min(1),
  tamanho_base: z.preprocess(normalizarTamanhoBase, z.enum(TAMANHOS_BASE)),
  spoiler_oculto: z.boolean(),
})

export const SaidaSchema = z.object({ rotulo: str, destino_id: str })
export const SaidaOcultaSchema = SaidaSchema.extend({ revelada_por_mascara_id: str })

export const MascaraSchema = z.object({
  id: str,
  tipo: z.enum(TIPOS_MASCARA),
  rotulo: str,
  condicao: z.string().nullable().optional().default(null),
  conteudo: str,
  topico: nullAsUndef(z.string()),
})

export const TesteSilenciosoSchema = z.object({
  id: str,
  pericia: str,
  cd: z.number().int().min(1).max(40),
  revela_mascara_id: str,
})

export const InimigoSchema = z.object({
  nome: str,
  quantidade: z.number().int().min(1),
  pv_original: z.number().int().min(1),
  ca: z.number().int().min(1),
  dano_medio: str,
  arquetipo_ia: z.preprocess((v) => (v === null ? undefined : v), z.string().optional().default('Básica')),
  resumo_tatico: z.preprocess((v) => (v === null ? undefined : v), z.string().optional().default('')),
  stat_block_completo: z.preprocess((v) => (v === null ? undefined : v), z.string().optional().default('')),
  recarga: nullAsUndef(z.string()),
  acoes_lendarias: nullAsUndef(z.number().int().min(0).max(5)),
  acoes_covil: nullAsUndef(z.boolean()),
})

export const CombateSchema = z.object({
  tem_encontro: z.boolean(),
  montagem_mesa: z.preprocess((v) => (v === null ? undefined : v), z.string().optional().default('')),
  oculto_por_mascara_id: z.string().nullable().optional().default(null),
  inimigos: z.array(InimigoSchema).default([]),
})

export const CartaoSchema = z.object({
  id: str,
  tipo: z.enum(TIPOS_CARTAO),
  titulo_neutro: str,
  titulo_original_oculto: z.preprocess((v) => (v === null ? undefined : v), z.string().optional().default('')),
  mapa_id: z.string().nullable().optional(),
  posicao_mapa: PosicaoMapaSchema.nullable().optional(),
  texto_caixa_visivel: z.string().default(''),
  saidas_visiveis: z.array(SaidaSchema).default([]),
  saidas_ocultas: z.preprocess((v) => (v === null ? undefined : v), z.array(SaidaOcultaSchema).optional().default([])),
  blocos_mascarados: z.array(MascaraSchema).default([]),
  testes_silenciosos: z.array(TesteSilenciosoSchema).default([]),
  combate: nullAsUndef(CombateSchema),
})

export const PacoteSchema = z.object({
  schema_version: z.string(),
  campanha_id: str,
  campanha_nome: str,
  capitulo_id: str,
  capitulo_nome: str,
  tipo_regiao: z.preprocess(normalizarTipoRegiao, z.enum(TIPOS_REGIAO)),
  cartao_inicial_id: nullAsUndef(z.string()),
  mapas: z.array(MapaSchema).default([]),
  tabela_encontros: z.array(FaixaEncontroSchema).default([]),
  tabela_encontros_dado: nullAsUndef(z.string().regex(/^1d\d+$/)),
  miniaturas_capitulo: z.array(MiniaturaCapituloSchema).default([]),
  cartoes: z.array(CartaoSchema).min(1),
})

export type Pacote = z.infer<typeof PacoteSchema>
export type Cartao = z.infer<typeof CartaoSchema>
export type Mascara = z.infer<typeof MascaraSchema>
export type TesteSilencioso = z.infer<typeof TesteSilenciosoSchema>
export type Inimigo = z.infer<typeof InimigoSchema>
export type Mapa = z.infer<typeof MapaSchema>
export type PosicaoMapa = z.infer<typeof PosicaoMapaSchema>
export type MiniaturaCapitulo = z.infer<typeof MiniaturaCapituloSchema>
export type FaixaEncontro = z.infer<typeof FaixaEncontroSchema>
export type TipoRegiao = (typeof TIPOS_REGIAO)[number]
export type TamanhoBase = (typeof TAMANHOS_BASE)[number]

export const SCHEMA_VERSIONS_SUPORTADAS = ['1.0']

export const TAMANHO_LABEL: Record<TamanhoBase, string> = {
  Pequeno: 'Pequeno',
  Medio: 'Médio',
  Grande: 'Grande',
  Enorme: 'Enorme',
}
