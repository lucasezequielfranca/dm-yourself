/**
 * Recursos do Jogador: Hero's Luck, Hindsight, Plot Armour e Resistência Aprimorada (Fácil).
 * DM Yourself pp. 6–10, 32–33.
 */
import { d, type Rng } from '../dice'
import { DIFICULDADES, type Dificuldade } from '../../content/rules-dmy/dificuldade'
import { CONSEQUENCIAS_GRAVES, HISTORIAS_FUGA } from '../../content/rules-dmy/plotArmour'

export const MAX_HEROS_LUCK = 3
export const MAX_HINDSIGHT = 3

export interface EstadoPlotArmour {
  disponivelNoNivel: boolean
  usosVitalicios: number
}

export function limitePlotArmour(dificuldade: Dificuldade): number | null {
  return DIFICULDADES[dificuldade].limitePlotArmourVitalicio
}

export function podeUsarPlotArmour(estado: EstadoPlotArmour, dificuldade: Dificuldade): boolean {
  if (!estado.disponivelNoNivel) return false
  const limite = limitePlotArmour(dificuldade)
  return limite === null || estado.usosVitalicios < limite
}

export function usarPlotArmour(estado: EstadoPlotArmour, dificuldade: Dificuldade): EstadoPlotArmour {
  if (!podeUsarPlotArmour(estado, dificuldade)) return estado
  return {
    disponivelNoNivel: false,
    usosVitalicios: estado.usosVitalicios + 1,
  }
}

export function subirNivelPlotArmour(estado: EstadoPlotArmour, dificuldade: Dificuldade): EstadoPlotArmour {
  const limite = limitePlotArmour(dificuldade)
  const aindaRestamVitalicios = limite === null || estado.usosVitalicios < limite
  return {
    disponivelNoNivel: aindaRestamVitalicios,
    usosVitalicios: estado.usosVitalicios,
  }
}

export function sortearHistoriaFuga(valorFisico?: number, rng?: Rng): { rolagem: number; texto: string } {
  const rolagem = valorFisico !== undefined ? Math.max(1, Math.min(8, Math.floor(valorFisico))) : d(8, rng)
  return { rolagem, texto: HISTORIAS_FUGA[rolagem - 1] }
}

export function sortearConsequenciaGrave(valorFisico?: number, rng?: Rng): { rolagem: number; texto: string } {
  const rolagem = valorFisico !== undefined ? Math.max(1, Math.min(8, Math.floor(valorFisico))) : d(8, rng)
  return { rolagem, texto: CONSEQUENCIAS_GRAVES[rolagem - 1] }
}

export function usarHerosLuck(atual: number): number {
  return Math.max(0, atual - 1)
}

export function usarHindsight(atual: number): number {
  return Math.max(0, atual - 1)
}

export function aplicarDescansoLongoRecursos(resistenciaMax: number) {
  return {
    herosLuck: MAX_HEROS_LUCK,
    hindsight: MAX_HINDSIGHT,
    resistenciaUsos: Math.max(0, resistenciaMax),
  }
}

export function regrasHindsight(): { exigePericia: string; naoExigePericia: string } {
  return {
    exigePericia: 'Se a ação normalmente exigiria teste de perícia (ex.: Percepção), role com Desvantagem.',
    naoExigePericia: 'Se a ação normalmente não exigiria teste, faça um teste CD 10 usando a perícia mais apropriada.',
  }
}
