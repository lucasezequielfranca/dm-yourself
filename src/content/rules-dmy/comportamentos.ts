/**
 * Comportamentos Padrão oficiais do DM Yourself (Doc §3.4.A e livro pp. 10–11).
 */

export interface ComportamentoTempo {
  id: string
  rotulo: string
}

export const COMPORTAMENTOS_TEMPO: readonly ComportamentoTempo[] = [
  { id: 'ouvir_portas', rotulo: 'Ouvir em portas fechadas' },
  { id: 'procurar_secretas_sala', rotulo: 'Procurar portas secretas após limpar sala' },
  { id: 'procurar_tesouro_sala', rotulo: 'Procurar tesouro após limpar sala' },
  { id: 'saquear_corpos', rotulo: 'Saquear corpos de inimigos' },
  { id: 'revistar_becos', rotulo: 'Revistar becos sem saída atrás de portas secretas' },
  { id: 'procurar_armadilhas_entrar', rotulo: 'Procurar armadilhas antes de entrar' },
  { id: 'furtividade_entrar', rotulo: 'Usar furtividade ao entrar' },
  { id: 'pegar_valioso_magico', rotulo: 'Pegar tudo que pareça valioso ou mágico' },
  { id: 'checar_baus', rotulo: 'Checar baús por armadilhas e só abrir após desarmar' },
  { id: 'explorar_tudo', rotulo: 'Explorar cada corredor ou sala encontrado' },
] as const

export const LIMITE_TEMPO_SEM_LOG = 3

export interface CampoComportamentoNaoTempo {
  id: keyof ComportamentosNaoTempo
  rotulo: string
  placeholder: string
}

export interface ComportamentosNaoTempo {
  arma_padrao: string
  frente_fila: string
  direita_lado: string
  porta_voz: string
  abordagem_social: string
  fonte_luz: string
}

export const COMPORTAMENTOS_NAO_TEMPO_VAZIO: ComportamentosNaoTempo = {
  arma_padrao: '',
  frente_fila: '',
  direita_lado: '',
  porta_voz: '',
  abordagem_social: '',
  fonte_luz: '',
}

export const CAMPOS_NAO_TEMPO: readonly CampoComportamentoNaoTempo[] = [
  { id: 'arma_padrao', rotulo: 'Arma equipada padrão', placeholder: 'Ex.: Espada longa e escudo' },
  { id: 'frente_fila', rotulo: 'Quem vai na frente (fila indiana)', placeholder: 'Ex.: Guerreiro (PJ)' },
  { id: 'direita_lado', rotulo: 'Quem vai à direita (lado a lado)', placeholder: 'Ex.: Acompanhante' },
  { id: 'porta_voz', rotulo: 'Porta-voz social', placeholder: 'Ex.: Acompanhante' },
  { id: 'abordagem_social', rotulo: 'Abordagem social padrão', placeholder: 'Ex.: Educada e direta' },
  { id: 'fonte_luz', rotulo: 'Fonte de luz no escuro', placeholder: 'Ex.: Tocha / Visão no escuro' },
] as const

export const EXEMPLOS_PESSOAIS: readonly string[] = [
  'Nunca saqueio corpos de inimigos, a menos que procure algo específico.',
  'Nunca torturo um prisioneiro.',
  'Mortos-vivos são uma abominação — tento destruí-los salvo se estiverem além das minhas forças.',
  'Quando enfrento humanoides, prefiro nocautear em vez de matar.',
  'Se vir uma lareira ou chaminé, sempre procuro algo escondido ali.',
  'A primeira coisa que faço ao acordar é conjurar Armadura Arcana.',
] as const
