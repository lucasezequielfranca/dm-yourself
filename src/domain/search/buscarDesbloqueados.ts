/**
 * Índice vivo e busca estritamente anti-spoiler:
 * indexa SOMENTE cartões destravados, títulos originais já revelados e máscaras já reveladas.
 */
import type { Cartao } from '../schema/pacote'

export type EstadoSala =
  | 'nao_visitada'
  | 'em_exploracao'
  | 'limpa'
  | 'inimigos_vivos'
  | 'porta_trancada'
  | 'pendente'

export const ESTADOS_SALA: readonly { id: EstadoSala; rotulo: string }[] = [
  { id: 'nao_visitada', rotulo: 'Não visitada' },
  { id: 'em_exploracao', rotulo: 'Em exploração' },
  { id: 'limpa', rotulo: 'Limpa' },
  { id: 'inimigos_vivos', rotulo: 'Inimigos vivos' },
  { id: 'porta_trancada', rotulo: 'Porta trancada' },
  { id: 'pendente', rotulo: 'Pendente' },
] as const

export interface ResultadoBusca {
  id: string
  tipo: Cartao['tipo']
  tituloNeutro: string
  tituloOriginal: string | null
  estado: EstadoSala
  trecho: string
}

function norm(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

export function buscarCartoesDestravados(
  cartoes: readonly Cartao[],
  destravados: ReadonlySet<string>,
  titulosRevelados: ReadonlySet<string>,
  mascarasReveladas: Readonly<Record<string, readonly string[]>>,
  query: string,
  filtroEstado: EstadoSala | 'todos' = 'todos',
  estadosSalas: Readonly<Record<string, EstadoSala>> = {}
): ResultadoBusca[] {
  const q = norm(query.trim())
  const out: ResultadoBusca[] = []

  for (const c of cartoes) {
    if (!destravados.has(c.id)) continue
    const estado: EstadoSala = estadosSalas[c.id] ?? 'em_exploracao'
    if (filtroEstado !== 'todos' && estado !== filtroEstado) continue

    const tituloOriginal =
      titulosRevelados.has(c.id) && c.titulo_original_oculto ? c.titulo_original_oculto : null

    const reveladas = new Set(mascarasReveladas[c.id] ?? [])
    const textosMascarasReveladas = c.blocos_mascarados
      .filter((m) => reveladas.has(m.id))
      .map((m) => `${m.rotulo}: ${m.conteudo}`)

    if (!q) {
      out.push({
        id: c.id,
        tipo: c.tipo,
        tituloNeutro: c.titulo_neutro,
        tituloOriginal,
        estado,
        trecho: c.texto_caixa_visivel.slice(0, 120),
      })
      continue
    }

    const corpusPartes = [
      c.titulo_neutro,
      ...(tituloOriginal ? [tituloOriginal] : []),
      c.texto_caixa_visivel,
      ...textosMascarasReveladas,
    ]
    const match = corpusPartes.find((p) => norm(p).includes(q))
    if (match) {
      const idx = norm(match).indexOf(q)
      const ini = Math.max(0, idx - 30)
      const fim = Math.min(match.length, idx + q.length + 70)
      out.push({
        id: c.id,
        tipo: c.tipo,
        tituloNeutro: c.titulo_neutro,
        tituloOriginal,
        estado,
        trecho: (ini > 0 ? '…' : '') + match.slice(ini, fim) + (fim < match.length ? '…' : ''),
      })
    }
  }

  return out
}
