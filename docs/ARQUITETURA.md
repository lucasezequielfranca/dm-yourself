# Arquitetura Técnica — DM Yourself v3

Arquitetura enxuta e 100% offline para renderização fiel de PDFs de RPG com camadas clicáveis de tarjas pretas anti-spoiler.

## Estrutura de Arquivos

```text
dm-yourself/
├── android/                           # Projeto Capacitor 8 (MainActivity com fullscreen imersivo)
├── docs/
│   ├── ARQUITETURA.md                 # Este documento
│   └── GERAR_TARJAS.md                # Guia da ferramenta CLI de geração de tarjas
├── public/
│   ├── demo/cripta_moleiro_livro.zip  # Livreto demonstrativo fictício (4 págs.)
│   └── pdf.worker.min.mjs             # Worker offline do PDF.js
├── scripts/
│   ├── gerar-demo-pdf.py              # Gera o PDF + tarjas.json de demonstração
│   ├── gerar-tarjas-pdf.py            # CLI genérico para criar pacotes .zip tarjados
│   └── validar-tarjas.mjs             # Validador silencioso do schema v2.0
├── src/
│   ├── data/
│   │   ├── db.ts                      # Banco IndexedDB (Dexie v3): books, progress, prefs
│   │   └── bookImporter.ts            # Import/export .zip, .pdf avulso, tarjas.json e progresso
│   ├── domain/
│   │   └── tarjasSchema.ts            # Zod schema v2.0 e funções puras de filtro/contagem
│   ├── features/
│   │   ├── library/LibraryPage.tsx    # Biblioteca com miniaturas de capa e importação
│   │   └── reader/
│   │       ├── PdfPageView.tsx        # Renderização HiDPI da página + desenho de tarja manual
│   │       ├── TarjaOverlay.tsx       # Camada de tarjas pretas clicáveis e recobrir
│   │       └── ReaderPage.tsx         # Leitor tela cheia (1/2 págs., zoom, swipe, Zen, Undo)
│   ├── services/
│   │   ├── fileExport.ts              # Download web ou Share/Filesystem nativo no Android
│   │   ├── pdfClient.ts               # Inicialização offline do pdfjs-dist e capa JPEG
│   │   └── wakeLock.ts                # Screen Wake Lock API
│   ├── stores/useReaderStore.ts       # Store Zustand sincronizada com IndexedDB
│   └── ui/Overlay.tsx                 # Drawer e Modal reutilizáveis
└── tests/unit/                        # Testes unitários (Vitest)
```

## Schema v2.0 (`tarjas.json`)

Um pacote importável é um `.zip` contendo:
- `livro.pdf` (qualquer PDF válido)
- `tarjas.json` (opcional — também é possível importar apenas o `.pdf` e desenhar tarjas manualmente ou anexar o `.json` depois)

```json
{
  "schema_version": "2.0",
  "livro_id": "meu_livro",
  "titulo": "Título do Livro",
  "subtitulo": "Opcional",
  "total_paginas": 64,
  "sumario": [
    { "titulo": "Introdução", "pagina": 1 }
  ],
  "tarjas": [
    {
      "id": "p02_b1",
      "pagina": 2,
      "x": 0.07,
      "y": 0.22,
      "w": 0.40,
      "h": 0.15,
      "label": "Detalhes ocultos (Toque p/ revelar)",
      "origem": "auto"
    }
  ]
}
```

- `x`, `y`, `w`, `h`: coordenadas normalizadas entre `0` e `1` relativas às dimensões da página (`0,0` = canto superior esquerdo).
- `pagina`: índice 1-based (`1..total_paginas`).
- Todas as tarjas usam o mesmo estilo visual (preto fosco opaco `#09090b`) para evitar pistas implícitas de perigo.

## Fullscreen Imersivo no Android

Em `android/app/src/main/java/com/dmyourself/solo/MainActivity.java`:
- `WindowCompat.setDecorFitsSystemWindows(window, false)`
- `layoutInDisplayCutoutMode = LAYOUT_IN_DISPLAY_CUTOUT_MODE_ALWAYS` (API ≥ 30) / `SHORT_EDGES` (API 28–29)
- `WindowInsetsControllerCompat.hide(WindowInsetsCompat.Type.systemBars())`
- `BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE` (reaplicado em `onCreate`, `onResume` e `onWindowFocusChanged`)
