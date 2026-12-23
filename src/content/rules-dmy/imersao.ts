/**
 * Tabela de Imersão básica (1d6) e as 6 Tabelas Estendidas completas do DM Yourself (pp. 47–50, 64).
 */

export type SentidoId = 1 | 2 | 3 | 4 | 5 | 6

export interface SentidoBasico {
  id: SentidoId
  nome: string
  exemplos: string
}

export const IMERSAO_BASICA: readonly SentidoBasico[] = [
  { id: 1, nome: 'Olfato', exemplos: 'Local (musgo, podridão, ferrugem, umidade, comida, incenso) ou pessoal (sangue, odor corporal).' },
  { id: 2, nome: 'Som', exemplos: 'Local (respingos, rangidos, latidos) ou ação (espadas se chocando, respiração pesada).' },
  { id: 3, nome: 'Visão', exemplos: 'Característica visível marcante ou incomum do ambiente, NPC ou inimigo.' },
  { id: 4, nome: 'Tato/Pele', exemplos: 'Tocar madeira, pedra, metal etc. Chuva, suor, sangue no rosto, teias no cabelo.' },
  { id: 5, nome: 'Social', exemplos: 'Fala, expressão facial ou gesto seu, do acompanhante, NPC ou inimigo.' },
  { id: 6, nome: 'Sexto Sentido / Atmosfera / Memória', exemplos: 'Intuição, temperatura, atmosfera, memória, humor ou emoção.' },
] as const

// 1: Olfato (d6 linha × d6 coluna; intensidade opcional 1d10)
export const TABELA_OLFATO: readonly (readonly string[])[] = [
  ['Ácido', 'Velas / queimado', 'Fungo', 'Musgo', 'Carne podre', 'Pedra'],
  ['Álcool', 'Cozinha / comida', 'Grama / feno', 'Óleo', 'Ferrugem', 'Enxofre'],
  ['Amônia', 'Umidade / decomposição', 'Incenso', 'Livros velhos / papel', 'Fumaça', 'Suor'],
  ['Cera de abelha', 'Excremento', 'Couro', 'Ozônio / sal', 'Terra', 'Urina'],
  ['Sangue', 'Peixe', 'Esterco', 'Petricor / poeira', 'Leite azedo', 'Pelo molhado'],
  ['Hálito', 'Flores / pétalas', 'Metal', 'Resina / pinho', 'Especiaria', 'Madeira'],
] as const

// 2: Som (d8 linha × d6 coluna; volume/distância opcional 1d10)
export const TABELA_SOM_ASSENTAMENTO: readonly (readonly string[])[] = [
  ['Batidas', 'Cortando', 'Risadinhas', 'Pancadas fortes', 'Estilhaçando', 'Conversa'],
  ['Latidos', 'Tilintar metálico', 'Ranger / moer', 'Chocalho', 'Gritos', 'Vendedores'],
  ['Pedindo esmola', 'Cacarejo', 'Rosnado', 'Estrondo surdo', 'Silêncio', 'Carroça'],
  ['Sino(s)', 'Queda / estrondo', 'Marteladas', 'Fricção / farfalhar', 'Cantoria', 'Água correndo'],
  ['Canto de pássaros', 'Escavando', 'Cavalos', 'Serrando', 'Quebrando', 'Sussurros'],
  ['Borbulhando', 'Pingando', 'Risada', 'Raspando', 'Respingos', 'Assobio'],
  ['Grasnar de corvo', 'Fogo', 'Murmúrio', 'Arranhando', 'Guincho', 'Vento soprando'],
  ['Crianças', 'Passos', 'Música', 'Grito agudo', 'Chilro', 'Latido agudo'],
] as const

