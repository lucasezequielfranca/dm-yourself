# DM Yourself — Leitor Offline de PDF com Tarjas Pretas Anti-Spoiler

Aplicativo **offline-first** (PWA + Android nativo via Capacitor 8) focado no essencial para jogar campanhas pré-escritas de RPG solo (como D&D 5e): **abre o PDF original do livro com tarjas pretas opacas e rótulos neutros sobre tudo que é spoiler**, permitindo tocar para limpar e ler apenas quando chegar a hora.

> **Histórico:** a versão anterior (tracker completo de mesa/mapa/combate/TTS) foi preservada na tag Git [`v2-legacy`](https://github.com/lucasezequielfranca/dm-yourself/tree/v2-legacy).
>
> **Aviso de Direitos Autorais:** este repositório **não contém** PDFs de campanhas oficiais nem o livro *DM Yourself*. O único exemplo incluído ([`public/demo/cripta_moleiro_livro.zip`](public/demo/cripta_moleiro_livro.zip)) é um livreto fictício de 4 páginas criado exclusivamente para demonstração e testes.

---

## Principais Recursos

- **PDF Original em Tela Cheia (Android Imersivo):** oculta barra de notificações superior e barra de navegação inferior (`WindowInsetsControllerCompat` + `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE`). Deslize a borda apenas se precisar ver a hora/notificações.
- **Tarjas Pretas Opacas com Label Neutro:** retângulos pretos foscos (`#09090b`) posicionados por coordenadas normalizadas (`0..1`) sobre títulos reveladores, blocos de Mestre, armadilhas, tesouros, áreas não exploradas de mapas, ilustrações e apêndices.
- **Toque para Limpar + Desfazer (Undo):** toque (ou ative toque duplo opcional) para revelar o texto original do PDF por baixo; toast discreto permite desfazer em 1 toque.
- **Mostrar Limpas / Recobrir:** alterne contornos tracejados das tarjas já reveladas para recobri-las quando quiser.
- **Modo `+ Tarja` (Desenho Manual):** arraste sobre qualquer trecho do PDF para criar novas tarjas personalizadas com o rótulo que preferir.
- **Leitura Confortável em Tablet:**
  - Alternância entre **1 página** e **2 páginas (livro aberto)** em paisagem (`≥ 900 px`).
  - Pinch-to-zoom (`70%` a `300%`), rolagem suave e swipe lateral para virar páginas.
  - **Modo Zen** (oculta barras superior e inferior com 1 toque).
  - **Sumário** com pulo rápido para seções neutras e **WakeLock** para manter a tela acesa na mesa.
- **100% Offline & Persistente:** livros, capas em miniatura, tarjas limpas, tarjas customizadas e página atual ficam salvos no IndexedDB (`Dexie`).
- **Backup & Exportação:** exporte/importe progresso em `.json` ou exporte o `.zip` atualizado com suas tarjas manuais.

---

## Como Usar

1. Abra o app e toque em **Importar Livro (.zip / .pdf)** (ou **Livro de Teste** para experimentar *A Cripta do Moleiro*).
2. Leia apenas o que estiver visível (por exemplo, caixas creme de descrição inicial).
3. Ao decidir investigar uma área, abrir uma porta ou entrar em uma sala, toque na tarja preta correspondente para limpar e ler o texto original do livro.

Para gerar `.zip` com tarjas para seus próprios PDFs, consulte [`docs/GERAR_TARJAS.md`](docs/GERAR_TARJAS.md).

---

## Stack Tecnológica

- **Frontend:** React 19, TypeScript, Tailwind CSS 4, Vite 8 (`vite-plugin-pwa`)
- **Motor PDF Offline:** `pdfjs-dist` (`./pdf.worker.min.mjs` pré-cacheado)
- **Persistência & ZIP:** Dexie 4 (IndexedDB), Zustand 5, Zod 4, `fflate`
- **Android Nativo:** Capacitor 8 (`@capacitor/android`, `@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share`)
- **Testes & Qualidade:** Vitest, `oxlint`, Playwright (E2E)

---

## Comandos Úteis

```bash
npm install                    # Instala dependências
npm run sync-worker            # Copia pdf.worker.min.mjs para public/
npm run dev                    # Servidor de desenvolvimento
npm test                       # Testes unitários (Vitest)
npm run lint                   # Checagem com oxlint
npm run build                  # Build de produção + PWA (dist/)
npm run validar-tarjas -- arquivo.zip   # Valida schema v2.0 silenciosamente
python3 scripts/gerar-demo-pdf.py       # Regenera public/demo/cripta_moleiro_livro.zip
```

### Gerar APK Android (Capacitor)
```bash
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
# Saída: android/app/build/outputs/apk/debug/app-debug.apk
```

Veja [`docs/ARQUITETURA.md`](docs/ARQUITETURA.md) para o formato do `tarjas.json` (Schema v2.0) e detalhes internos.
