#!/usr/bin/env python3
"""
Gera um livro PDF fictício de 4 páginas ('A Cripta do Moleiro') em estilo D&D 5e
+ tarjas.json perfeitamente alinhado, empacotados em public/demo/cripta_moleiro_livro.zip.
Sem nenhum material protegido por direitos autorais.
"""
import json
import os
import tempfile
import zipfile
import pymupdf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_ZIP = os.path.join(ROOT, "public", "demo", "cripta_moleiro_livro.zip")
os.makedirs(os.path.dirname(OUT_ZIP), exist_ok=True)

W, H = 595.28, 793.7
PARCH = (0.96, 0.935, 0.885)
BOX_CREAM = (1.0, 0.937, 0.812)
GOLD_BG = (0.90, 0.81, 0.50)
TITLE_CLR = (0.28, 0.12, 0.12)
INK = (0.12, 0.10, 0.08)
MUTED = (0.40, 0.35, 0.28)
RULE = (0.72, 0.62, 0.44)

def norm(rect, pad=2.0):
    x0 = max(0.0, rect[0] - pad)
    y0 = max(0.0, rect[1] - pad)
    x1 = min(W, rect[2] + pad)
    y1 = min(H, rect[3] + pad)
    return {
        "x": round(x0 / W, 4),
        "y": round(y0 / H, 4),
        "w": round((x1 - x0) / W, 4),
        "h": round((y1 - y0) / H, 4),
    }

def draw_page_bg(page, pno):
    page.draw_rect(pymupdf.Rect(0, 0, W, H), color=None, fill=PARCH)
    page.draw_line((42, H - 46), (W - 42, H - 46), color=RULE, width=0.8)
    page.insert_text((W - 55, H - 30), str(pno), fontsize=10, color=MUTED, fontname="helv")
    page.insert_text((42, H - 30), "A Cripta do Moleiro — Edição Demonstrativa", fontsize=8.5, color=MUTED, fontname="helv")

