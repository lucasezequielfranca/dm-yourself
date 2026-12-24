# Arquitetura Técnica — DM Yourself App

Este documento descreve a arquitetura interna do aplicativo, o modelo de isolamento anti-spoiler, o **Schema 1.0** de pacotes de capítulo e o fluxo de persistência offline.

---

## 1. Camadas da Aplicação (`src/`)

| Camada | Diretório | Responsabilidade |
| :--- | :--- | :--- |
| **Domínio** | `src/domain/` | Regras puras e determinísticas do *DM Yourself* (escalonamento de combate, moral, IA tática, verificador silencioso, oráculo, imersão, tempo/lua/prazos, recompensas, busca, schema Zod e validador). Zero dependência de React ou DOM. |
| **Conteúdo** | `src/content/rules-dmy/` | Dados estáticos das tabelas do suplemento (comportamentos padrão, dificuldade, matrizes de IA tática, tabela sensorial `1d6`, oráculo e Armadura de Enredo). |
| **Dados & Persistência** | `src/data/` | Schema IndexedDB via Dexie (`db.ts`), importação/descompactação de `.zip` (`pacoteImporter.ts`) e exportação/importação de backup completo (`backupZip.ts`). |
| **Estado Global** | `src/stores/useAppStore.ts` | Store Zustand que coordena campanha ativa, cartão atual, decisões vinculantes, névoa de guerra, combate, tempo e configurações, persistindo alterações no Dexie. |
| **Serviços Nativos** | `src/services/` | Adaptação Web + Capacitor 8 para TTS (`tts.ts`), WakeLock (`wakeLock.ts`) e exportação/compartilhamento de arquivos (`fileExport.ts`). |
| **Interface (Features)** | `src/features/` | Componentes de mesa dividida/abas (`TablePage`, `MapPanel`, `CardView`, `BindingDecisionCard`, `SilentCheckPanel`, `CombatPanel`, `ToolsSheet`, etc.). |

---

## 2. Garantias Anti-Spoiler

O aplicativo trata spoilers em três níveis independentes:

1. **Validação prévia (`src/domain/validation/validarPacote.ts`):**
   - Verifica integridade do `capitulo.json` contra `PacoteCapituloSchema` (Zod).
   - Emite alertas caso `texto_caixa_visivel` contenha termos suspeitos (como menção explícita a CDs, testes ocultos ou segredos vazados na descrição inicial).
   - Confirma que todos os caminhos de `mapas/` existem dentro do `.zip` e que coordenadas `ponto_inicial` / `posicao_mapa` estão normalizadas entre `0` e `1`.

2. **Gate de *Binding Decision* (`BindingDecisionCard` + `CardView`):**
   - Quando `exigirBindingDecision` está ativo (padrão) e a sala possui conteúdo protegido, as seções de **Verificador Silencioso**, **Assuntos para perguntar**, **Detalhes protegidos** e **Cena tática / Encontro** **não são renderizadas no DOM** até o jogador firmar sua decisão ou acionar **Seguir Padrão**.

3. **Mascaramento e Verificação Silenciosa (`RevealGuard` + `SilentCheckPanel`):**
   - Blocos protegidos exigem **toque duplo ou pressão contínua (1s)** para revelar o texto.
   - `testes_silenciosos` nunca exibem a `cd_oculta` na tela: comparam apenas o total rolado e aplicam os efeitos (`desbloquear_mascaras`, `desbloquear_saidas`, `registrar_pista`).
   - `buscarDesbloqueados.ts` indexa apenas cartões já presentes em `cartoesDestravados` e máscaras já presentes em `mascarasReveladas`.

---

## 3. Schema 1.0 de Pacote de Capítulo (`.zip`)

Um pacote importável é um arquivo `.zip` contendo:

- `manifesto.json` — metadados do capítulo (`id`, `titulo`, `campanha`, `ordem`, `versao_schema: "1.0"`).
- `capitulo.json` — grafo completo de cartões (`cartoes[]`), definições de mapas (`mapas[]`), `cartao_inicial_id`, miniaturas e tesouros/condições.
- `mapas/<arquivo>.png|jpg|webp` — imagens referenciadas pelos mapas.

### Coordenadas no Mapa (Opcional)
Para habilitar revelação automática e posicionamento exato do pino do grupo:
- Em `mapas[]`: `ponto_inicial: { x, y, raio? }` (`x, y` normalizados em `[0, 1]`, `raio` em `[0.03, 0.5]`).
- Em `cartoes[]`: `posicao_mapa: { x, y, raio? }`.

Quando ausentes, o app posiciona o pino no centro e disponibiliza o modo **Guia suave** (névoa a 86% de opacidade) para navegação manual.

---

## 4. Persistência Offline e Backup

O banco IndexedDB (`dm-yourself-db`) armazena:
- `chapters`: pacotes importados e binários de mapas em `Blob`.
- `progress`: cartão atual, histórico, `cartoesDestravados`, `mascarasReveladas`, `decisoesPorCartao`, `pinosPorMapa`, `salasReveladasNoMapa`, `tempo` (ticks, hora, condição ativa, prazos), `recursos` (sorte, armadura de enredo), `combate` e `identidadeSolo`.
- `mapLayers`: imagens PNG das camadas de névoa de guerra e rabiscos por mapa.
- `config`: preferências de interface (canhoto, dividir tela, `exigirBindingDecision`, `nevoaGuiaSuave`, TTS, WakeLock).

O backup em `.zip` (`backupZip.ts`) empacota todos esses registros para restauração idempotente entre dispositivos.
