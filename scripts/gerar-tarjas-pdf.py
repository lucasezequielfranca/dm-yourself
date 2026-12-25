#!/usr/bin/env python3
"""
Ferramenta genérica de código aberto para gerar um pacote .zip (PDF + tarjas.json v2.0)
com tarjas pretas anti-spoiler sobre módulos de D&D 5e em duas colunas.

Uso:
  python3 scripts/gerar-tarjas-pdf.py --pdf aventura.pdf --out aventura_tarjada.zip --titulo "Minha Aventura"

Por padrão, cobre automaticamente:
  - Blocos de texto fora de caixas de leitura em voz alta (texto do Mestre)
  - Títulos numerados de salas (ex.: '3. Algum Título') substituídos por 'Área 3 — Título oculto'
  - Seções de Desdobramentos, Tesouros, Recompensa de XP e Interpretação
  - Caixas laterais de cor dourada/mostarda

Revise sempre as prévias geradas com --preview-dir antes de jogar!
"""
import argparse
import json
import os
import re
import tempfile
import zipfile
import pymupdf


def is_cream_box(fill):
    if not fill or len(fill) < 3:
        return False
    r, g, b = fill[:3]
    return r >= 0.94 and 0.87 <= g <= 0.97 and 0.72 <= b <= 0.88


def is_gold_box(fill):
    if not fill or len(fill) < 3:
        return False
    r, g, b = fill[:3]
    return 0.82 <= r <= 0.96 and 0.72 <= g <= 0.88 and 0.38 <= b <= 0.60


def rect_inside_any(rect, rects, margin=6.0):
    cx = (rect.x0 + rect.x1) / 2
    cy = (rect.y0 + rect.y1) / 2
    for r in rects:
        if (r.x0 - margin) <= cx <= (r.x1 + margin) and (r.y0 - margin) <= cy <= (r.y1 + margin):
            return True
    return False


def norm_rect(r, W, H, pad=2.5):
    x0 = max(0.0, r[0] - pad)
    y0 = max(0.0, r[1] - pad)
    x1 = min(W, r[2] + pad)
    y1 = min(H, r[3] + pad)
    return {
        "x": round(x0 / W, 4),
        "y": round(y0 / H, 4),
        "w": round((x1 - x0) / W, 4),
        "h": round((y1 - y0) / H, 4),
    }


def classify_label(text):
    t = text.strip()
    m = re.match(r"^(\d{1,2})\.\s+", t)
    if m:
        return f"Área {m.group(1)} — Título oculto"
    low = t.lower()
    if low.startswith("tesouro"):
        return "Tesouro / Recompensa"
    if low.startswith("ganhando pontos de experi"):
        return "Recompensa de XP"
    if low.startswith("desdobramento"):
        return "Desdobramentos"
    if low.startswith("interpretando"):
        return "Interpretação / Diálogo"
    return "Detalhes ocultos (Toque p/ revelar)"


def process_pdf(pdf_path, out_zip, titulo, livro_id, start_adventure_page=1, preview_dir=None):
    doc = pymupdf.open(pdf_path)
    total = len(doc)
    tarjas = []

    for idx in range(total):
        pno = idx + 1
        if pno < start_adventure_page:
            continue
        page = doc[idx]
        W, H = page.rect.width, page.rect.height

        cream_rects = []
        gold_rects = []
        for dr in page.get_drawings():
            r = dr["rect"]
            if r.width < 120 or r.height < 22:
                continue
            if is_cream_box(dr.get("fill")):
                cream_rects.append(r)
            elif is_gold_box(dr.get("fill")):
                gold_rects.append(r)

        tcount = 0
        for r in gold_rects:
            n = norm_rect((r.x0, r.y0, r.x1, r.y1), W, H, pad=1.5)
            tcount += 1
            tarjas.append({
                "id": f"p{pno}_gold_{tcount}",
                "pagina": pno,
                **n,
                "label": "Nota do Mestre (Toque p/ revelar)",
                "origem": "auto",
            })

        blocks = [b for b in page.get_text("dict")["blocks"] if b["type"] == 0]
        for b in blocks:
            br = pymupdf.Rect(b["bbox"])
            if br.y0 > H - 45 or br.height < 7:
                continue
            text = " ".join("".join(s["text"] for s in l["spans"]) for l in b["lines"]).strip()
            if not text or text.isdigit():
                continue
            if rect_inside_any(br, cream_rects) or rect_inside_any(br, gold_rects):
                continue
            max_sz = max((s["size"] for l in b["lines"] for s in l["spans"]), default=0)
            if max_sz >= 22:
                continue
            n = norm_rect((br.x0, br.y0, br.x1, br.y1), W, H, pad=2.5)
            tcount += 1
            tarjas.append({
                "id": f"p{pno}_b_{tcount}",
                "pagina": pno,
                **n,
                "label": classify_label(text),
                "origem": "auto",
            })

    if preview_dir:
        os.makedirs(preview_dir, exist_ok=True)
        for pno in sorted(set(t["pagina"] for t in tarjas))[:8]:
            page = doc[pno - 1]
            pix = page.get_pixmap(dpi=100)
            from PIL import Image, ImageDraw
            im = Image.frombytes("RGB", [pix.width, pix.height], pix.samples)
            draw = ImageDraw.Draw(im)
            for t in tarjas:
                if t["pagina"] != pno:
                    continue
                box = (
                    int(t["x"] * im.width),
                    int(t["y"] * im.height),
                    int((t["x"] + t["w"]) * im.width),
                    int((t["y"] + t["h"]) * im.height),
                )
                draw.rectangle(box, fill=(9, 9, 11), outline=(90, 90, 95))
            im.save(os.path.join(preview_dir, f"preview_p{pno:02d}.png"))

    pacote = {
        "schema_version": "2.0",
        "livro_id": livro_id,
        "titulo": titulo,
        "total_paginas": total,
        "sumario": [{"titulo": "Início", "pagina": 1}],
        "tarjas": tarjas,
    }

    with tempfile.TemporaryDirectory() as tmp:
        jpath = os.path.join(tmp, "tarjas.json")
        with open(jpath, "w", encoding="utf-8") as f:
            json.dump(pacote, f, ensure_ascii=False, indent=2)
        with zipfile.ZipFile(out_zip, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.write(pdf_path, "livro.pdf")
            zf.write(jpath, "tarjas.json")

    doc.close()
    print(f"OK: {out_zip} ({len(tarjas)} tarjas em {total} páginas)")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--pdf", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--titulo", required=True)
    ap.add_argument("--livro-id", default="")
    ap.add_argument("--inicio", type=int, default=1)
    ap.add_argument("--preview-dir", default="")
    args = ap.parse_args()
    lid = args.livro_id or re.sub(r"[^a-z0-9]+", "_", args.titulo.lower()).strip("_") or "livro"
    process_pdf(args.pdf, args.out, args.titulo, lid, args.inicio, args.preview_dir or None)


if __name__ == "__main__":
    main()