def main():
    doc = pymupdf.open()
    tarjas = []

    def add_tarja(tid, pagina, rect, label, pad=2.5):
        n = norm(rect, pad=pad)
        tarjas.append({
            "id": tid,
            "pagina": pagina,
            "x": n["x"],
            "y": n["y"],
            "w": n["w"],
            "h": n["h"],
            "label": label,
            "origem": "auto",
        })

    # ================= PÁGINA 1: CAPA & INTRODUÇÃO =================
    p1 = doc.new_page(width=W, height=H)
    draw_page_bg(p1, 1)
    p1.draw_rect(pymupdf.Rect(36, 36, W - 36, H - 56), color=RULE, width=1.6)
    p1.draw_rect(pymupdf.Rect(42, 42, W - 42, H - 62), color=RULE, width=0.6)

    p1.insert_text((72, 118), "AVENTURA DEMONSTRATIVA (SEM SPOILERS)", fontsize=10, color=TITLE_CLR, fontname="hebo")
    p1.insert_text((72, 162), "A Cripta do Moleiro", fontsize=34, color=TITLE_CLR, fontname="tibo")
    p1.draw_line((72, 178), (W - 72, 178), color=TITLE_CLR, width=1.8)
    p1.insert_text((72, 205), "Um módulo fictício para testar o leitor PDF com tarjas pretas clicáveis.", fontsize=12, color=MUTED, fontname="tiro")

    # Texto seguro de gancho
    p1.insert_text((72, 255), "Como usar este livro", fontsize=16, color=TITLE_CLR, fontname="tibo")
    intro_box = pymupdf.Rect(72, 270, W - 72, 375)
    p1.draw_rect(intro_box, color=RULE, fill=BOX_CREAM, width=1.0)
    p1.insert_textbox(
        pymupdf.Rect(86, 282, W - 86, 365),
        "As caixas creme representam descrições visíveis assim que você chega a uma sala. "
        "Tudo aquilo que é segredo, detalhe oculto, armadilha, tesouro, estatística de criatura ou "
        "área do mapa não explorada fica protegido por uma tarja preta com um rótulo neutro.\n\n"
        "Toque em uma tarja preta para limpar e revelar o texto original do livro por baixo.",
        fontsize=10.5, color=INK, fontname="helv", align=0
    )

    # Sumário com uma linha sensível tarjada
    p1.insert_text((72, 420), "Sumário", fontsize=16, color=TITLE_CLR, fontname="tibo")
    p1.insert_text((72, 448), "Página 2 — Salas 1 e 2 (Entrada e Corredor)", fontsize=11, color=INK, fontname="helv")
    toc_secret = pymupdf.Rect(72, 462, W - 72, 488)
    p1.insert_text((72, 479), "Página 4 — O Cofre do Golem de Farinha (Chefe Final!)", fontsize=11, color=INK, fontname="helv")
    add_tarja("demo_p1_sumario", 1, toc_secret, "Sumário — Página 4 (Título oculto)", pad=2)

    # Plano de fundo (tarjado)
    p1.insert_text((72, 528), "Plano de Fundo (Apenas Mestre)", fontsize=16, color=TITLE_CLR, fontname="tibo")
    bg_rect = pymupdf.Rect(72, 540, W - 72, 650)
    p1.draw_rect(bg_rect, color=RULE, fill=GOLD_BG, width=0.8)
    p1.insert_textbox(
        pymupdf.Rect(86, 552, W - 86, 640),
        "SEGREDO DO MESTRE: Há vinte anos, o velho moleiro escondeu sua fortuna de moedas de prata "
        "sob as mós do porão e deixou um autômato de pedra e farinha vigiando o cofre. "
        "Os ratos-goblins entraram pela drenagem recentemente e não sabem do mecanismo secreto.",
        fontsize=10.5, color=INK, fontname="helv"
    )
    add_tarja("demo_p1_bg", 1, bg_rect, "Plano de Fundo (Spoiler do Mestre)")

    # ================= PÁGINA 2: ÁREAS 1 E 2 (2 COLUNAS) =================
    p2 = doc.new_page(width=W, height=H)
    draw_page_bg(p2, 2)

    # Coluna esquerda: Área 1
    p2.insert_text((44, 62), "1. Vestíbulo da Roda D'água", fontsize=16, color=TITLE_CLR, fontname="tibo")
    add_tarja("demo_p2_t1", 2, (42, 46, 282, 68), "Área 1 — Título oculto", pad=1.5)

    r1_box = pymupdf.Rect(44, 80, 282, 168)
    p2.draw_rect(r1_box, color=RULE, fill=BOX_CREAM, width=0.9)
    p2.insert_textbox(
        pymupdf.Rect(52, 86, 274, 164),
        "Uma escada estreita de pedra desce para uma sala úmida com cheiro de grão fermentado. "
        "Há uma mesa tombada perto da parede leste com um caderno molhado sobre ela e uma porta de madeira ao norte.",
        fontsize=9.0, color=INK, fontname="helv"
    )

    r1_gm = pymupdf.Rect(44, 180, 282, 330)
    p2.insert_textbox(
        r1_gm,
        "Ao examinar o caderno molhado (Investigação CD 10), encontra-se o registro antigo do moleiro "
        "mencionando que a comporta norte só trava quando a roda para.\n\n"
        "Detalhes ocultos: sob uma laje solta no canto sudoeste há uma bolsa com 15 po (Percepção CD 14). "
        "Não há inimigos nesta sala — é segura para descansar rapidamente.",
        fontsize=9.8, color=INK, fontname="helv"
    )
    add_tarja("demo_p2_a1_gm", 2, r1_gm, "Resolução / Detalhes (Área 1)")

    r1_desd = pymupdf.Rect(44, 344, 282, 430)
    p2.insert_text((44, 360), "Ouvindo na Porta Norte", fontsize=13, color=TITLE_CLR, fontname="tibo")
    p2.insert_textbox(
        pymupdf.Rect(44, 368, 282, 425),
        "Teste de Sabedoria (Percepção) CD 15: através da madeira úmida escuta-se o som regular "
        "de água gotejando e um raspar baixo de garras sobre pedra.",
        fontsize=9.6, color=INK, fontname="helv"
    )
    add_tarja("demo_p2_a1_ouvir", 2, r1_desd, "Escuta / Porta Norte (Toque p/ revelar)")

    # Coluna direita: Área 2
    p2.insert_text((314, 62), "2. Corredor das Armadilhas", fontsize=16, color=TITLE_CLR, fontname="tibo")
    add_tarja("demo_p2_t2", 2, (312, 46, 552, 68), "Área 2 — Título oculto", pad=1.5)

    r2_box = pymupdf.Rect(314, 80, 552, 168)
    p2.draw_rect(r2_box, color=RULE, fill=BOX_CREAM, width=0.9)
    p2.insert_textbox(
        pymupdf.Rect(324, 90, 542, 158),
        "Um corredor estreito de pedra segue para o leste com canaletas secas no chão e manchas escuras nas paredes. "
        "Ao fundo há uma pesada porta de pedra entreaberta.",
        fontsize=9.8, color=INK, fontname="helv"
    )

    r2_trap = pymupdf.Rect(314, 180, 552, 330)
    p2.insert_textbox(
        r2_trap,
        "ARMADILHA: Uma placa de pressão camuflada (Percepção CD 13) dispara um jato de água gelada e "
        "agulhas enferrujadas (Destreza CD 12 ou 1d6 de dano perfurante).\n\n"
        "Desarmar exige ferramentas de ladrão CD 12 ou travar a placa com um pé de cabra.",
        fontsize=9.8, color=INK, fontname="helv"
    )
    add_tarja("demo_p2_a2_trap", 2, r2_trap, "Resolução / Detalhes (Área 2)")

    r2_sec = pymupdf.Rect(314, 344, 552, 435)
    p2.insert_text((314, 360), "Desdobramentos", fontsize=13, color=TITLE_CLR, fontname="tibo")
    p2.insert_textbox(
        pymupdf.Rect(314, 368, 552, 430),
        "PASSAGEM SECRETA: Atrás do estandarte rasgado na parede norte (Investigação CD 14) existe uma "
        "porta estreita que dá acesso direto à Área 4.",
        fontsize=9.6, color=INK, fontname="helv"
    )
    add_tarja("demo_p2_a2_sec", 2, r2_sec, "Desdobramentos (Área 2)")

    # Caixa dourada inferior
    tip_rect = pymupdf.Rect(44, 490, 552, 600)
    p2.draw_rect(tip_rect, color=RULE, fill=GOLD_BG, width=0.9)
    p2.insert_textbox(
        pymupdf.Rect(58, 504, 538, 588),
        "Nota do Sistema DM Yourself\n\n"
        "Leia sempre apenas a caixa creme inicial. Decida o que seu personagem faz (ex.: procurar armadilhas, "
        "escutar na porta, examinar a mesa) e somente depois clique na tarja preta correspondente para "
        "ler a resolução. Assim o próprio livro original funciona como um escudo de Mestre sem spoilers.",
        fontsize=10.5, color=INK, fontname="helv"
    )

    # ================= PÁGINA 3: MAPA DA MASMORRA =================
    p3 = doc.new_page(width=W, height=H)
    draw_page_bg(p3, 3)
    p3.insert_text((44, 62), "Mapa: Subsolo do Moinho Velho", fontsize=18, color=TITLE_CLR, fontname="tibo")
    p3.insert_text((44, 82), "Toque em cada sala escura conforme explorar o local.", fontsize=10, color=MUTED, fontname="helv")

    map_frame = pymupdf.Rect(44, 102, 552, 670)
    p3.draw_rect(map_frame, color=RULE, fill=(0.91, 0.88, 0.81), width=1.4)

    # Grade leve
    for gx in range(74, 552, 30):
        p3.draw_line((gx, 102), (gx, 670), color=(0.82, 0.78, 0.70), width=0.4)
    for gy in range(132, 670, 30):
        p3.draw_line((44, gy), (552, gy), color=(0.82, 0.78, 0.70), width=0.4)

    # Sala 1 (visível inicialmente!)
    s1 = pymupdf.Rect(74, 460, 234, 620)
    p3.draw_rect(s1, color=(0.2, 0.16, 0.12), fill=(0.97, 0.95, 0.90), width=2.4)
    p3.insert_text((146, 545), "1", fontsize=22, color=TITLE_CLR, fontname="hebo")
    p3.insert_text((100, 602), "Entrada / Escada", fontsize=9, color=MUTED, fontname="helv")

    # Corredor 1 -> 2
    p3.draw_rect(pymupdf.Rect(140, 390, 168, 460), color=(0.2, 0.16, 0.12), fill=(0.97, 0.95, 0.90), width=2.0)

    # Sala 2 (tarjada no mapa)
    s2 = pymupdf.Rect(74, 240, 234, 390)
    p3.draw_rect(s2, color=(0.2, 0.16, 0.12), fill=(0.97, 0.95, 0.90), width=2.4)
    p3.insert_text((146, 322), "2", fontsize=22, color=TITLE_CLR, fontname="hebo")
    add_tarja("demo_p3_m2", 3, s2, "Mapa · Área 2", pad=4)

    # Corredor 2 -> 3
    p3.draw_rect(pymupdf.Rect(234, 300, 308, 330), color=(0.2, 0.16, 0.12), fill=(0.97, 0.95, 0.90), width=2.0)

    # Sala 3 (tarjada no mapa)
    s3 = pymupdf.Rect(308, 220, 520, 440)
    p3.draw_rect(s3, color=(0.2, 0.16, 0.12), fill=(0.97, 0.95, 0.90), width=2.4)
    p3.draw_circle((385, 330), 22, color=MUTED, fill=(0.82, 0.78, 0.70), width=1.4)
    p3.draw_circle((452, 330), 22, color=MUTED, fill=(0.82, 0.78, 0.70), width=1.4)
    p3.insert_text((408, 265), "3", fontsize=22, color=TITLE_CLR, fontname="hebo")
    add_tarja("demo_p3_m3", 3, s3, "Mapa · Área 3", pad=4)

    # Passagem secreta 2 -> 4 (S)
    p3.draw_rect(pymupdf.Rect(142, 198, 166, 240), color=(0.2, 0.16, 0.12), fill=(0.94, 0.90, 0.80), width=1.2)
    p3.insert_text((150, 224), "S", fontsize=11, color=TITLE_CLR, fontname="hebo")
    add_tarja("demo_p3_ms", 3, (132, 194, 176, 240), "?", pad=2)

    # Sala 4 (tarjada no mapa)
    s4 = pymupdf.Rect(74, 118, 250, 198)
    p3.draw_rect(s4, color=(0.2, 0.16, 0.12), fill=(0.97, 0.95, 0.90), width=2.4)
    p3.insert_text((154, 165), "4", fontsize=22, color=TITLE_CLR, fontname="hebo")
    add_tarja("demo_p3_m4", 3, s4, "Mapa · Área 4", pad=4)

    # ================= PÁGINA 4: ÁREAS 3, 4 & MONSTRO =================
    p4 = doc.new_page(width=W, height=H)
    draw_page_bg(p4, 4)

    p4.insert_text((44, 62), "3. Salão das Mós (Saqueadores)", fontsize=16, color=TITLE_CLR, fontname="tibo")
    add_tarja("demo_p4_t3", 4, (42, 46, 282, 68), "Área 3 — Título oculto", pad=1.5)

    r3_box = pymupdf.Rect(44, 80, 282, 164)
    p4.draw_rect(r3_box, color=RULE, fill=BOX_CREAM, width=0.9)
    p4.insert_textbox(
        pymupdf.Rect(54, 90, 272, 154),
        "Duas enormes mós de pedra ocupam o centro desta câmara ampla. Sacos de farinha rasgados "
        "empilham-se contra a parede sul e uma névoa branca de pó paira sob o teto baixo.",
        fontsize=9.8, color=INK, fontname="helv"
    )
    r3_gm = pymupdf.Rect(44, 176, 282, 290)
    p4.insert_textbox(
        r3_gm,
        "ENCONTRO: Três ratos-goblins saqueadores (PV 7 cada, CA 14) se escondem atrás dos sacos de farinha. "
        "Eles usam arcos curtos e tentam fugir se dois caírem.\n\n"
        "Tesouro: 42 pp e um chaveiro de bronze.",
        fontsize=9.8, color=INK, fontname="helv"
    )
    add_tarja("demo_p4_a3_gm", 4, r3_gm, "Resolução / Encontro (Área 3)")

    # Área 4
    p4.insert_text((314, 62), "4. Cofre do Golem de Farinha", fontsize=16, color=TITLE_CLR, fontname="tibo")
    add_tarja("demo_p4_t4", 4, (312, 46, 552, 68), "Área 4 — Título oculto", pad=1.5)

    r4_box = pymupdf.Rect(314, 80, 552, 164)
    p4.draw_rect(r4_box, color=RULE, fill=BOX_CREAM, width=0.9)
    p4.insert_textbox(
        pymupdf.Rect(324, 90, 542, 154),
        "Uma câmara pequena e seca guarda um baú de carvalho reforçado com ferro sobre um estrado baixo de pedra.",
        fontsize=9.8, color=INK, fontname="helv"
    )
    r4_gm = pymupdf.Rect(314, 176, 552, 290)
    p4.insert_textbox(
        r4_gm,
        "CHEFE: Ao tocar o baú, um Golem de Farinha e Pedra desperta para defender o cofre.\n\n"
        "Tesouro: 120 po, 3 sacos de prata e uma Poção de Cura.",
        fontsize=9.8, color=INK, fontname="helv"
    )
    add_tarja("demo_p4_a4_gm", 4, r4_gm, "Resolução / Chefe (Área 4)")

    # Bloco de estatística do Apêndice
    stat_rect = pymupdf.Rect(44, 340, 552, 520)
    p4.draw_rect(stat_rect, color=TITLE_CLR, fill=(0.98, 0.95, 0.89), width=1.4)
    p4.insert_text((62, 370), "Golem de Farinha e Pedra", fontsize=17, color=TITLE_CLR, fontname="tibo")
    p4.insert_textbox(
        pymupdf.Rect(62, 384, 534, 505),
        "Constructo Médio, sem tendência · Desafio 1 (200 XP)\n"
        "CA 15 (pedra) · PV 32 (solo: 24) · Deslocamento 6 m\n"
        "FOR 15 (+2)  DES 8 (-1)  CON 14 (+2)  INT 3 (-4)  SAB 10 (+0)  CAR 1 (-5)\n\n"
        "Ações — Punho de Mó: +4 para acertar, 9 (2d6+2) de dano de concussão.\n"
        "Nuvem de Pó (Recarregar 5-6): todas as criaturas a 3 m fazem Constituição CD 11 ou ficam Cegas por 1 rodada.",
        fontsize=10.2, color=INK, fontname="helv"
    )
    add_tarja("demo_p4_stat_golem", 4, stat_rect, "Apêndice · Estatísticas ocultas (Chefe)")

    pacote_tarjas = {
        "schema_version": "2.0",
        "livro_id": "cripta_do_moleiro_demo",
        "titulo": "A Cripta do Moleiro",
        "subtitulo": "Livro demonstrativo fictício (4 págs.)",
        "total_paginas": 4,
        "sumario": [
            {"titulo": "Capa e Introdução", "pagina": 1},
            {"titulo": "Salas 1 e 2", "pagina": 2},
            {"titulo": "Mapa do Subsolo", "pagina": 3},
            {"titulo": "Salas 3, 4 e Apêndice", "pagina": 4},
        ],
        "tarjas": tarjas,
    }

    with tempfile.TemporaryDirectory() as tmp:
        pdf_path = os.path.join(tmp, "livro.pdf")
        json_path = os.path.join(tmp, "tarjas.json")
        doc.save(pdf_path, deflate=True)
        doc.close()
        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(pacote_tarjas, f, ensure_ascii=False, indent=2)
        with zipfile.ZipFile(OUT_ZIP, "w", compression=zipfile.ZIP_DEFLATED) as zf:
            zf.write(pdf_path, "livro.pdf")
            zf.write(json_path, "tarjas.json")

    print(f"DEMO_ZIP_OK: {OUT_ZIP} ({os.path.getsize(OUT_ZIP)} bytes, {len(tarjas)} tarjas)")

if __name__ == "__main__":
    main()
