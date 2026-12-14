#!/usr/bin/env python3
"""
02_extract_manuscripts.py
Extracts structured text, tables, and slides from all 15 DOCX revision notes
and 15 PPTX teaching decks in manuscripts/ into data/manuscripts/chXX.json.
"""
import glob
import json
import os
import re
from pathlib import Path
from docx import Document
from pptx import Presentation

ROOT = Path(__file__).resolve().parents[2]
MANUSCRIPTS_DIR = ROOT / "manuscripts"
OUT_DIR = ROOT / "data" / "manuscripts"


def extract_docx(path: Path) -> dict:
    doc = Document(str(path))
    sections = []
    current = {"heading": "Header", "level": 0, "items": []}
    for p in doc.paragraphs:
        txt = p.text.strip()
        if not txt:
            continue
        style = p.style.name if p.style else ""
        if style.startswith("Heading"):
            try:
                lvl = int(style.split()[-1])
            except ValueError:
                lvl = 1
            if current["items"] or current["heading"] != "Header":
                sections.append(current)
            current = {"heading": txt, "level": lvl, "items": []}
        else:
            current["items"].append(txt)
    if current["items"] or current["heading"] != "Header":
        sections.append(current)

    tables = []
    for t in doc.tables:
        rows = []
        for r in t.rows:
            rows.append([re.sub(r"\s+", " ", c.text.strip()) for c in r.cells])
        if rows:
            tables.append(rows)

    full_text_parts = []
    for s in sections:
        full_text_parts.append(f"## {s['heading']}\n" + "\n".join(s["items"]))
    for ti, rows in enumerate(tables):
        t_lines = [" | ".join(row) for row in rows]
        full_text_parts.append(f"[Table {ti+1}]\n" + "\n".join(t_lines))

    full_text = "\n\n".join(full_text_parts)
    m = re.search(r"Book pages\s+(\d+)\s+to\s+(\d+)", full_text, re.I)
    page_range = [int(m.group(1)), int(m.group(2))] if m else None
    return {
        "filename": path.name,
        "page_range": page_range,
        "sections": sections,
        "tables": tables,
        "word_count": len(full_text.split()),
        "full_text": full_text,
    }


def extract_pptx(path: Path) -> dict:
    prs = Presentation(str(path))
    slides = []
    for idx, slide in enumerate(prs.slides, 1):
        texts = []
        for shape in slide.shapes:
            if shape.has_text_frame:
                t = "\n".join(p.text.strip() for p in shape.text_frame.paragraphs if p.text.strip())
                if t:
                    texts.append(t)
            if shape.has_table:
                for row in shape.table.rows:
                    vals = [re.sub(r"\s+", " ", c.text.strip()) for c in row.cells]
                    if any(vals):
                        texts.append(" | ".join(vals))
        notes = ""
        if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
            notes = slide.notes_slide.notes_text_frame.text.strip()
        if texts or notes:
            slides.append({"slide": idx, "text": "\n".join(texts), "notes": notes})
    full_text = "\n\n".join(f"[Slide {s['slide']}]\n{s['text']}" + (f"\nNotes: {s['notes']}" if s["notes"] else "") for s in slides)
    return {
        "filename": path.name,
        "slide_count": len(slides),
        "word_count": len(full_text.split()),
        "slides": slides,
        "full_text": full_text,
    }


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    for ch in range(1, 16):
        docx_matches = sorted(MANUSCRIPTS_DIR.glob(f"Chapter_{ch:02d}_*.docx"))
        pptx_matches = sorted(MANUSCRIPTS_DIR.glob(f"Chapter_{ch:02d}_*.pptx"))
        if not docx_matches:
            print(f"MISSING DOCX for ch{ch:02d}")
            continue
        docx_data = extract_docx(docx_matches[0])
        pptx_data = extract_pptx(pptx_matches[0]) if pptx_matches else None
        out = {
            "chapter": ch,
            "docx": docx_data,
            "pptx": pptx_data,
        }
        out_path = OUT_DIR / f"ch{ch:02d}.json"
        out_path.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
        print(
            f"Ch {ch:02d}: pages={docx_data['page_range']}, "
            f"docx={docx_data['word_count']}w ({len(docx_data['sections'])} sec, {len(docx_data['tables'])} tbl), "
            f"pptx={(pptx_data['word_count'] if pptx_data else 0)}w ({(pptx_data['slide_count'] if pptx_data else 0)} slides)"
        )


if __name__ == "__main__":
    main()