export const TABELA_SOM_SUBTERRANEO: readonly (readonly string[])[] = [
  ['Batidas', 'Triturando', 'Ranger / moer', 'Murmúrio', 'Grito estridente', 'Toc-toc'],
  ['Sino(s)', 'Escavando', 'Rosnado', 'Chocalho', 'Suspiro', 'Lamento'],
  ['Estrondo!', 'Arrastando', 'Marteladas', 'Estrondo surdo', 'Silêncio', 'Água correndo'],
  ['Respiração', 'Pingando', 'Batimento cardíaco', 'Farfalhar', 'Patas rápidas', 'Choramingo'],
  ['Borbulhando', 'Eco', 'Silvo', 'Raspando', 'Respingos', 'Sussurros'],
  ['Cântico', 'Fogo', 'Uivo', 'Arranhando', 'Estalando / rachando', 'Assobio'],
  ['Tilintar metálico', 'Passos', 'Risada', 'Grito agudo', 'Guincho', 'Vento soprando'],
  ['Queda / estrondo', 'Risadinhas', 'Gemido', 'Gritos', 'Conversa', 'Latido agudo'],
] as const

// 3: Visão (2× d20 para ambiente, ou d10 × d6 para Inimigo/NPC)
export const TABELA_VISAO_COISA: readonly string[] = [
  'Belo...',
  'De cor vibrante...',
  'Quebrado...',
  'Trabalhado / artesanal...',
  'Decorado...',
  'Nojento...',
  'Comestível...',
  'Esquecido, descartado...',
  'Frágil...',
  'Horripilante...',
  'Líquido...',
  'Natural...',
  'Estranho, fora do lugar...',
  'Refletido...',
  'Redondo...',
  'Sombra...',
  'Brilhante, cintilante...',
  'Minúsculo...',
  'Valioso...',
  'Escrito ou esculpido...',
] as const

export const TABELA_VISAO_MODO: readonly string[] = [
  '...acima de você',
  '...quase escondido da vista',
  '...e isso o preocupa',
  '...e então desaparece',
  '...e você o deseja',
  '...clara e vividamente',
  '...posicionado de forma chamativa',
  '...empoeirado e desbotado pelo tempo',
  '...pelo canto do olho',
  '...no escuro',
  '...ao longe',
  '...nas sombras',
  '...por perto, talvez ao alcance',
  '...no chão',
  '...bem à sua frente',
  '...estranhamente iluminado',
  '...que anima você',
  '...que entristece você',
  '...que desperta uma memória',
  '...através de uma fresta',
] as const

export const CABECALHO_VISAO_NPC: readonly string[] = [
  'Olhos',
  'Nariz',
  'Orelhas / Cabelo',
  'Boca / Mandíbula',
  'Rosto',
  'Corpo',
] as const

export const TABELA_VISAO_NPC: readonly (readonly string[])[] = [
  ['Brilhantes', 'Torto', 'Careca', 'Barba', 'Piercings (orelha/nariz)', 'Ombros largos'],
  ['Próximos demais', 'Largo', 'Sem uma orelha', 'Boca grande', 'Bochechas cheias', 'Flácido'],
  ['Turvos / nublados', 'Arrebitado', 'Orelhas grandes', 'Dentes grandes', 'Sardento', 'Peludo'],
  ['Frios', 'Achatado', 'Cabelo comprido', 'Sem queixo', 'Maçãs do rosto altas', 'Magro e fibroso'],
  ['Fundos', 'Adunco', 'Cabelo trançado', 'Queixo grande', 'Marcas de bexiga', 'Sem um braço'],
  ['Encapuzados / semicerrados', 'Comprido', 'Orelhas pontudas', 'Dentes faltando', 'Cicatrizes', 'Musculoso'],
  ['Preguiçosos', 'Faltando', 'Orelhas salientes', 'Prognatismo superior', 'Pele lisa', 'Vestimenta estranha'],
  ['Um faltando', 'Redondo', 'Cabelo curto', 'Queixo caído', 'Com manchas / espinhas', 'Baixo'],
  ['Desconfiados', 'Com cicatriz', 'Orelhas pequenas', 'Barba por fazer', 'Suado', 'Alto'],
  ['Lacrimejantes', 'Fino', 'Cabelo ralo', 'Prognatismo inferior', 'Tatuado', 'Magro e ossudo'],
] as const

// 4: Tato/Pele (d10 onde, d10 × d4 textura, d6 parte do corpo)
export const TABELA_TATO_ONDE: readonly string[] = [
  'Você mesmo',
  'Acompanhante',
  'Inimigo / NPC',
  'Inimigo / NPC',
  'Ambiente',
  'Ambiente',
  'Ambiente',
  'Ambiente',
  'Ambiente',
  'Ambiente',
] as const

