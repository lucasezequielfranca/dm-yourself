/**
 * Tabelas de IA Tática (DM Yourself, pp. 38–39 e apêndice pp. 51–55), traduzidas.
 * A peneira avalia as linhas de cima para baixo e executa SOMENTE a primeira cujo gatilho é verdadeiro.
 * Célula `null` = "n/a" → ignora a linha e segue para a próxima.
 * Célula com `requer` = só vale se a condição extra for verdadeira (senão, ignora a linha).
 */

export type Gatilho =
  | 'pv_baixo'
  | 'pv_baixo_ou_rodada6'
  | 'primeira_rodada'
  | 'corpo_a_corpo_mais'
  | 'em_alcance_corpo_a_corpo'
  | 'distancia_mais'
  | 'sopro_e_distancia_mais'
  | 'caso_contrario'

export type Requisito = 'ja_em_corpo_a_corpo' | 'dois_ou_mais_alcancam' | 'pjs_fugindo' | 'dentro_de_1_5m'

export type CelulaIA = string | null | { requer: Requisito; acao: string }

export interface LinhaIA {
  gatilho: Gatilho
  acoes: CelulaIA[]
}

export interface TabelaIA {
  id: string
  nome: string
  colunas: string[]
  linhas: LinhaIA[]
  notas: string[]
}

export const ROTULO_GATILHO: Record<Gatilho, string> = {
  pv_baixo: 'Se PV baixo (≤ 33% dos PV iniciais da luta)',
  pv_baixo_ou_rodada6: 'Se PV baixo ou a partir da 6ª rodada',
  primeira_rodada: 'Na primeira rodada',
  corpo_a_corpo_mais: 'Se ao alcance de corpo a corpo+ (deslocamento + alcance)',
  em_alcance_corpo_a_corpo: 'Se já estiver em alcance de corpo a corpo',
  distancia_mais: 'Se ao alcance à distância+ (deslocamento + alcance normal)',
  sopro_e_distancia_mais: 'Se o sopro estiver pronto e ao alcance à distância+',
  caso_contrario: 'Caso contrário',
}

export const ROTULO_REQUISITO: Record<Requisito, string> = {
  ja_em_corpo_a_corpo: 'Já está em alcance de corpo a corpo?',
  dois_ou_mais_alcancam: 'Dois ou mais conseguem alcançar o mesmo alvo?',
  pjs_fugindo: 'Os PJs estão fugindo?',
  dentro_de_1_5m: 'Está a até 1,5 m (5 pés) do alvo?',
}

const DESENG = 'Desengajar/Disparada, afastar-se'

