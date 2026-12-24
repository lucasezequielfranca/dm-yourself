# DM Yourself — Companheiro Solo de D&D 5e

Aplicativo **offline-first** (PWA + Android nativo via Capacitor 8) projetado para jogar módulos pré-escritos de **Dungeons & Dragons 5ª Edição** no modo solo seguindo a metodologia do suplemento *DM Yourself*, otimizado para tablets Android (como o Samsung Galaxy Tab S10 FE, em modo paisagem dividido ou retrato com abas, com suporte a S Pen).

> **Aviso de Direitos Autorais e Anti-Spoiler:** Este repositório **não contém** PDFs de campanhas oficiais nem o texto do livro *DM Yourself*. O pacote de exemplo incluído ([`public/demo/cripta_moleiro.zip`](public/demo/cripta_moleiro.zip)) é uma masmorra fictícia criada exclusivamente para testes e demonstração.

---

## Principais Funcionalidades

### 1. Mesa de Jogo Anti-Spoiler ("Folio de Mesa")
- **Leitura segura:** cada sala/cena exibe apenas título neutro e a caixa de descrição inicial segura (com **Imersão 1d6** + tabela estendida e narração por voz TTS offline).
- **Binding Decision como trava real:** testes silenciosos, detalhes ocultos, assuntos de NPC e encontros táticos só são montados no DOM depois que você firma sua *Binding Decision* (ou toca em **Seguir Padrão** em 1 toque).
- **Chips de cena visível:** objetos ou tópicos visíveis mencionados na entrada podem ser marcados na decisão para desbloqueio automático ao firmar.
- **Tarjas de proteção (`RevealGuard`):** detalhes ocultos exigem toque duplo ou segurar por 1 segundo para evitar revelações acidentais.
- **Verificador Silencioso:** informe o total do dado (ou use `d20 + bônus`) para testar Investigação, Percepção, Armadilhas ou Portas Secretas **sem jamais ver a CD oculta** — recebendo apenas sucesso/falha e desbloqueando saídas secretas ou blocos vinculados.
- **Ouvir em Portas:** acessível diretamente na seção de saídas antes de abrir uma porta.

### 2. Mapa Tático com Névoa de Guerra
- **Revelação inicial automática:** ao abrir uma campanha que informe `ponto_inicial` ou `posicao_mapa`, o app recorta suavemente a sala inicial, aplica zoom focado e posiciona o medalhão dourado do grupo no ponto certo.
- **Revelação ao entrar:** entrar em uma sala inédita com `posicao_mapa` revela automaticamente sua área no mapa.
- **Ferramentas de mesa e S Pen:** modos *Mover*, *Revelar*, *Cobrir*, *Rabiscar*, *Marcar* (ícones táticos no mapa) e *Régua* (medição em metros, pés e quadrados), além de **Desfazer** na névoa, **Guia suave** (86% de opacidade para mapas sem coordenadas) e modo **Só S Pen** para evitar toques acidentais com a palma da mão.

### 3. Regras Completas de Solo (*DM Yourself*)
- **Combate Solo:** escalonamento automático de PV dos inimigos (75% arredondado para cima no Padrão, 100% no Difícil), cálculo de **dano médio** sem crítico dobrado, alerta de **Moral** (`≤ 33%` dos PV), seletor compacto de condições (`+ Condição`), **Recarga** (`5–6` / `6`), rastreador de turnos/rodadas e **Peneira de IA Tática** por arquétipo.
- **Oráculo:** consultas Sim/Não com modificadores e botão **Rolar CD (2ª rolagem)** para definir dificuldades na hora.
- **Tempo, Clima e Prazos:** relógio de 12 ticks por cena (com opção de cidade segura: `0 ticks` / `+30 min`), **Intenção & Hora no Mundo** (`1d12` + fase da lua), condições ativas (Noite, Clima, etc.) e rolagem de prazo `1dN`.
- **Recursos & Plot Armour:** Pontos de Sorte (`Hindsight`), Armadura de Enredo (com timer opcional de 1 min), poções como Ação Bônus e Cleave modificado.
- **Recompensas & Assentamentos:** calculadora de XP solo (75% ÷ 2), divisão 50/50 de tesouro, custo de recrutar Sidekick (`nível × 10 po`), serviços de magia NPC e rolagem de comprador suspeito (`d100 + mod ≤ 25`).
- **Padrões & Identidade Solo:** comportamentos padrão configuráveis (ordem de marcha, vigia, cautela) e ficha de RP **Identidade Solo (PJ & Acompanhante)**.
- **Cola Rápida:** moeda 50/50 para desempates e resumo das regras principais.