export const TABELA_TATO_TEXTURA: readonly (readonly string[])[] = [
  ['Hálito / ar', 'Flexível', 'Irregular / encaroçado', 'Liso'],
  ['Acidentado / cheio de calombos', 'Fofo', 'Metal', 'Macio'],
  ['Áspero / grosso', 'Peludo', 'Rugoso', 'Sólido'],
  ['Frio', 'Felpudo', 'Arranhando', 'Esponjoso'],
  ['Curvo', 'Granuloso', 'Afiado', 'Mole / fofo'],
  ['Úmido', 'Arenoso', 'Sedoso', 'Pegajoso'],
  ['Denso', 'Pelo / cabelo', 'Pele', 'Pedra'],
  ['Entalhado', 'Duro', 'Escorregadio / oleoso', 'Viscoso'],
  ['Fibroso', 'Couro', 'Gosmento', 'Quente'],
  ['Firme', 'Líquido', 'Escorregadio', 'Madeira'],
] as const

export const TABELA_TATO_PARTE = (d6: number): string => {
  if (d6 <= 3) return 'Mão'
  if (d6 === 4) return 'Braço'
  if (d6 === 5) return 'Costas'
  return 'Rosto'
}

// 5: Social (3× d6 + d6 fala OU d6×d6 gesto)
export const TABELA_SOCIAL_DE: readonly string[] = ['Você', 'Você', 'Acompanhante', 'Acompanhante', 'Inimigo / NPC', 'Inimigo / NPC'] as const
export const TABELA_SOCIAL_PARA: readonly string[] = ['Você', 'Você', 'Acompanhante', 'Acompanhante', 'Inimigo / NPC', 'Inimigo / NPC'] as const
export const TABELA_SOCIAL_COMUNICACAO: readonly string[] = [
  'Fala (normal)',
  'Fala (sussurro)',
  'Fala (grito)',
  'Expressão / gesto',
  'Expressão / gesto',
  'Expressão / gesto',
] as const
export const TABELA_SOCIAL_FALA: readonly string[] = ['Xingamento', 'Pergunta', 'Ordem', 'Ameaça', 'Barganha / acordo', 'Conversa fiada'] as const
export const TABELA_SOCIAL_GESTO: readonly (readonly string[])[] = [
  ['Raiva', 'Nojo', 'Toca aqui (high five)', 'Cutucão', 'Balançar a cabeça', 'Joinha'],
  ['Morder o lábio', 'Mão no rosto (facepalm)', 'Risada', 'Erguer sobrancelhas', 'Shhh!', 'Mostrar a língua'],
  ['Aplauso', 'Medo', 'Aceno positivo', 'Rugido', 'Dar de ombros', 'Espere'],
  ['Punho cerrado', 'Cumprimento de punhos', 'Gesto obsceno', 'Revirar os olhos', 'Sorriso', 'Acenar'],
  ['Desprezo', 'Vem cá', 'Pensativo', 'Triste', 'Surpresa', 'Assobio'],
  ['Gesto de degola', 'Mão no coração', 'Apontar', 'Carranca', 'Concentrado', 'Piscadela'],
] as const

// 6: Sexto Sentido / Atmosfera / Memória (d6 linha × d4 coluna)
export const TABELA_SENTIDO: readonly (readonly string[])[] = [
  ['Raiva', 'Tontura / vertigem', 'Coração disparado / pânico', 'Memória de: Infância'],
  ['Sensação de estar sendo observado', 'Euforia', 'Horror', 'Memória de: 5 anos atrás'],
  ['Calma', 'Calor / frio extremo', 'Hiperatenção', 'Memória de: Ano passado'],
  ['Claustrofobia', 'Medo', 'Perda de equilíbrio', 'Memória de: Semana passada'],
  ['Confusão / ansiedade', 'Sombriedade / melancolia', 'Lucidez', 'Memória de: Acompanhante'],
  ['Déjà vu', 'Arrepios', 'Opressão', 'Memória de: Canção / piada'],
] as const