export const TABELAS_IA: TabelaIA[] = [
  {
    id: 'basica',
    nome: 'Básica (Geral)',
    colunas: ['Geral', 'Especialista corpo a corpo', 'À distância / Conjurador'],
    linhas: [
      { gatilho: 'pv_baixo', acoes: [DESENG, DESENG, DESENG] },
      {
        gatilho: 'corpo_a_corpo_mais',
        acoes: [
          'Mover até o mais próximo, Corpo a corpo',
          'Mover até o mais próximo, Corpo a corpo',
          'Se já estiver em alcance corpo a corpo: Corpo a corpo; senão: Mover para posição ótima, À distância',
        ],
      },
      { gatilho: 'distancia_mais', acoes: ['Mover para posição ótima, À distância', null, 'Mover para posição ótima, À distância'] },
      {
        gatilho: 'caso_contrario',
        acoes: ['Disparada, mover em direção ao alvo', 'Disparada, mover em direção ao alvo', 'Mover para cobertura, Preparar ataque à distância'],
      },
    ],
    notas: [
      'Se o inimigo não tiver ataques no alcance indicado, ignore esse gatilho.',
      'Corpo a corpo: escolha a primeira opção disponível — habilidade recarregável ofensiva (ex.: Sopro), magia/habilidade ofensiva mais poderosa, Ataques Múltiplos, ataque corpo a corpo mais danoso.',
      'À distância: habilidade recarregável ofensiva, magia/habilidade à distância mais poderosa, ataque físico à distância mais poderoso.',
      'Mais próximo: o alvo mais próximo que a criatura consegue alcançar e atacar.',
      'Posição ótima: o mais longe possível dos inimigos, ainda dentro do alcance normal; prefira atingir mais de um alvo e/ou ficar atrás de cobertura.',
      'Desengajar: se tiver magia/habilidade de fuga (ex.: Passo Nebuloso), usa-a no lugar.',
      'Quem se esconde no "Caso contrário" para de fazê-lo (Disparada em direção ao atacante) se for avistado e atacado.',
      'Ações de Covil: na contagem 20 de iniciativa (aleatória, salvo se uma for claramente melhor). Ações Lendárias: a mais poderosa disponível ao fim do turno de cada oponente.',
    ],
  },
  {
    id: 'goblinoides',
    nome: 'Humanoides (Goblinoides)',
    colunas: ['Goblin', 'Kobold', 'Orc', 'Gnoll', 'Hobgoblin', 'Bugbear'],
    linhas: [
      {
        gatilho: 'pv_baixo',
        acoes: [
          'Desengajar, Disparada, afastar-se',
          'Disparada, afastar-se',
          DESENG,
          'Disparada, afastar-se',
          DESENG,
          'Disparada, afastar-se',
        ],
      },
      {
        gatilho: 'corpo_a_corpo_mais',
        acoes: [
          { requer: 'ja_em_corpo_a_corpo', acao: 'Corpo a corpo, Desengajar, Mover para posição ótima' },
          { requer: 'dois_ou_mais_alcancam', acao: 'Mover para cercar em enxame, Corpo a corpo' },
          'Mover, Mover (Agressivo), Corpo a corpo',
          'Mover até o mais próximo, Corpo a corpo (Rampage)',
          'Mover para cercar em enxame, Corpo a corpo (Rampage)',
          'Mover até o mais próximo, Corpo a corpo (Surpresa)',
        ],
      },
      {
        gatilho: 'distancia_mais',
        acoes: [
          'À distância+, Mover para posição ótima, Esconder',
          'Mover para posição ótima/Esconder, À distância',
          null,
          { requer: 'pjs_fugindo', acao: 'À distância contra quem foge' },
          'Mover para posição ótima/Esconder, À distância',
          { requer: 'pjs_fugindo', acao: 'À distância contra quem foge' },
        ],
      },
      {
        gatilho: 'caso_contrario',
        acoes: [
          'Mover para cobertura, Esconder, Preparar ataque à distância',
          'Disparada, mover em direção ao alvo',
          'Mover, Mover (Agressivo), Disparada em direção ao alvo',
          'Disparada, mover em direção ao alvo',
          'Disparada, mover em direção ao alvo',
          'Esconder/Mover para cobertura, Preparar ataque',
        ],
      },
    ],
    notas: [
      'Goblins: o gatilho corpo a corpo+ só vale se já estiverem em alcance de corpo a corpo.',
      'Kobolds: o gatilho corpo a corpo+ só vale se dois ou mais conseguirem alcançar o mesmo alvo.',
      'Hobgoblins: sempre atacam Elfos em preferência a qualquer outro alvo.',
      'Enxame: escolha alvos de modo que pelo menos duas criaturas fiquem sobre cada PJ — não engaje um PJ se for ficar sozinho atacando-o.',
    ],
  },
  {
    id: 'magos',
    nome: 'Humanoides (Magos e Conjuradores)',
    colunas: ['Mago', 'Arquimago', 'Outros conjuradores'],
    linhas: [
      {
        gatilho: 'pv_baixo_ou_rodada6',
        acoes: ['Passo Nebuloso, depois afastar-se', 'Teletransporte para longe', "Magia de 'fuga', depois afastar-se"],
      },
      {
        gatilho: 'primeira_rodada',
        acoes: [
          'Invisibilidade Maior, Mover para posição ótima',
          'Parar o Tempo, Mover para posição ótima',
          "Magia de 'defesa/bônus' de maior nível, Mover para posição ótima",
        ],
      },
      {
        gatilho: 'em_alcance_corpo_a_corpo',
        acoes: [
          'Passo Nebuloso, Raio de Fogo, Mover para posição ótima',
          'Passo Nebuloso, Raio de Fogo, Mover para posição ótima',
          'Passo Nebuloso, Raio de Fogo, Mover para posição ótima',
        ],
      },
      {
        gatilho: 'distancia_mais',
        acoes: [
          'Mover para posição ótima, Cone de Frio/Bola de Fogo/Tempestade de Gelo',
          'Mover para posição ótima, Cone de Frio/Banimento/Relâmpago',
          "Mover para posição ótima, magia de dano/'penalidade' de maior nível",
        ],
      },
      {
        gatilho: 'caso_contrario',
        acoes: [
          'Armadura Arcana (antes do combate?)',
          'Imagem Espelhada (Armadura Arcana/Pele de Pedra/Mente Vazia pré-conjuradas)',
          "Magia de 'defesa/bônus' com duração de pelo menos 1 minuto",
        ],
      },
    ],
    notas: [
      'Reações: sempre usa Escudo Arcano (contra ataques que acertam por menos de 5 acima da CA atual) ou Contramágica (contra magia — não truque — que causaria dano ou impediria a fuga; o Arquimago conjura em nível maior se necessário).',
      'Parar o Tempo: 1d4+1 turnos seguidos. 1º turno: Globo de Invulnerabilidade se (e somente se) o PJ for conjurador. Último turno: Cone de Frio. Turnos extras: Escudo de Fogo (resistência a fogo, salvo se os PJs usaram frio) e Imagem Espelhada se não estiver ativa; move-se para a posição ótima do Cone de Frio.',
    ],
  },
  {
    id: 'bestas',
    nome: 'Bestas e Monstruosidades',
    colunas: ['Besta', 'Monstruosidade'],
    linhas: [
      { gatilho: 'pv_baixo', acoes: ['Disparada, depois afastar-se', 'Disparada, depois afastar-se'] },
      {
        gatilho: 'corpo_a_corpo_mais',
        acoes: ['Mover até o mais próximo, Ataques Múltiplos/Corpo a corpo', 'Mover até o mais próximo, Recarregável/Ataques Múltiplos/Corpo a corpo'],
      },
      { gatilho: 'distancia_mais', acoes: [null, 'Mover para posição ótima, Recarregável/Magia/À distância'] },
      {
        gatilho: 'caso_contrario',
        acoes: ['Se predador: Disparada em direção ao alvo; senão: Esconder/Preparar ataque', 'Disparada, mover em direção ao alvo'],
      },
    ],
    notas: [
      'Bestas usam Investida/Bote ao entrar em corpo a corpo, se tiverem.',
      'Bestas com Táticas de Matilha: escolha alvos de modo que pelo menos duas criaturas fiquem sobre cada PJ — não engaje sozinho.',
    ],
  },
  {
    id: 'mortos_vivos',
    nome: 'Mortos-Vivos, Constructos e Elementais',
    colunas: ['Morto-vivo incorpóreo', 'Morto-vivo corpóreo', 'Vampiro, Lich, Senhor Múmia', 'Constructo, Elemental', 'Gênio, Mephit'],
    linhas: [
      { gatilho: 'pv_baixo', acoes: [null, null, 'Fugir usando magias e habilidades', null, 'Desengajar, mover (voando, para cima/longe)'] },
      {
        gatilho: 'corpo_a_corpo_mais',
        acoes: [
          'Mover até o mais próximo, Recarregável/Corpo a corpo',
          'Mover até o mais próximo, Recarregável/Corpo a corpo',
          'Mover até o vulnerável, Magia/Habilidade',
          'Mover até o mais próximo, Recarregável/Corpo a corpo',
          'Mover até o mais próximo, Recarregável/Corpo a corpo',
        ],
      },
      {
        gatilho: 'distancia_mais',
        acoes: [
          'Mover em direção ao mais próximo, Recarregável/À distância',
          'Mover para posição ótima, Recarregável/À distância',
          'Mover para posição ótima, Magia/Habilidade',
          'Mover em direção ao mais próximo, Recarregável/À distância',
          'Mover em direção ao mais próximo, Recarregável/À distância',
        ],
      },
      {
        gatilho: 'caso_contrario',
        acoes: [
          'Esconder/Preparar ataque',
          'Disparada, mover em direção ao alvo',
          'Magia/habilidade preparatória',
          'Disparada, mover em direção ao alvo',
          'Disparada, mover em direção ao alvo (voando)',
        ],
      },
    ],
    notas: [
      'Mortos-vivos, constructos, gênios e elementais podem agir diferente se houver ordens/vínculos especificados.',
      'Incorpóreos sempre usam a forma incorpórea/amorfa ao se mover.',
      'Mortos-vivos poderosos: "vulnerável" = alvo já enfeitiçado/paralisado ou com o menor teste de resistência de Sabedoria. Magia preparatória = Filhos da Noite, Globo de Invulnerabilidade ou Praga de Insetos. Não esqueça Ações de Covil/Lendárias.',
      'Elementais sempre usam a forma elemental ao se mover.',
    ],
  },
  {
    id: 'gigantes',
    nome: 'Gigantes (incl. Ogros e Trolls)',
    colunas: ['Colina', 'Pedra', 'Gelo', 'Fogo', 'Nuvem', 'Tempestade'],
    linhas: [
      {
        gatilho: 'pv_baixo',
        acoes: [
          'Disparada, afastar-se',
          DESENG,
          null,
          DESENG,
          'Passo Nebuloso, Disparada, afastar-se',
          'Render-se, Negociar',
        ],
      },
      {
        gatilho: 'corpo_a_corpo_mais',
        acoes: [
          'Corpo a corpo+ (Ataques Múltiplos)',
          'Corpo a corpo+ (Ataques Múltiplos)',
          'Corpo a corpo+ contra o mais forte (Ataques Múltiplos)',
          'Corpo a corpo+ contra o mais fraco (Ataques Múltiplos)',
          'Corpo a corpo+ contra o mais fraco (Ataques Múltiplos)',
          'Recarregável/Corpo a corpo+ (Ataques Múltiplos)',
        ],
      },
      {
        gatilho: 'distancia_mais',
        acoes: [
          'À distância+ (Pedra), mover em direção ao alvo',
          'À distância+ (Pedra)',
          'À distância+ (Pedra), mover em direção ao alvo',
          'À distância+ (Pedra), mover em direção ao alvo',
          'Negociar/À distância+ (Pedra)',
          'Negociar/Recarregável/À distância+ (Pedra)',
        ],
      },
      {
        gatilho: 'caso_contrario',
        acoes: [
          'Disparada, mover em direção ao alvo',
          'Esconder/Preparar ataque à distância',
          'Disparada, mover em direção ao alvo',
          'Disparada, mover em direção ao alvo',
          'Negociar/Esperar',
          'Negociar/Recarregável',
        ],
      },
    ],
    notas: [
      'Ogros (usam Azagaia em vez de Pedra) e Trolls (ignoram o gatilho à distância) também usam a coluna Colina.',
      'Nuvem: usa Passo Nebuloso (para trás do alvo) se isso colocar o alvo no alcance corpo a corpo+.',
    ],
  },
  {
    id: 'feericos',
    nome: 'Feéricos e Aberrações',
    colunas: ['Bruxa (Hag)', 'Outro feérico maligno', 'Feérico bom/neutro', 'Olho flutuante', 'Slaad', 'Lula psíquica'],
    linhas: [
      {
        gatilho: 'pv_baixo',
        acoes: [
          'Disparada, afastar-se',
          'Disparada, afastar-se',
          'Disparada, afastar-se',
          'Desengajar/Disparada, mover (voando para cima, longe)',
          'Disparada, afastar-se',
          'Mudança de Plano/Disparada, afastar-se',
        ],
      },
      {
        gatilho: 'corpo_a_corpo_mais',
        acoes: [
          'Corpo a corpo+, Mover para posição ótima',
          'Mover em direção ao mais próximo, Corpo a corpo',
          'Mover para posição ótima, À distância',
          'Mover para posição ótima, À distância',
          'Corpo a corpo+ (Ataques Múltiplos)',
          'Mover, Rajada Mental/Extrair Cérebro/Tentáculo',
        ],
      },
      {
        gatilho: 'distancia_mais',
        acoes: [
          'Mover para posição ótima/Esconder, À distância',
          'Mover em direção ao mais próximo, À distância',
          'Mover para posição ótima/Esconder, À distância',
          'Mover para posição ótima, À distância',
          'Mover em direção ao mais próximo, À distância',
          'Mover para posição ótima, Rajada Mental',
        ],
      },
      {
        gatilho: 'caso_contrario',
        acoes: [
          'Reagrupar, Esconder/Preparar ataque à distância',
          'Disparada, mover em direção ao alvo',
          'Esconder/Mover para cobertura, Preparar ataque',
          'Esconder/Mover para cobertura, Preparar ataque à distância',
          'Esconder/Mover para cobertura, Mudar de forma',
          'Mover, Enviar lacaios/Preparar ataque à distância',
        ],
      },
    ],
    notas: [
      'Feéricos: usam habilidades como Invisibilidade ou Teletransporte para fugir (em vez de Desengajar), atacar com vantagem ou se esconder para emboscar; preferem magias de dano/estado a ataques corpo a corpo ou à distância.',
      'Bruxas em Conciliábulo (3 bruxas) são muito mais poderosas: magias de nível maior usadas agressivamente; tentam ficar a até 9 m (30 pés) umas das outras.',
      'Outro feérico maligno e Lula psíquica: ignore o gatilho de PV baixo a menos que a luta esteja claramente perdida.',
      'Barretes Vermelhos (Redcaps): usam Perseguição Implacável para investir em corpo a corpo.',
      'Olho flutuante: no covil, ignore PV baixo e faça uma Ação de Covil na contagem 20 (role 1d3; role de novo se repetir a do turno anterior). Use um Raio Ocular como Ação Lendária ao fim do turno de cada personagem.',
    ],
  },
  {
    id: 'celestiais',
    nome: 'Celestiais e Corruptores',
    colunas: ['Celestial', 'Demônio', 'Diabo e outros corruptores', 'Yugoloth', 'Rakshasa'],
    linhas: [
      {
        gatilho: 'pv_baixo',
        acoes: [
          'Desengajar (com magias/habilidades se houver), mover (voando, para cima/longe)',
          null,
          'Disparada, mover (voando, para cima) para longe',
          null,
          'Mudança de Plano/Invisibilidade, afastar-se',
        ],
      },
      {
        gatilho: 'corpo_a_corpo_mais',
        acoes: [
          'Investida/Mover até o mais próximo, Recarregável/Corpo a corpo',
          'Mover até o mais próximo, Recarregável/Corpo a corpo',
          'Mover até o mais próximo, Corpo a corpo',
          'Mover até o mais próximo, Recarregável/Ataques Múltiplos',
          { requer: 'dentro_de_1_5m', acao: 'Ataques Múltiplos' },
        ],
      },
      {
        gatilho: 'distancia_mais',
        acoes: [
          'Mover (voando) para posição ótima, Recarregável/À distância',
          'Mover em direção ao mais próximo, Recarregável/À distância',
          'Mover para posição ótima, À distância',
          'Mover para posição ótima, Escuridão/À distância',
          'Mover para posição ótima, Dominar/Enfeitiçar/Sugestão',
        ],
      },
      {
        gatilho: 'caso_contrario',
        acoes: [
          'Mover (voando) em direção ao alvo, usar habilidades de apoio em si ou aliados',
          'Usar habilidade/Preparar ataque, mover em direção ao mais próximo',
          'Disparada, mover em direção ao alvo',
          'Teletransporte, mover em direção ao alvo',
          'Invisibilidade/Imagem Maior, mover em direção ao alvo',
        ],
      },
    ],
    notas: [
      'Celestiais: usam magias/habilidades defensivas antes das ofensivas; sempre atacam primeiro o alvo mais maligno/caótico. Muitos têm Ações Lendárias (ao fim do turno de cada personagem) e Resistência Lendária.',
      'Demônios: muitos têm Invisibilidade, forma incorpórea/névoa ou similar, usada no início do encontro (ou já ativa antes dele).',
    ],
  },
  {
    id: 'limos',
    nome: 'Limos e Plantas',
    colunas: ['Limo', 'Planta'],
    linhas: [
      { gatilho: 'pv_baixo', acoes: ['Disparada, depois afastar-se', null] },
      { gatilho: 'distancia_mais', acoes: [null, 'Somente Blights de Agulha/Vinha: Mover para posição ótima, depois À distância'] },
      {
        gatilho: 'corpo_a_corpo_mais',
        acoes: ['Mover até o mais próximo, depois Engolfar/Pseudópode', 'Mover até o mais próximo, depois Recarregável/Ataques Múltiplos/Corpo a corpo'],
      },
      { gatilho: 'caso_contrario', acoes: ['Esconder/Preparar Engolfar/Pseudópode', 'Esconder/Preparar Ataques Múltiplos/Corpo a corpo'] },
    ],
    notas: [
      'Divisão: limos que se dividem (dano elétrico/cortante) checam PV baixo pelos PV iniciais do novo limo.',
      'Amorfo: todos os limos, exceto o Cubo Gelatinoso, escapam por qualquer fresta típica de caverna/masmorra.',
      'Engolfar: o Cubo Gelatinoso se move de novo durante o Engolfar, então seu corpo a corpo+ é de 9 m (30 pés).',
      'Ocultos: parados, a maioria fica perfeitamente disfarçada (Aparência Falsa — sem teste de Percepção), Transparente (Cubo Gelatinoso) ou no teto (Pudim Negro, Geleia Ocre), exigindo Percepção bem-sucedida para notar.',
      'Nesta tabela, o gatilho à distância+ vem antes do corpo a corpo+ (ordem do livro).',
    ],
  },
  {
    id: 'dragoes',
    nome: 'Dragões',
    colunas: ['Dragão'],
    linhas: [
      { gatilho: 'pv_baixo', acoes: ['Desengajar/Disparada, depois mover (voando, para cima/longe)'] },
      { gatilho: 'sopro_e_distancia_mais', acoes: ['Mover para posição ótima de Sopro, depois Sopro'] },
      { gatilho: 'corpo_a_corpo_mais', acoes: ['Mover até o mais próximo, depois Ataques Múltiplos'] },
      { gatilho: 'caso_contrario', acoes: ['Mover em direção ao mais próximo (voando), depois Preparar Sopro/Ataques Múltiplos'] },
    ],
    notas: [
      'Ações de Covil: no covil, na contagem 20. Cromáticos: role 1d3 (role de novo se repetir a anterior). Metálicos: role 1d2.',
      'Sopro: posição ótima = atinge o máximo de inimigos ficando o mais longe possível (sem provocar ataque de oportunidade). Role a recarga no início do turno do dragão, antes de escolher a ação.',
      'Adultos/Anciões — Presença Aterradora: usar em todos os inimigos no alcance no início de um Ataques Múltiplos.',
      'Adultos/Anciões — Ações Lendárias: a até 3 m (10 pés) de um inimigo, Ataque de Asa ao fim do turno do primeiro personagem e Ataque de Cauda ao fim do turno do outro.',
      'Adultos/Anciões — Resistência Lendária: sempre usar em uma falha até gastar os 3 usos.',
    ],
  },
]

