/**
 * Gera os ícones da PWA, o mapa fictício ("A Cripta do Moleiro"),
 * o pacote em test-package/ e o ZIP demonstrativo em public/demo/cripta_moleiro.zip.
 * Uso: node scripts/gerar-pacote-teste.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Resvg } from '@resvg/resvg-js'
import { zipSync, strToU8 } from 'fflate'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

function ensureDir(p) {
  fs.mkdirSync(p, { recursive: true })
}

function renderPng(svg, width) {
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: width } })
  return resvg.render().asPng()
}

// 1. Ícones da PWA (escudo âmbar + d20 geométrico sobre obsidiana)
const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="108" fill="#0f1115"/>
  <rect x="24" y="24" width="464" height="464" rx="88" fill="#171a21" stroke="#2a303d" stroke-width="6"/>
  <path d="M256 76 L408 136 L392 292 C384 358 326 410 256 440 C186 410 128 358 120 292 L104 136 Z"
        fill="#1f242e" stroke="#d4a259" stroke-width="14" stroke-linejoin="round"/>
  <polygon points="256,144 350,198 350,304 256,358 162,304 162,198"
           fill="#141820" stroke="#d4a259" stroke-width="8" stroke-linejoin="round"/>
  <polyline points="256,144 256,214 162,198" fill="none" stroke="#d4a259" stroke-width="5" opacity="0.8"/>
  <polyline points="256,214 350,198" fill="none" stroke="#d4a259" stroke-width="5" opacity="0.8"/>
  <polygon points="256,214 322,296 190,296" fill="none" stroke="#d4a259" stroke-width="6" stroke-linejoin="round"/>
  <line x1="162" y1="304" x2="190" y2="296" stroke="#d4a259" stroke-width="5" opacity="0.8"/>
  <line x1="350" y1="304" x2="322" y2="296" stroke="#d4a259" stroke-width="5" opacity="0.8"/>
  <line x1="256" y1="358" x2="190" y2="296" stroke="#d4a259" stroke-width="5" opacity="0.8"/>
  <line x1="256" y1="358" x2="322" y2="296" stroke="#d4a259" stroke-width="5" opacity="0.8"/>
  <circle cx="256" cy="264" r="10" fill="#e8e4dc"/>
</svg>`

ensureDir(path.join(root, 'public'))
fs.writeFileSync(path.join(root, 'public/favicon.svg'), iconSvg)
fs.writeFileSync(path.join(root, 'public/icon-192.png'), renderPng(iconSvg, 192))
fs.writeFileSync(path.join(root, 'public/icon-512.png'), renderPng(iconSvg, 512))

// 2. Mapa tático fictício 1200×900 — SOMENTE números neutros (1, 2, 3, 4), sem títulos spoilers!
const gridLines = []
for (let x = 0; x <= 1200; x += 40) {
  gridLines.push(`<line x1="${x}" y1="0" x2="${x}" y2="900" stroke="#221f1a" stroke-width="1"/>`)
}
for (let y = 0; y <= 900; y += 40) {
  gridLines.push(`<line x1="0" y1="${y}" x2="1200" y2="${y}" stroke="#221f1a" stroke-width="1"/>`)
}

const mapSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900">
  <defs>
    <pattern id="rock" width="16" height="16" patternUnits="userSpaceOnUse">
      <rect width="16" height="16" fill="#12100d"/>
      <path d="M0 16 L16 0 M-4 4 L4 -4 M12 20 L20 12" stroke="#1b1813" stroke-width="1"/>
    </pattern>
  </defs>

  <!-- Fundo rochoso -->
  <rect width="1200" height="900" fill="url(#rock)"/>
  <g opacity="0.6">${gridLines.join('')}</g>

  <!-- Área 1 (Sul-Oeste) — entrada -->
  <rect x="140" y="540" width="280" height="240" rx="4" fill="#2a2620" stroke="#d4c9b2" stroke-width="7"/>
  <!-- Escada de entrada + seta sutil -->
  <g stroke="#9b8d75" stroke-width="3">
    <line x1="170" y1="740" x2="250" y2="740"/>
    <line x1="170" y1="726" x2="250" y2="726"/>
    <line x1="170" y1="712" x2="250" y2="712"/>
    <line x1="170" y1="698" x2="250" y2="698"/>
  </g>
  <polygon points="210,672 198,690 222,690" fill="#dca44c" opacity="0.9"/>
  <!-- Mesa simples -->
  <rect x="315" y="655" width="75" height="45" rx="3" fill="#463a2b" stroke="#b09c7e" stroke-width="2.5"/>

  <!-- Corredor 1 -> 2 -->
  <rect x="240" y="460" width="80" height="84" fill="#2a2620"/>
  <line x1="240" y1="460" x2="240" y2="540" stroke="#d4c9b2" stroke-width="7"/>
  <line x1="320" y1="460" x2="320" y2="540" stroke="#d4c9b2" stroke-width="7"/>
  <!-- Porta de madeira -->
  <rect x="246" y="534" width="68" height="12" fill="#8c5c32" stroke="#dca44c" stroke-width="2"/>

  <!-- Área 2 (Centro-Oeste) -->
  <rect x="160" y="280" width="240" height="184" rx="4" fill="#2a2620" stroke="#d4c9b2" stroke-width="7"/>
  <!-- Canais d'água sutis -->
  <rect x="172" y="340" width="24" height="64" fill="#243a4f" stroke="#5c82a6" stroke-width="1.5"/>
  <rect x="172" y="408" width="24" height="44" fill="#243a4f" stroke="#5c82a6" stroke-width="1.5"/>
  <!-- Comporta na parede norte (visualmente discreta) -->
  <rect x="248" y="274" width="64" height="12" fill="#524839" stroke="#8f7f67" stroke-width="1.5"/>

  <!-- Passagem discreta 2 -> 4 (coberta pela névoa inicialmente) -->
  <rect x="252" y="200" width="56" height="80" fill="#201d18"/>
  <line x1="252" y1="200" x2="252" y2="278" stroke="#8c806d" stroke-width="4" stroke-dasharray="10 6"/>
  <line x1="308" y1="200" x2="308" y2="278" stroke="#8c806d" stroke-width="4" stroke-dasharray="10 6"/>
  <text x="280" y="246" text-anchor="middle" fill="#b0a695" font-family="sans-serif" font-size="20" font-weight="bold">S</text>

  <!-- Área 4 (Norte) -->
  <rect x="180" y="60" width="240" height="140" rx="4" fill="#2a2620" stroke="#d4c9b2" stroke-width="7"/>
  <!-- Baú -->
  <rect x="275" y="84" width="50" height="28" rx="3" fill="#4f402d" stroke="#dca44c" stroke-width="2.5"/>
  <line x1="275" y1="98" x2="325" y2="98" stroke="#dca44c" stroke-width="2"/>

  <!-- Corredor 2 -> 3 -->
  <rect x="400" y="336" width="160" height="80" fill="#2a2620"/>
  <line x1="400" y1="336" x2="560" y2="336" stroke="#d4c9b2" stroke-width="7"/>
  <line x1="400" y1="416" x2="560" y2="416" stroke="#d4c9b2" stroke-width="7"/>
  <!-- Porta pesada de pedra -->
  <rect x="554" y="344" width="14" height="64" fill="#6d685f" stroke="#f2ece1" stroke-width="2"/>

  <!-- Área 3 (Leste — 9m x 6m) -->
  <rect x="564" y="220" width="440" height="320" rx="4" fill="#2a2620" stroke="#d4c9b2" stroke-width="7"/>
  <!-- Duas mós de pedra circulares ao centro -->
  <circle cx="724" cy="360" r="36" fill="#413c34" stroke="#aba08e" stroke-width="3"/>
  <circle cx="724" cy="360" r="9" fill="#1e1b17"/>
  <circle cx="844" cy="400" r="36" fill="#413c34" stroke="#aba08e" stroke-width="3"/>
  <circle cx="844" cy="400" r="9" fill="#1e1b17"/>
  <!-- Pilha de sacos na parede sul -->
  <rect x="640" y="502" width="42" height="24" rx="10" fill="#544839" stroke="#9e8f77" stroke-width="2"/>
  <rect x="688" y="502" width="42" height="24" rx="10" fill="#544839" stroke="#9e8f77" stroke-width="2"/>
  <rect x="664" y="486" width="44" height="22" rx="10" fill="#615442" stroke="#b0a084" stroke-width="2"/>

  <!-- Aberturas limpas nas paredes dos corredores -->
  <rect x="244" y="456" width="72" height="14" fill="#2a2620"/>
  <rect x="244" y="534" width="72" height="6" fill="#8c5c32"/>
  <rect x="396" y="340" width="12" height="72" fill="#2a2620"/>
  <rect x="556" y="340" width="14" height="72" fill="#6d685f"/>
  <rect x="256" y="196" width="48" height="12" fill="#201d18"/>

  <!-- Numeração neutra -->
  <g font-family="Georgia, serif" font-weight="bold" text-anchor="middle">
    <circle cx="280" cy="602" r="28" fill="#171512" stroke="#dca44c" stroke-width="3"/>
    <text x="280" y="612" fill="#f2ece1" font-size="30">1</text>

    <circle cx="280" cy="376" r="28" fill="#171512" stroke="#dca44c" stroke-width="3"/>
    <text x="280" y="386" fill="#f2ece1" font-size="30">2</text>

    <circle cx="916" cy="296" r="28" fill="#171512" stroke="#dca44c" stroke-width="3"/>
    <text x="916" y="306" fill="#f2ece1" font-size="30">3</text>

    <circle cx="364" cy="134" r="28" fill="#171512" stroke="#dca44c" stroke-width="3"/>
    <text x="364" y="144" fill="#f2ece1" font-size="30">4</text>
  </g>

  <!-- Rosa dos ventos discreta -->
  <g transform="translate(1096, 110)">
    <circle r="40" fill="#171512" stroke="#52483c" stroke-width="2"/>
    <polygon points="0,-28 7,0 0,-6 -7,0" fill="#dca44c"/>
    <polygon points="0,28 7,0 0,6 -7,0" fill="#6d6558"/>
    <text y="-32" dy="-12" text-anchor="middle" fill="#dca44c" font-family="sans-serif" font-size="16" font-weight="bold">N</text>
  </g>

  <!-- Escala -->
  <g transform="translate(880, 820)">
    <line x1="0" y1="0" x2="200" y2="0" stroke="#b0a695" stroke-width="3"/>
    <line x1="0" y1="-8" x2="0" y2="8" stroke="#b0a695" stroke-width="3"/>
    <line x1="100" y1="-5" x2="100" y2="5" stroke="#b0a695" stroke-width="2"/>
    <line x1="200" y1="-8" x2="200" y2="8" stroke="#b0a695" stroke-width="3"/>
    <text x="100" y="24" text-anchor="middle" fill="#b0a695" font-family="sans-serif" font-size="15">1 quadrado ≈ 1,5 m (5 pés)</text>
  </g>
</svg>`

const mapPng = renderPng(mapSvg, 1200)

// 3. Pacote JSON fictício ("A Cripta do Moleiro") seguindo estritamente o Schema 1.0
const pacote = {
  schema_version: '1.0',
  campanha_id: 'cripta_moleiro',
  campanha_nome: 'A Cripta do Moleiro (Teste)',
  capitulo_id: 'cap_01',
  capitulo_nome: 'Subsolo do Moinho Velho',
  tipo_regiao: 'masmorra',
  cartao_inicial_id: 'area_01',
  mapas: [
    {
      mapa_id: 'mapa_01',
      nome: 'Subsolo do Moinho',
      imagem_arquivo: 'mapas/cripta_moleiro.png',
      fog_inicial_ativa: true,
      ponto_inicial: { x: 0.233, y: 0.733, raio: 0.135 },
    },
  ],
  tabela_encontros_dado: '1d8',
  tabela_encontros: [
    { faixa: '1-3', descricao: '2 Rato-Goblins patrulhando os corredores em busca de restos de grãos.' },
    { faixa: '4-5', descricao: 'Som metálico distante: uma comporta se fecha com estrondo; nada aparece agora.' },
    { faixa: '6-7', descricao: '1d3 Rato-Goblins espiam das sombras atrás das pedras (Início de Encontro).' },
    { faixa: '8', descricao: 'Um tremor curto derruba poeira de farinha do teto; visibilidade reduzida por 1 minuto.' },
  ],
  miniaturas_capitulo: [
    {
      criatura: 'Rato-Goblin Saqueador',
      max_simultaneo: 3,
      tamanho_base: 'Pequeno',
      spoiler_oculto: false,
    },
    {
      criatura: 'Golem de Farinha e Pedra',
      max_simultaneo: 1,
      tamanho_base: 'Grande',
      spoiler_oculto: true,
    },
  ],
  cartoes: [
    {
      id: 'area_01',
      tipo: 'sala',
      titulo_neutro: 'Área 1',
      titulo_original_oculto: "Vestíbulo da Roda D'Água",
      mapa_id: 'mapa_01',
      posicao_mapa: { x: 0.233, y: 0.733, raio: 0.135 },
      texto_caixa_visivel:
        'A escada de madeira úmida desce para uma câmara quadrada de pedra escura, tomada pelo cheiro de trigo fermentado e água parada. À sua direita, uma mesa tombada segura um caderno encharcado. Perto do primeiro degrau, um jovem de avental empoeirado encolhe-se com uma lanterna fraca. Ao norte, uma porta de madeira fechada dá para um corredor.',
      saidas_visiveis: [
        { rotulo: 'Porta de madeira úmida ao norte', destino_id: 'area_02' },
        { rotulo: 'Conversar com o jovem perto da escada', destino_id: 'npc_01' },
      ],
      saidas_ocultas: [],
      blocos_mascarados: [
        {
          id: 'mask_a1_caderno',
          tipo: 'elemento_visivel',
          rotulo: 'Ao examinar o caderno molhado na mesa',
          condicao: null,
          conteudo:
            'As últimas anotações do moleiro mencionam três sacos de prata escondidos "além da comporta antiga", mas a tinta da segunda página borrou com a umidade.',
        },
        {
          id: 'mask_a1_detalhes',
          tipo: 'segredo_neutro',
          rotulo: 'Detalhes ocultos da sala',
          condicao: null,
          conteudo:
            'Esta sala é segura. Não há armadilhas, passagens secretas nem inimigos escondidos aqui. Você pode descansar brevemente se mantiver a porta fechada.',
        },
      ],
      testes_silenciosos: [],
    },
    {
      id: 'npc_01',
      tipo: 'npc',
      titulo_neutro: 'Viajante 1',
      titulo_original_oculto: 'Bram, o Aprendiz de Moleiro',
      mapa_id: 'mapa_01',
      posicao_mapa: { x: 0.19, y: 0.75, raio: 0.10 },
      texto_caixa_visivel:
        'O jovem ergue a lanterna trêmula e segura um rolo de massa como se fosse uma clava. Seus olhos correm constantemente para a porta de madeira ao norte.',
      saidas_visiveis: [{ rotulo: 'Voltar para a Área 1', destino_id: 'area_01' }],
      saidas_ocultas: [],
      blocos_mascarados: [
        {
          id: 'mask_npc_moinho',
          tipo: 'npc_topico',
          topico: 'Sobre o moinho',
          rotulo: 'Sobre o moinho',
          condicao: null,
          conteudo:
            '"Meu mestre desceu ontem à noite para checar a roda d\'água e não voltou. Ele sempre tranca o baú de contas lá embaixo, mas nunca deixa a comporta norte aberta."',
        },
        {
          id: 'mask_npc_rumores',
          tipo: 'npc_topico',
          topico: 'Rumores locais',
          rotulo: 'Rumores locais',
          condicao: null,
          conteudo:
            '"Dizem na vila que o subsolo foi erguido sobre um celeiro antigo. Duas noites atrás, o taverneiro jurou ver pegadas pequenas saindo do bueiro junto ao riacho."',
        },
        {
          id: 'mask_npc_ruidos',
          tipo: 'npc_topico',
          topico: 'Sobre os ruídos no subsolo',
          rotulo: 'Sobre os ruídos no subsolo',
          condicao: null,
          conteudo:
            '"Ouvi risadinhas agudas e pedras batendo atrás da porta pesada. Também senti um piso solto no corredor logo depois daqui — quase caí de rosto."',
        },
        {
          id: 'mask_npc_intuicao',
          tipo: 'segredo_neutro',
          rotulo: 'Resolução após decisão',
          condicao: null,
          conteudo:
            'Ele está assustado, mas esconde algo menor: não contou à vila que ouviu o mestre murmurar uma palavra de comando ("ALVO-TRIGO") diante da comporta de bronze.',
        },
      ],
      testes_silenciosos: [
        {
          id: 'teste_npc_intuicao',
          pericia: 'Intuição',
          cd: 13,
          revela_mascara_id: 'mask_npc_intuicao',
        },
      ],
    },
    {
      id: 'area_02',
      tipo: 'sala',
      titulo_neutro: 'Área 2',
      titulo_original_oculto: 'Corredor dos Sifões',
      mapa_id: 'mapa_01',
      posicao_mapa: { x: 0.233, y: 0.413, raio: 0.115 },
      texto_caixa_visivel:
        'Um salão baixo cortado por dois canais de água escura junto à parede oeste. O piso está coberto por uma película fina de farinha úmida. Ao norte há uma comporta de bronze embutida na alvenaria; a leste, um corredor curto termina em uma porta pesada de pedra.',
      saidas_visiveis: [
        { rotulo: 'Voltar para a Área 1', destino_id: 'area_01' },
        { rotulo: 'Porta pesada de pedra a leste', destino_id: 'area_03' },
      ],
      saidas_ocultas: [
        {
          rotulo: 'Passagem secreta atrás da comporta ao norte',
          destino_id: 'area_04',
          revelada_por_mascara_id: 'mask_a2_porta',
        },
      ],
      blocos_mascarados: [
        {
          id: 'mask_a2_armadilha',
          tipo: 'segredo_neutro',
          rotulo: 'Detalhes ocultos da sala',
          condicao: null,
          conteudo:
            'Armadilha! Uma placa frouxa no centro do piso abre um alçapão raso cheio de grãos molhados (teste de Destreza CD 12 ou cai e sofre 1d6 de dano contundente e fica caído).',
        },
        {
          id: 'mask_a2_porta',
          tipo: 'segredo_neutro',
          rotulo: 'Detalhes ocultos da sala',
          condicao: null,
          conteudo:
            'Porta secreta encontrada! Ao girar o volante da comporta de bronze para a esquerda, o painel inteiro desliza revelando um corredor estreito para o norte (saída para a Área 4 liberada).',
        },
        {
          id: 'mask_a2_ouvir',
          tipo: 'segredo_neutro',
          rotulo: 'Resolução após decisão',
          condicao: null,
          conteudo:
            'Atrás da porta de pedra a leste ecoam vozes esganiçadas discutindo por causa de um queijo duro e o clique de pequenas pedras de estilingue.',
        },
        {
          id: 'mask_a2_geral',
          tipo: 'segredo_neutro',
          rotulo: 'Resolução após decisão',
          condicao: null,
          conteudo:
            'Se você atravessou o corredor diretamente sem checar o chão, aciona o alçapão central (Dex CD 12, 1d6 de dano). Se seguiu pela borda dos canais, cruza em segurança.',
        },
      ],
      testes_silenciosos: [
        {
          id: 'teste_a2_armadilha',
          pericia: 'Percepção',
          cd: 14,
          revela_mascara_id: 'mask_a2_armadilha',
        },
        {
          id: 'teste_a2_porta',
          pericia: 'Investigação',
          cd: 15,
          revela_mascara_id: 'mask_a2_porta',
        },
        {
          id: 'teste_a2_ouvir',
          pericia: 'Ouvir',
          cd: 15,
          revela_mascara_id: 'mask_a2_ouvir',
        },
      ],
    },
    {
      id: 'area_03',
      tipo: 'sala',
      titulo_neutro: 'Área 3',
      titulo_original_oculto: 'Salão das Mós',
      mapa_id: 'mapa_01',
      posicao_mapa: { x: 0.653, y: 0.422, raio: 0.20 },
      texto_caixa_visivel:
        'A porta de pedra range ao abrir, revelando uma câmara ampla. Duas enormes mós circulares ocupam o centro, e sacos de farinha rasgados empilham-se contra a parede sul. Uma névoa branca de pó paira sob o teto baixo.',
      saidas_visiveis: [{ rotulo: 'Porta pesada de pedra a oeste', destino_id: 'area_02' }],
      saidas_ocultas: [],
      blocos_mascarados: [
        {
          id: 'mask_a3_noite',
          tipo: 'condicional',
          rotulo: 'Somente se for noite',
          condicao: 'Noite',
          conteudo:
            'Durante a noite, as criaturas estão ainda mais agitadas pela luz da lua que entra pelo duto de ventilação. Um deles segura um apito de lata que pode alertar o resto do moinho.',
        },
        {
          id: 'mask_a3_resolucao',
          tipo: 'segredo_neutro',
          rotulo: 'Resolução após decisão',
          condicao: null,
          conteudo:
            'Três Rato-Goblins Saqueadores usam as mós como cobertura e defendem seu esconderijo de mantimentos. Após o combate, há 24 po e uma adaga prateada simples entre os sacos rasgados.',
        },
      ],
      testes_silenciosos: [],
      combate: {
        tem_encontro: true,
        montagem_mesa:
          'Sala 9m × 6m, duas mós de pedra de 1,5m ao centro (meia cobertura), pilhas de sacos de farinha junto à parede sul, porta de pedra a oeste.',
        inimigos: [
          {
            nome: 'Rato-Goblin Saqueador',
            quantidade: 3,
            pv_original: 7,
            ca: 14,
            dano_medio: '4 (1d6+1)',
            arquetipo_ia: 'Goblinoides',
            resumo_tatico: 'Atiram pedras de estilingue atrás das mós; fogem com 2 PV ou menos.',
            stat_block_completo:
              'Rato-Goblin Saqueador (Humanoide Pequeno, CN) | CA 14 | PV 7 (2d6) | Desl. 9m | FOR 8 DES 14 CON 10 INT 9 SAB 10 CAR 8 | Furtividade +4 | Adaga enferrujada: +4 para acertar, alcance 1,5m, 4 (1d4+2) perfurante | Estilingue: +4 para acertar, alcance 9/36m, 4 (1d6+1) contundente | Ardil Rápido: Desengajar ou Esconder como ação bônus.',
          },
        ],
      },
    },
    {
      id: 'area_04',
      tipo: 'sala',
      titulo_neutro: 'Área 4',
      titulo_original_oculto: 'Cofre Subterrâneo do Moleiro',
      mapa_id: 'mapa_01',
      posicao_mapa: { x: 0.250, y: 0.144, raio: 0.11 },
      texto_caixa_visivel:
        'A passagem oculta leva a uma abóbada seca e silenciosa. Ao fundo há um baú de ferro chumbado ao piso. Flanqueando o baú, uma massa alta e esbranquiçada permanece imóvel sob um manto de estopa.',
      saidas_visiveis: [{ rotulo: 'Passagem estreita ao sul (Área 2)', destino_id: 'area_02' }],
      saidas_ocultas: [],
      blocos_mascarados: [
        {
          id: 'mask_a4_bau',
          tipo: 'elemento_visivel',
          rotulo: 'Ao examinar o baú de ferro chumbado',
          condicao: null,
          conteudo:
            'Dentro do baú estão os três sacos de prata prometidos nas anotações (90 pp), duas poções de cura simples e uma carta lacrada endereçada ao conselho da vila.',
        },
        {
          id: 'mask_a4_detalhes',
          tipo: 'segredo_neutro',
          rotulo: 'Detalhes ocultos da sala',
          condicao: null,
          conteudo:
            'Sob o manto está um guardião construto adormecido. Se a palavra "ALVO-TRIGO" for pronunciada antes de tocar no baú, ele permanece imóvel; caso contrário, desperta para defender o cofre.',
        },
      ],
      testes_silenciosos: [],
      combate: {
        tem_encontro: true,
        oculto_por_mascara_id: 'mask_a4_detalhes',
        montagem_mesa:
          'Abóbada 6m × 4,5m, baú de ferro chumbado ao norte, corredor estreito ao sul (1,5m de largura).',
        inimigos: [
          {
            nome: 'Golem de Farinha e Pedra',
            quantidade: 1,
            pv_original: 32,
            ca: 15,
            dano_medio: '9 (2d6+2)',
            arquetipo_ia: 'Mortos-Vivos, Constructos e Elementais',
            resumo_tatico: 'Não foge por PV baixo; avança lentamente bloqueando o acesso ao baú.',
            recarga: '5-6',
            stat_block_completo:
              'Golem de Farinha e Pedra (Constructo Grande, Neutro) | CA 15 | PV 32 (4d10+10) | Desl. 6m | FOR 16 DES 8 CON 15 INT 3 SAB 10 CAR 1 | Imune a veneno e psíquico | Punho Compactado: +5 para acertar, alcance 1,5m, 9 (2d6+2) contundente | Nuvem de Farinha (Recarga 5–6): área de 3m fica levemente obscurecida por 1 rodada.',
          },
        ],
      },
    },
  ],
}

const testPkgDir = path.join(root, 'test-package')
ensureDir(path.join(testPkgDir, 'mapas'))
ensureDir(path.join(root, 'public/demo'))

const jsonStr = JSON.stringify(pacote, null, 2)
fs.writeFileSync(path.join(testPkgDir, 'capitulo.json'), jsonStr)
fs.writeFileSync(path.join(testPkgDir, 'mapas/cripta_moleiro.png'), mapPng)

const zipBytes = zipSync({
  'capitulo.json': strToU8(jsonStr),
  'mapas/cripta_moleiro.png': mapPng,
})
fs.writeFileSync(path.join(root, 'public/demo/cripta_moleiro.zip'), zipBytes)

console.log(
  `Gerado com sucesso: mapa (${mapPng.length} B), pacote (${jsonStr.length} B), zip (${zipBytes.length} B)`
)
