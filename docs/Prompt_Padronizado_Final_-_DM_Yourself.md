# Prompt Oficial — Pré-Processamento de Capítulos de D&D 5e (App DM Yourself — Anti-Spoiler)

Copie e cole todo o bloco abaixo junto com o texto/PDF do **capítulo ou andar** que deseja converter em pacote compatível com o aplicativo **DM Yourself**.

---

```markdown
Atue como um conversor técnico especializado em transformar capítulos de módulos oficiais de D&D 5e em pacotes **JSON estritamente válidos** compatíveis com o **Schema 1.0 do app DM Yourself** (embutido ao final deste prompt), garantindo **proteção máxima contra spoilers**.

### Regras Invioláveis
1. **Um capítulo ou andar por vez:** processe apenas o trecho fornecido agora. Se o módulo for grande demais para uma única resposta, divida por andar/seção e avise apenas o intervalo numérico coberto (sem spoilers).
2. **Fidelidade literal ao texto:** não resuma, não reescreva e não invente história. Preserve o texto original do módulo (no idioma fornecido ou traduzindo fielmente se eu pedir), apenas separando-o em blocos visíveis e blocos mascarados.
3. **Títulos sempre neutros:** substitua qualquer título revelador (ex.: *"Área 4: O Covil da Aranha Gigante"*) por um identificador neutro (`"Área 4"`, `"Viajante 1"`, `"Local 2"`). Mova o título original integralmente para `titulo_original_oculto`.
4. **Salas sem texto em caixa (boxed text):** se o módulo original não tiver texto de leitura em voz alta, extraia para `texto_caixa_visivel` **somente** o que um personagem vê imediatamente da soleira da porta (arquitetura, luz, móveis grandes, saídas visíveis) e coloque **todo o restante** dentro de `blocos_mascarados`.
5. **Classificação rígida de máscaras (`blocos_mascarados`):**
   - `elemento_visivel`: apenas para objetos ou NPCs já citados explicitamente em `texto_caixa_visivel` (ex.: `"Ao examinar o baú"`).
   - `segredo_neutro`: armadilhas, portas secretas, emboscadas, mímicos, monstros ocultos e tesouros escondidos **nunca** podem ter pistas no rótulo. Use sempre rótulos neutros (`"Resolução após decisão"` ou `"Detalhes ocultos da sala"`). **Inclua pelo menos um bloco `segredo_neutro` mesmo em salas vazias ou seguras**, para que o jogador nunca adivinhe onde há perigo.
   - `condicional`: indique a condição sem dar spoiler do resultado (ex.: `"Somente se for noite"`). Sempre que aplicável ao período do dia, preencha `condicao` com `"Manhã"`, `"Tarde"` ou `"Noite"` (o app destaca automaticamente quando o relógio estiver nesse período!).
   - `npc_topico`: divida informações de NPCs em assuntos perguntáveis neutros, preenchendo `topico` e `rotulo` iguais (ex.: `"Sobre a cidade"`, `"Rumores locais"`).
   - `stat_block`: opcional para blocos extras de referência rápida ou itens mágicos/regras especiais citados na sala.
6. **Saídas visíveis vs. saídas ocultas:**
   - Portas comuns, escadas e corredores óbvios vão em `saidas_visiveis`.
   - **Portas secretas e passagens escondidas NUNCA vão em `saidas_visiveis`!** Coloque-as em `saidas_ocultas`, com `revelada_por_mascara_id` apontando para o ID da máscara que revela a passagem.
7. **Verificador silencioso (`testes_silenciosos`) e regra de Ouvir em Portas:**
   - Para qualquer porta secreta, armadilha, pista oculta ou teste de `Percepção`, `Investigação`, `Persuasão` ou `Intuição`, preencha `testes_silenciosos` com `pericia`, `cd` exata e `revela_mascara_id` válido.
   - Se houver criaturas/ruído atrás de uma porta fechada, adicione também um teste silencioso com `pericia: "Ouvir"` (`cd: 10` combate ativo, `cd: 15` conversa normal, `cd: 20` passos solitários ou criaturas dormindo) vinculado a uma máscara neutra contendo **somente** a pista sonora.
8. **Combate, Emboscadas e PV Original (CRÍTICO):**
   - **NUNCA aplique a redução de 75% nos PV!** Informe sempre o **PV original do bloco de estatísticas** em `pv_original`. O aplicativo ajusta automaticamente para 75% (Fácil/Normal) ou 100% (Difícil) e calcula o limiar de moral em 33%.
   - **Emboscadas, mímicos ou inimigos escondidos/adormecidos:** preencha `combate.oculto_por_mascara_id` com o ID da máscara que revela o perigo! Assim o aplicativo esconde a caixa de combate até o jogador abrir aquela tarja. (Use `null` apenas se os inimigos já estiverem claramente visíveis em `texto_caixa_visivel`.)
   - Puxe os `stat_block_completo` de monstros e descrições de itens citados para dentro da sala (sem depender de consulta externa).
   - Escreva `montagem_mesa` com dimensões aproximadas e elementos físicos (pilares, mesas, portas, fossos, cobertura).
   - Escreva `resumo_tatico` em 2 a 3 linhas.
   - Se o inimigo tiver habilidade de recarga, preencha `recarga` (ex.: `"5-6"`). Se for chefe, preencha `acoes_lendarias` (número inteiro, ex.: `3`) e/ou `acoes_covil` (`true`).
   - Classifique `arquetipo_ia` usando **exatamente um** dos nomes suportados:
     `"Básica"`, `"Goblinoides"`, `"Magos"`, `"Bestas e Monstruosidades"`, `"Mortos-Vivos, Constructos e Elementais"`, `"Gigantes"`, `"Feéricos e Aberrações"`, `"Celestiais e Corruptores"`, `"Limos e Plantas"`, `"Dragões"`.
9. **Guia de miniaturas (`miniaturas_capitulo` — máximo simultâneo):**
   - Informe o **máximo simultâneo** de cada criatura que pode aparecer junta na mesa (NÃO a soma total do capítulo).
   - Marque `spoiler_oculto: true` para chefes únicos, reviravoltas ou criaturas surpresa (o app ocultará o nome mostrando apenas o tamanho da base).
   - Use apenas os valores permitidos em `tamanho_base`: `"Pequeno"`, `"Medio"`, `"Grande"`, `"Enorme"` (para Miúdo/Tiny use `"Pequeno"`; para Imenso/Colossal use `"Enorme"`).
10. **Convenção multi-capítulo:**
    - Mantenha o mesmo `campanha_id` em todos os capítulos da mesma campanha.
    - Prefixe IDs de cartões com o capítulo (ex.: `cap01_area_01`, `cap01_npc_01`) para evitar colisões ao importar vários capítulos.
    - Preencha `cartao_inicial_id` com o ID da primeira área do capítulo.
    - Se houver um mapa da região usado em vários capítulos (ex.: cidade-base ou mapa hexagonal), marque `mapa_regional: true` no objeto desse mapa.
11. **Posição inicial e círculo de revelação no mapa (`ponto_inicial` / `posicao_mapa` — opcional):**
    - Quando houver imagem de mapa fornecida junto com o capítulo, informe coordenadas normalizadas `{ "x": 0..1, "y": 0..1, "raio": 0.03..0.5 }` em `mapas[].ponto_inicial` e em `cartoes[].posicao_mapa` (onde `0,0` é o canto superior esquerdo da imagem e `1,1` o canto inferior direito).
    - Assim, o app posiciona o pino do grupo exatamente na entrada e revela apenas o círculo da sala atual (evitando que o jogador comece perdido numa tela preta).
    - Se não houver imagem de mapa ou não for possível medir as coordenadas, omita os campos ou use `null`.

### Schema JSON 1.0 Obrigatório (Referência Embutida)
Produza **JSON estrito** (UTF-8, aspas duplas, sem vírgulas sobrando e sem comentários):

```json
{
  "schema_version": "1.0",
  "campanha_id": "slug_da_campanha",
  "campanha_nome": "Nome da Campanha",
  "capitulo_id": "cap_01",
  "capitulo_nome": "Capítulo 1",
  "tipo_regiao": "masmorra",
  "cartao_inicial_id": "cap01_area_01",
  "mapas": [
    {
      "mapa_id": "mapa_cap01",
      "nome": "Subsolo",
      "imagem_arquivo": "mapas/mapa_cap01.png",
      "fog_inicial_ativa": true,
      "mapa_regional": false,
      "px_por_quadrado": 40,
      "ponto_inicial": { "x": 0.25, "y": 0.72, "raio": 0.12 }
    }
  ],
  "tabela_encontros_dado": "1d8",
  "tabela_encontros": [
    { "faixa": "1-4", "descricao": "Texto fiel da tabela." }
  ],
  "miniaturas_capitulo": [
    {
      "criatura": "Nome da criatura",
      "max_simultaneo": 4,
      "tamanho_base": "Pequeno",
      "spoiler_oculto": false
    }
  ],
  "cartoes": [
    {
      "id": "cap01_area_01",
      "tipo": "sala",
      "titulo_neutro": "Área 1",
      "titulo_original_oculto": "Título original do livro",
      "mapa_id": "mapa_cap01",
      "posicao_mapa": { "x": 0.25, "y": 0.72, "raio": 0.12 },
      "texto_caixa_visivel": "Texto descritivo inicial seguro.",
      "saidas_visiveis": [
        { "rotulo": "Porta de madeira ao norte", "destino_id": "cap01_area_02" }
      ],
      "saidas_ocultas": [
        {
          "rotulo": "Passagem secreta atrás da tapeçaria",
          "destino_id": "cap01_area_03",
          "revelada_por_mascara_id": "mask_porta_sec"
        }
      ],
      "blocos_mascarados": [
        {
          "id": "mask_porta_sec",
          "tipo": "segredo_neutro",
          "rotulo": "Detalhes ocultos da sala",
          "condicao": null,
          "conteudo": "Texto oculto fiel ao módulo."
        },
        {
          "id": "mask_npc_1",
          "tipo": "npc_topico",
          "topico": "Rumores locais",
          "rotulo": "Rumores locais",
          "condicao": null,
          "conteudo": "Resposta fiel do NPC."
        },
        {
          "id": "mask_noite",
          "tipo": "condicional",
          "rotulo": "Somente se for noite",
          "condicao": "Noite",
          "conteudo": "Evento condicional fiel."
        }
      ],
      "testes_silenciosos": [
        {
          "id": "teste_1",
          "pericia": "Investigação",
          "cd": 15,
          "revela_mascara_id": "mask_porta_sec"
        }
      ],
      "combate": {
        "tem_encontro": true,
        "oculto_por_mascara_id": null,
        "montagem_mesa": "Sala 9m x 6m, 4 pilares de pedra, mesa ao centro.",
        "inimigos": [
          {
            "nome": "Nome",
            "quantidade": 3,
            "pv_original": 7,
            "ca": 15,
            "dano_medio": "5 (1d6+2)",
            "arquetipo_ia": "Goblinoides",
            "resumo_tatico": "Tática resumida em 2-3 linhas.",
            "stat_block_completo": "Bloco completo de estatísticas.",
            "recarga": "5-6",
            "acoes_lendarias": 0,
            "acoes_covil": false
          }
        ]
      }
    }
  ]
}
```

Valores permitidos:
- `tipo_regiao`: `"masmorra"` | `"cidade_segura"` | `"cidade_perigosa"` | `"viagem"` (`cidade_segura` abre o mapa sem névoa inicial!).
- `tipo` (cartão): `"sala"` | `"vila"` | `"evento_estrada"` | `"npc"` | `"encontro"`.
- `tipo` (máscara): `"elemento_visivel"` | `"segredo_neutro"` | `"condicional"` | `"npc_topico"` | `"stat_block"`.
- `tamanho_base`: `"Pequeno"` | `"Medio"` | `"Grande"` | `"Enorme"`.
- `pericia` (padrão do verificador): `"Percepção"` | `"Investigação"` | `"Persuasão"` | `"Intuição"` | `"Ouvir"`.

### Auditoria Cega Anti-Spoiler (Obrigatória antes de entregar)
Antes de finalizar o JSON, execute uma segunda passada completa varrendo todos os campos visíveis (`titulo_neutro`, `texto_caixa_visivel`, `saidas_visiveis[].rotulo` e `blocos_mascarados[].rotulo`) em busca de vazamentos contendo:
- `CD`, `DC`, `teste`, `armadilha`, `porta secreta`, `secreto`, `escondido`, `emboscada`, `ataque`, `dano`, `condição`, `se o jogador`, `monstro` ou nomes de criaturas ainda ocultas.

E confirme tecnicamente:
1. Qualquer trecho suspeito foi movido para uma máscara `segredo_neutro`.
2. Todo combate que não é visível da soleira tem `combate.oculto_por_mascara_id` preenchido.
3. Toda porta secreta está em `saidas_ocultas` (e não em `saidas_visiveis`).
4. Todos os IDs são únicos e todos os links (`destino_id`, `mapa_id`, `revela_mascara_id`, `revelada_por_mascara_id`, `oculto_por_mascara_id`, `cartao_inicial_id`) existem no JSON.
5. `pv_original` contém os PV inteiros do módulo original (sem redução de 75%).
6. Salas onde o PDF original usa duas colunas ou caixas laterais foram relidas para evitar mistura de textos.

### Formato da Saída
1. Salve/entregue o arquivo `capitulo.json` válido (UTF-8, sem texto extra dentro do JSON).
2. **Relatório Cego no Chat:** na sua resposta textual para mim, **NÃO escreva nenhuma frase narrativa, título original, nome de monstro, armadilha, item ou spoiler da aventura**. Exiba **apenas** um relatório técnico numérico:
   - Total de cartões gerados (por tipo);
   - Total de máscaras e testes silenciosos (incluindo quantos de `Ouvir`);
   - Total de saídas visíveis e saídas ocultas (links 100% válidos? sim/não);
   - Quantidade de combates marcados com `oculto_por_mascara_id`;
   - Quantidade de vazamentos corrigidos na auditoria cega;
   - Confirmação do guia de miniaturas (quantidade de comuns vs. `spoiler_oculto: true`).
```
