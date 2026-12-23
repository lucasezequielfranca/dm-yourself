/**
 * Cartão de Binding Decision (8 botões combináveis) — Doc §3.4.B e livro pp. 31–33, 64.
 */

export interface AcaoBinding {
  id: string
  rotulo: string
  consomeTickPadrao: boolean
  descricaoCurta: string
}

export const ACOES_BINDING: readonly AcaoBinding[] = [
  { id: 'furtividade', rotulo: 'Furtividade', consomeTickPadrao: true, descricaoCurta: 'Avançar ou agir sem ser notado.' },
  { id: 'saquear', rotulo: 'Saquear Sala/Corpos', consomeTickPadrao: true, descricaoCurta: 'Recolher itens e moedas dos inimigos ou do local.' },
  { id: 'conversar', rotulo: 'Conversar', consomeTickPadrao: false, descricaoCurta: 'Tentar diálogo antes de agir.' },
  { id: 'procurar_portas', rotulo: 'Procurar Portas', consomeTickPadrao: true, descricaoCurta: 'Inspecionar paredes por passagens ocultas.' },
  { id: 'atacar', rotulo: 'Atacar', consomeTickPadrao: false, descricaoCurta: 'Iniciar combate imediatamente.' },
  { id: 'procurar_armadilhas', rotulo: 'Procurar Armadilhas', consomeTickPadrao: true, descricaoCurta: 'Examinar piso, portas e objetos antes de mexer.' },
  { id: 'fugir', rotulo: 'Fugir', consomeTickPadrao: false, descricaoCurta: 'Recuar ou sair da sala imediatamente.' },
  { id: 'procurar_tesouro', rotulo: 'Procurar Tesouro', consomeTickPadrao: true, descricaoCurta: 'Vasculhar a sala em busca de objetos de valor.' },
] as const
