# Como Gerar Tarjas para Seus Próprios PDFs

Você tem duas opções para preparar qualquer módulo de RPG em PDF:

## 1. Ferramenta CLI Automática (Python + PyMuPDF)

Instale as dependências (`pymupdf` e `pillow`) e execute:

```bash
python3 scripts/gerar-tarjas-pdf.py \
  --pdf /caminho/para/aventura.pdf \
  --out minha_aventura_tarjada.zip \
  --titulo "Minha Aventura" \
  --inicio 2 \
  --preview-dir ./previews
```

A ferramenta detecta automaticamente:
- Caixas de texto de leitura em voz alta (fundo creme) e mantém visíveis.
- Caixas laterais douradas/mostarda e blocos de texto do Mestre fora das caixas creme, cobrindo-os com tarjas pretas neutras.
- Títulos numerados de salas (`3. Algum Título`), trocando o label para `Área 3 — Título oculto`.

Use `--preview-dir ./previews` para revisar visualmente se algum trecho ficou descoberto antes de jogar.

### Validar o pacote sem spoilers
```bash
npm run validar-tarjas -- minha_aventura_tarjada.zip
```

O validador confirma o **Schema v2.0**, integridade dos IDs e se todas as coordenadas estão dentro de `[0..1]`, sem imprimir nenhum texto do livro.

## 2. Manualmente Dentro do Próprio App

1. Importe qualquer arquivo `.pdf` direto pela **Biblioteca**.
2. Toque em **`+ Tarja`** na barra superior do leitor.
3. Arraste com o dedo ou S Pen sobre o trecho desejado e defina um rótulo neutro (ex.: `"Detalhes ocultos"`, `"Mapa · Área 4"`).
4. Quando terminar, abra **Opções → Exportar pacote (.zip com tarjas editadas)** para guardar ou compartilhar sua versão tarjada.
