/**
 * Schema do Pacote de Capítulo — versão 1.0 (documentação técnica §4)
 * + extensões OPCIONAIS e retrocompatíveis (marcadas com "ext."):
 *   - Cartao.saidas_ocultas: saídas liberadas quando uma máscara é revelada (ex.: porta secreta)
 *   - Mascara.topico: nome do assunto em máscaras `npc_topico`
 *   - Pacote.tabela_encontros_dado: dado da tabela de encontros (ex.: "1d8")
 *   - Pacote.cartao_inicial_id: cartão de entrada do capítulo (padrão: primeiro da lista)
 */
import { z } from 'zod'

export const TIPOS_REGIAO = ['masmorra', 'cidade_segura', 'cidade_perigosa', 'viagem'] as const
export const TIPOS_CARTAO = ['sala', 'vila', 'evento_estrada', 'npc', 'encontro'] as const
export const TIPOS_MASCARA = ['elemento_visivel', 'segredo_neutro', 'condicional', 'npc_topico', 'stat_block'] as const
export const TAMANHOS_BASE = ['Pequeno', 'Medio', 'Grande', 'Enorme'] as const
/** Perícias citadas no schema. Outras são aceitas, mas geram aviso. */
export const PERICIAS_SCHEMA = ['Percepção', 'Investigação', 'Persuasão', 'Intuição', 'Ouvir'] as const

const str = z.string().min(1)

export const MapaSchema = z.object({
  mapa_id: str,
  nome: str,
  imagem_arquivo: str,
  fog_inicial_ativa: z.boolean(),
})

export const FaixaEncontroSchema = z.object({
  faixa: z.string().regex(/^\d+(\s*-\s*\d+)?$/),
  descricao: str,
})

export const MiniaturaCapituloSchema = z.object({
  criatura: str,
  max_simultaneo: z.number().int().min(1),
  tamanho_base: z.enum(TAMANHOS_BASE),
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
  topico: z.string().optional(),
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
  arquetipo_ia: z.string().optional().default('Básica'),
  resumo_tatico: z.string().optional().default(''),
  stat_block_completo: z.string().optional().default(''),
})

export const CombateSchema = z.object({
  tem_encontro: z.boolean(),
  montagem_mesa: z.string().optional().default(''),
  inimigos: z.array(InimigoSchema).default([]),
})

export const CartaoSchema = z.object({
  id: str,
  tipo: z.enum(TIPOS_CARTAO),
  titulo_neutro: str,
  titulo_original_oculto: z.string().optional().default(''),
  mapa_id: z.string().nullable().optional(),
  texto_caixa_visivel: z.string().default(''),
  saidas_visiveis: z.array(SaidaSchema).default([]),
  saidas_ocultas: z.array(SaidaOcultaSchema).optional().default([]),
  blocos_mascarados: z.array(MascaraSchema).default([]),
  testes_silenciosos: z.array(TesteSilenciosoSchema).default([]),
  combate: CombateSchema.optional(),
})

export const PacoteSchema = z.object({
  schema_version: z.string(),
  campanha_id: str,
  campanha_nome: str,
  capitulo_id: str,
  capitulo_nome: str,
  tipo_regiao: z.enum(TIPOS_REGIAO),
  cartao_inicial_id: z.string().optional(),
  mapas: z.array(MapaSchema).default([]),
  tabela_encontros: z.array(FaixaEncontroSchema).default([]),
  tabela_encontros_dado: z.string().regex(/^1d\d+$/).optional(),
  miniaturas_capitulo: z.array(MiniaturaCapituloSchema).default([]),
  cartoes: z.array(CartaoSchema).min(1),
})

export type Pacote = z.infer<typeof PacoteSchema>
export type Cartao = z.infer<typeof CartaoSchema>
export type Mascara = z.infer<typeof MascaraSchema>
export type TesteSilencioso = z.infer<typeof TesteSilenciosoSchema>
export type Inimigo = z.infer<typeof InimigoSchema>
export type Mapa = z.infer<typeof MapaSchema>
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