### 4. Offline-First, Multi-Capítulo e Backups
- Toda a campanha, progresso, névoa de guerra, rabiscos e notas ficam salvos localmente no navegador/dispositivo via **IndexedDB (Dexie)**.
- Exportação e importação completa em `.zip` (campanha + progresso + camadas do mapa) com compartilhamento nativo no Android.

---

## Stack Tecnológica

- **Frontend:** React 19, TypeScript, Tailwind CSS 4, Vite 8 (`vite-plugin-pwa`)
- **Estado & Persistência:** Zustand 5, Dexie 4 (IndexedDB)
- **Validação & Pacotes:** Zod 4, `fflate` (`.zip` no cliente)
- **Mobile Nativo:** Capacitor 8 (`@capacitor/android`, `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share`, `@capacitor-community/text-to-speech`)
- **Qualidade:** Vitest, `oxlint`, Playwright (E2E)

---

## Estrutura do Projeto

```text
dm-yourself/
├── android/                     # Projeto nativo Android (Capacitor 8)
├── docs/
│   ├── ARQUITETURA.md           # Documentação técnica e garantias anti-spoiler
│   └── Prompt_Padronizado_Final_-_DM_Yourself.md  # Prompt oficial para pré-processar PDFs
├── public/demo/
│   └── cripta_moleiro.zip       # Pacote fictício de demonstração
├── scripts/
│   ├── gerar-pacote-teste.mjs   # Gerador do pacote demo + mapa PNG
│   └── validar-pacote.mjs       # CLI validador anti-spoiler e de Schema 1.0
├── src/
│   ├── content/rules-dmy/       # Tabelas, oráculo, imersão, IA tática e textos de referência
│   ├── data/                    # Banco Dexie, importador de .zip e backup completo
│   ├── domain/                  # Regras puras (combate, tempo, recompensas, verificador, schema Zod)
│   ├── features/                # Módulos de UI (mesa, mapa, cartão, combate, ferramentas, biblioteca)
│   ├── services/                # TTS nativo/web, WakeLock e exportação de arquivos
│   ├── stores/                  # Store global Zustand sincronizada com IndexedDB
│   └── ui/                      # Componentes base (RevealGuard, DiceInput, Overlay)
└── tests/unit/                  # Testes unitários (Vitest)
```

---

## Como Rodar e Compilar

### Pré-requisitos
- Node.js 22+ e `npm`
- Para gerar APK Android: Java 21 (JDK) e Android SDK (`ANDROID_HOME`)

### Desenvolvimento Web / PWA
```bash
npm install
npm run dev
```

### Testes, Lint, Build e Validação de Pacotes
```bash
npm test                                      # Executa os 39 testes unitários (Vitest)
npm run lint                                  # Verifica código com oxlint
npm run build                                 # Compila TypeScript + bundle Vite + PWA
npm run gerar-teste                           # Regenera public/demo/cripta_moleiro.zip
npm run validar -- caminho/para/capitulo.zip  # Valida schema e possíveis spoilers
```

### Build do APK Android (Capacitor)
```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
# APK gerado em: android/app/build/outputs/apk/debug/app-debug.apk
```

---

## Como Preparar Campanhas sem Spoilers

1. Use o prompt em [`docs/Prompt_Padronizado_Final_-_DM_Yourself.md`](docs/Prompt_Padronizado_Final_-_DM_Yourself.md) junto ao seu PDF de campanha em uma sessão separada de IA, instruindo-a a gerar apenas o `.zip` final (`manifesto.json`, `capitulo.json` no Schema 1.0 e imagens em `mapas/`) sem exibir spoilers na resposta.
2. Valide o pacote antes de jogar com:
   ```bash
   npm run validar -- seu_capitulo.zip
   ```
3. Importe o `.zip` diretamente pela **Biblioteca** do aplicativo.

Consulte [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) para detalhes sobre a arquitetura, Schema 1.0 e modelo de proteção anti-spoiler.
