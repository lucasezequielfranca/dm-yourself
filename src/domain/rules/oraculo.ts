/**
 * Oráculo Mínimo de CD (MinDCO — 1d6) — DM Yourself pp. 45–46, 64.
 */
import { d, rolar, type Rng } from '../dice'
import { ESCALA_MINDCO, type FaixaMinDCO } from '../../content/rules-dmy/oraculo'

export interface EntradaMinDCO {
  menoresPos: number
  menoresNeg: number
  maioresPos: number
  maioresNeg: number
  /** Opcional: resultados físicos já rolados (na quantidade necessária). */
  dadosFisicos?: number[]
  rng?: Rng
}

export interface ResultadoMinDCO {
  saldoMenores: number
  modificadorMaiores: number
  modo: 'normal' | 'vantagem' | 'desvantagem'
  qtdDados: number
  dadosRolados: number[]
  dadoEscolhido: number
  resultadoFinal: number
  faixa: FaixaMinDCO
}

export function quantidadeDadosMinDCO(menoresPos: number, menoresNeg: number): {
  saldoMenores: number
  qtdDados: number
  modo: 'normal' | 'vantagem' | 'desvantagem'
} {
  const saldoMenores = Math.max(0, Math.floor(menoresPos)) - Math.max(0, Math.floor(menoresNeg))
  const qtdDados = 1 + Math.abs(saldoMenores)
  const modo = saldoMenores > 0 ? 'vantagem' : saldoMenores < 0 ? 'desvantagem' : 'normal'
  return { saldoMenores, qtdDados, modo }
}

export function mapearResultadoMinDCO(valorFinal: number): FaixaMinDCO {
  if (valorFinal <= 1) return ESCALA_MINDCO[0]
  if (valorFinal >= 6) return ESCALA_MINDCO[5]
  return ESCALA_MINDCO[valorFinal - 1]
}

export function rolarMinDCO(entrada: EntradaMinDCO): ResultadoMinDCO {
  const { saldoMenores, qtdDados, modo } = quantidadeDadosMinDCO(
    entrada.menoresPos,
    entrada.menoresNeg
  )
  const modificadorMaiores =
    Math.max(0, Math.floor(entrada.maioresPos)) - Math.max(0, Math.floor(entrada.maioresNeg))

  let dadosRolados: number[]
  if (entrada.dadosFisicos && entrada.dadosFisicos.length >= qtdDados) {
    dadosRolados = entrada.dadosFisicos.slice(0, qtdDados).map((x) => Math.max(1, Math.min(6, Math.floor(x))))
  } else {
    dadosRolados = rolar(qtdDados, 6, entrada.rng)
    // Se usuário forneceu menos dados físicos que o necessário, completa com RNG
    if (entrada.dadosFisicos && entrada.dadosFisicos.length > 0) {
      const fornecidos = entrada.dadosFisicos.map((x) => Math.max(1, Math.min(6, Math.floor(x))))
      for (let i = 0; i < fornecidos.length; i++) dadosRolados[i] = fornecidos[i]
      for (let i = fornecidos.length; i < qtdDados; i++) dadosRolados[i] = d(6, entrada.rng)
    }
  }

  const dadoEscolhido =
    modo === 'vantagem'
      ? Math.max(...dadosRolados)
      : modo === 'desvantagem'
        ? Math.min(...dadosRolados)
        : dadosRolados[0]

  const resultadoFinal = dadoEscolhido + modificadorMaiores
  return {
    saldoMenores,
    modificadorMaiores,
    modo,
    qtdDados,
    dadosRolados,
    dadoEscolhido,
    resultadoFinal,
    faixa: mapearResultadoMinDCO(resultadoFinal),
  }
}
