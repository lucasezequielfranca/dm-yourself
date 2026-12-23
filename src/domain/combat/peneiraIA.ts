/**
 * Avaliador da Peneira de IA Tática (se-então-senão, de cima para baixo).
 */
import {
  ROTULO_GATILHO,
  type CelulaIA,
  type Gatilho,
  type Requisito,
  type TabelaIA,
} from '../../content/rules-dmy/iaTatica'

export interface ContextoIA {
  pvBaixo: boolean
  rodada: number
  emCorpoACorpo: boolean
  alcanceCorpoACorpoMais: boolean
  alcanceDistanciaMais: boolean
  temCorpoACorpo: boolean
  temDistancia: boolean
  soproPronto: boolean
  requisitos: Partial<Record<Requisito, boolean>>
}

export interface LinhaAvaliadaIA {
  linhaIdx: number
  gatilho: Gatilho
  rotuloGatilho: string
  status: 'escolhida' | 'pulada_na' | 'pulada_sem_ataque' | 'pulada_requisito' | 'falsa' | 'nao_alcancada'
  acao: string | null
}

export interface ResultadoPeneiraIA {
  linhaIdx: number
  gatilho: Gatilho
  rotuloGatilho: string
  acao: string
  linhas: LinhaAvaliadaIA[]
}

function textoCelula(cel: CelulaIA): string | null {
  if (cel === null) return null
  return typeof cel === 'string' ? cel : cel.acao
}

function gatilhoVerdadeiro(g: Gatilho, ctx: ContextoIA): { ok: boolean; motivoSemAtaque?: boolean } {
  switch (g) {
    case 'pv_baixo':
      return { ok: ctx.pvBaixo }
    case 'pv_baixo_ou_rodada6':
      return { ok: ctx.pvBaixo || ctx.rodada >= 6 }
    case 'primeira_rodada':
      return { ok: ctx.rodada === 1 }
    case 'corpo_a_corpo_mais':
      if (!ctx.temCorpoACorpo) return { ok: false, motivoSemAtaque: true }
      return { ok: ctx.alcanceCorpoACorpoMais || ctx.emCorpoACorpo }
    case 'em_alcance_corpo_a_corpo':
      return { ok: ctx.emCorpoACorpo }
    case 'distancia_mais':
      if (!ctx.temDistancia) return { ok: false, motivoSemAtaque: true }
      return { ok: ctx.alcanceDistanciaMais }
    case 'sopro_e_distancia_mais':
      return { ok: ctx.soproPronto && ctx.alcanceDistanciaMais }
    case 'caso_contrario':
      return { ok: true }
  }
}

export function avaliarPeneiraIA(
  tabela: TabelaIA,
  colunaIdx: number,
  ctx: ContextoIA
): ResultadoPeneiraIA {
  const col = Math.max(0, Math.min(tabela.colunas.length - 1, colunaIdx))
  const linhas: LinhaAvaliadaIA[] = []
  let escolhida: { linhaIdx: number; gatilho: Gatilho; acao: string } | null = null

  tabela.linhas.forEach((linha, idx) => {
    const cel = linha.acoes[col]
    const rotuloGatilho = ROTULO_GATILHO[linha.gatilho]
    if (escolhida) {
      linhas.push({
        linhaIdx: idx,
        gatilho: linha.gatilho,
        rotuloGatilho,
        status: 'nao_alcancada',
        acao: textoCelula(cel),
      })
      return
    }
    if (cel === null) {
      linhas.push({ linhaIdx: idx, gatilho: linha.gatilho, rotuloGatilho, status: 'pulada_na', acao: null })
      return
    }
    const g = gatilhoVerdadeiro(linha.gatilho, ctx)
    if (!g.ok) {
      linhas.push({
        linhaIdx: idx,
        gatilho: linha.gatilho,
        rotuloGatilho,
        status: g.motivoSemAtaque ? 'pulada_sem_ataque' : 'falsa',
        acao: textoCelula(cel),
      })
      return
    }
    if (typeof cel !== 'string') {
      const reqOk = Boolean(ctx.requisitos[cel.requer])
      if (!reqOk) {
        linhas.push({
          linhaIdx: idx,
          gatilho: linha.gatilho,
          rotuloGatilho,
          status: 'pulada_requisito',
          acao: cel.acao,
        })
        return
      }
      escolhida = { linhaIdx: idx, gatilho: linha.gatilho, acao: cel.acao }
      linhas.push({ linhaIdx: idx, gatilho: linha.gatilho, rotuloGatilho, status: 'escolhida', acao: cel.acao })
      return
    }
    escolhida = { linhaIdx: idx, gatilho: linha.gatilho, acao: cel }
    linhas.push({ linhaIdx: idx, gatilho: linha.gatilho, rotuloGatilho, status: 'escolhida', acao: cel })
  })

  if (!escolhida) {
    const fallback = 'Avançar ou Preparar Ação conforme a situação.'
    return {
      linhaIdx: -1,
      gatilho: 'caso_contrario',
      rotuloGatilho: ROTULO_GATILHO.caso_contrario,
      acao: fallback,
      linhas,
    }
  }
  const e: { linhaIdx: number; gatilho: Gatilho; acao: string } = escolhida
  return {
    linhaIdx: e.linhaIdx,
    gatilho: e.gatilho,
    rotuloGatilho: ROTULO_GATILHO[e.gatilho],
    acao: e.acao,
    linhas,
  }
}

/** Lista os requisitos extras usados por uma coluna específica da tabela. */
export function requisitosDaColuna(tabela: TabelaIA, colunaIdx: number): Requisito[] {
  const col = Math.max(0, Math.min(tabela.colunas.length - 1, colunaIdx))
  const reqs = new Set<Requisito>()
  for (const linha of tabela.linhas) {
    const cel = linha.acoes[col]
    if (cel && typeof cel !== 'string') reqs.add(cel.requer)
  }
  return Array.from(reqs)
}
