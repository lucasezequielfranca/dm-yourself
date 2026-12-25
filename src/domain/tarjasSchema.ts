/**
 * Schema v2.0 para pacotes de tarjas anti-spoiler sobre o PDF original.
 * Todas as coordenadas (x, y, w, h) são normalizadas entre 0 e 1 relativas à página.
 */
import { z } from 'zod'

export const TarjaSchema = z.object({
  id: z.string().min(1),
  pagina: z.number().int().min(1),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  w: z.number().positive().max(1),
  h: z.number().positive().max(1),
  label: z.string().min(1),
  origem: z.enum(['auto', 'manual']).optional().default('auto'),
})

export const SecaoSumarioSchema = z.object({
  titulo: z.string().min(1),
  pagina: z.number().int().min(1),
})

export const PacoteTarjasSchema = z.object({
  schema_version: z.literal('2.0'),
  livro_id: z.string().min(1),
  titulo: z.string().min(1),
  subtitulo: z.string().nullable().optional(),
  total_paginas: z.number().int().min(1),
  sumario: z.array(SecaoSumarioSchema).optional().default([]),
  tarjas: z.array(TarjaSchema).default([]),
})

export const ProgressoExportSchema = z.object({
  schema_version: z.literal('2.0'),
  tipo: z.literal('progresso_tarjas'),
  livro_id: z.string().min(1),
  pagina_atual: z.number().int().min(1),
  tarjas_limpas: z.array(z.string()).default([]),
  tarjas_custom: z.array(TarjaSchema).default([]),
  tarjas_removidas_ids: z.array(z.string()).default([]),
  exportado_em: z.string().optional(),
})

export type Tarja = z.infer<typeof TarjaSchema>
export type SecaoSumario = z.infer<typeof SecaoSumarioSchema>
export type PacoteTarjas = z.infer<typeof PacoteTarjasSchema>
export type ProgressoExport = z.infer<typeof ProgressoExportSchema>

export interface ErroValidacaoTarja {
  caminho: string
  mensagem: string
}

export interface ResultadoValidacaoTarjas {
  ok: boolean
  pacote?: PacoteTarjas
  erros: ErroValidacaoTarja[]
}

/**
 * Validação silenciosa: reporta apenas caminhos e códigos técnicos,
 * nunca exibindo conteúdo textual ou labels possivelmente sensíveis.
 */
export function validarPacoteTarjas(raw: unknown): ResultadoValidacaoTarjas {
  const parsed = PacoteTarjasSchema.safeParse(raw)
  if (!parsed.success) {
    return {
      ok: false,
      erros: parsed.error.issues.slice(0, 30).map((issue) => ({
        caminho: issue.path.length > 0 ? issue.path.join('.') : '(raiz)',
        mensagem: issue.code === 'invalid_type'
          ? 'Campo obrigatório ausente ou com tipo inválido.'
          : issue.message,
      })),
    }
  }

  const pac = parsed.data
  const erros: ErroValidacaoTarja[] = []
  const ids = new Set<string>()

  pac.tarjas.forEach((t, i) => {
    if (ids.has(t.id)) {
      erros.push({ caminho: `tarjas[${i}].id`, mensagem: `ID duplicado: ${t.id}` })
    }
    ids.add(t.id)
    if (t.pagina > pac.total_paginas) {
      erros.push({
        caminho: `tarjas[${i}].pagina`,
        mensagem: `Página ${t.pagina} maior que total_paginas (${pac.total_paginas}).`,
      })
    }
    if (t.x + t.w > 1.005) {
      erros.push({
        caminho: `tarjas[${i}].w`,
        mensagem: 'Largura ultrapassa a borda direita da página (x + w > 1).',
      })
    }
    if (t.y + t.h > 1.005) {
      erros.push({
        caminho: `tarjas[${i}].h`,
        mensagem: 'Altura ultrapassa a borda inferior da página (y + h > 1).',
      })
    }
  })

  if (erros.length > 0) {
    return { ok: false, erros }
  }

  return { ok: true, pacote: pac, erros: [] }
}

/**
 * Combina tarjas do pacote original + tarjas manuais desenhadas pelo usuário,
 * excluindo eventuais IDs removidos.
 */
export function tarjasAtivasDoLivro(
  tarjasBase: Tarja[],
  tarjasCustom: Tarja[],
  removidasIds: string[]
): Tarja[] {
  const removidas = new Set(removidasIds)
  return [...tarjasBase, ...tarjasCustom].filter((t) => !removidas.has(t.id))
}

export function tarjasDaPagina(
  tarjasBase: Tarja[],
  tarjasCustom: Tarja[],
  removidasIds: string[],
  pagina: number
): Tarja[] {
  return tarjasAtivasDoLivro(tarjasBase, tarjasCustom, removidasIds).filter(
    (t) => t.pagina === pagina
  )
}

export function contarProgressoLivro(
  tarjasBase: Tarja[],
  tarjasCustom: Tarja[],
  removidasIds: string[],
  limpasIds: string[]
): { total: number; limpas: number; restantes: number; percentual: number } {
  const ativas = tarjasAtivasDoLivro(tarjasBase, tarjasCustom, removidasIds)
  const setLimpas = new Set(limpasIds)
  const limpas = ativas.filter((t) => setLimpas.has(t.id)).length
  const total = ativas.length
  const restantes = Math.max(0, total - limpas)
  const percentual = total === 0 ? 0 : Math.round((limpas / total) * 100)
  return { total, limpas, restantes, percentual }
}