/** Associa o texto livre de `arquetipo_ia` do pacote a uma tabela. */
export function tabelaPorArquetipo(nome: string | undefined): TabelaIA {
  const n = (nome ?? '').toLowerCase()
  const regras: [RegExp, string][] = [
    [/goblin|kobold|orc|gnoll|hobgoblin|bugbear/, 'goblinoides'],
    [/mag|conjur|arquimago/, 'magos'],
    [/best|monstr/, 'bestas'],
    [/morto|construt|element|g[eê]nio|mephit/, 'mortos_vivos'],
    [/gigant|ogro|troll/, 'gigantes'],
    [/fe[ée]ric|aberra|hag|bruxa|slaad/, 'feericos'],
    [/celest|corrupt|dem[oô]n|diab|fiend|yugoloth|rakshasa/, 'celestiais'],
    [/limo|plant|ooze/, 'limos'],
    [/drag/, 'dragoes'],
  ]
  for (const [re, id] of regras) if (re.test(n)) return TABELAS_IA.find((t) => t.id === id)!
  return TABELAS_IA[0]
}

/** Escolhe a coluna inicial por nome da criatura (ex.: "Goblin Arqueiro" → coluna Goblin). */
export function colunaPorNome(tabela: TabelaIA, nomeCriatura: string): number {
  const n = nomeCriatura.toLowerCase()
  const idx = tabela.colunas.findIndex((c) => n.includes(c.toLowerCase().split(/[ (]/)[0]))
  return idx >= 0 ? idx : 0
}
