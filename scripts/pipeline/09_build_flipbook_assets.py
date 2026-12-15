#!/usr/bin/env python3
"""
09_build_flipbook_assets.py
Builds ultra-fast, crisp, chapter-scoped Flipbook assets from the 3 clean PDFs:
  - part 1 - story .pdf (26 pages -> Ch 1 & Ch 2)
  - story part 2 .pdf   (25 pages -> Ch 2 cont., Ch 3, Ch 4, Ch 5 divider)
  - chapter5 to end.pdf (132 pages -> Ch 5 to Ch 15)

Outputs:
  - frontend/public/book/chXX/p_NNN.webp  (clean, sorted scanned book pages)
  - frontend/public/book/chXX/extras.json (pages metadata + readable verbatim text + DOCX Word notes + PPTX slides)
  - frontend/public/book/manifest.json    (index of all 15 chapters' book assets)
"""
import glob
import io
import json
import os
import re
from pathlib import Path

import pymupdf
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BOOK_CH_DIR = ROOT / "data" / "book" / "chapters"
BOOK_PAGES_DIR = ROOT / "data" / "book" / "pages"
MS_DIR = ROOT / "data" / "manuscripts"
MANUSCRIPTS_DIR = ROOT / "manuscripts"
OUT_BOOK = ROOT / "frontend" / "public" / "book"

CHAPTER_TITLES = {
    1: "A Preamble to the Grand Itihāsa",
    2: "Mahābhārata: A Brief Summary",
    3: "Mahābhārata: What's and What Nots",
    4: "Dharmic Insights of a Butcher",
    5: "The Unbroken Legacy",
    6: "A Timeless Itihāsa for Timely Needs",
    7: "Pratijñā",
    8: "Karṇa: The Maestro Who Went Wide of the Mark",
    9: "Kingship and Polity Acumen",
    10: "Mahābhārata in Adages",
    11: "Popular Regional Tales",
    12: "Strategical Silhouette of an Extraordinary Peace Mission",
    13: "Yājñasenī: A Woman from Fire",
    14: "Death and Deathlessness",
    15: "The Goal of Life",
}

SKIP_RAW_PAGES = {
    ("p1", 1),   # blank cover edge
    ("p1", 17),  # reverse bleed-through of p.15
    ("p1", 19),  # blank reverse of Ch 2 divider
    ("p2", 11),  # blank reverse of Ch 3 divider
    ("p2", 18),  # reverse bleed-through of Ch 4 divider
}

GITHUB_RAW_BASE = "https://raw.githubusercontent.com/priyanrajj-hub/MAOM-PROJECT-2-ADM/main/manuscripts"


def page_to_webp_bytes(page: pymupdf.Page, target_width: int = 920, quality: int = 72) -> tuple[bytes, int, int]:
    zoom = target_width / max(page.rect.width, 1)
    pm = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), colorspace=pymupdf.csRGB, alpha=False)
    img = Image.frombytes("RGB", [pm.width, pm.height], pm.samples)
    buf = io.BytesIO()
    img.save(buf, format="WEBP", quality=quality, method=5)
    return buf.getvalue(), pm.width, pm.height


def infer_chapter_from_bp(bp: int | None) -> int | None:
    if not isinstance(bp, int):
        return None
    ranges = [
        (1, 3, 17), (2, 18, 33), (3, 34, 41), (4, 42, 49), (5, 50, 67),
        (6, 68, 81), (7, 82, 95), (8, 96, 107), (9, 108, 121), (10, 122, 135),
        (11, 136, 149), (12, 150, 163), (13, 164, 173), (14, 174, 185), (15, 186, 200),
    ]
    for ch, lo, hi in ranges:
        if lo <= bp <= hi:
            return ch
    return None


def main():
    OUT_BOOK.mkdir(parents=True, exist_ok=True)

    # Load OCR records indexed by seq 1..181
    ocr = {}
    for f in sorted(glob.glob(str(BOOK_PAGES_DIR / "seq_*.json"))):
        d = json.loads(Path(f).read_text(encoding="utf-8"))
        ocr[d["seq"]] = d

    p1 = pymupdf.open(str(ROOT / "part 1 - story .pdf"))
    p2 = pymupdf.open(str(ROOT / "story part 2 .pdf"))
    p3 = pymupdf.open(str(ROOT / "chapter5 to end.pdf"))

    # Assemble linear page list aligned with OCR seq 1..181 plus Ch 5 divider p2#25
    entries = []
    # p1[1..25] -> seq 1..25
    for i in range(1, len(p1)):
        entries.append(("p1", i + 1, p1[i], ocr.get(i)))
    # p2[0..23] -> seq 26..49
    for i in range(len(p2) - 1):
        entries.append(("p2", i + 1, p2[i], ocr.get(26 + i)))
    # p2[24] -> Ch 5 divider cover (unnumbered)
    entries.append(("p2", 25, p2[24], {"chapter_marker": 5, "is_divider_or_blank": True, "book_page": None}))
    # p3[0..131] -> seq 50..181
    for i in range(len(p3)):
        entries.append(("p3", i + 1, p3[i], ocr.get(50 + i)))

    # Group pages into chapters 1..15
    by_ch: dict[int, list[dict]] = {c: [] for c in range(1, 16)}
    curr_ch = 1
    skipped = 0
    for src, src_pg, page_obj, meta in entries:
        if (src, src_pg) in SKIP_RAW_PAGES:
            skipped += 1
            continue
        meta = meta or {}
        cm = meta.get("chapter_marker")
        bp = meta.get("book_page")
        is_div = bool(meta.get("is_divider_or_blank"))
        if isinstance(cm, int) and 1 <= cm <= 15:
            curr_ch = cm
        elif bp is not None:
            inferred = infer_chapter_from_bp(bp)
            if inferred:
                curr_ch = inferred
        # Skip truly blank unnumbered non-divider pages inside p3 if any
        if not is_div and bp is None and len((meta.get("text") or "").strip()) < 20:
            skipped += 1
            continue
        by_ch[curr_ch].append({
            "src": src,
            "src_page": src_pg,
            "page_obj": page_obj,
            "book_page": bp if isinstance(bp, int) else None,
            "is_divider": is_div,
            "heading": (meta.get("section_headings") or [None])[0],
        })

    # Clean old outputs so re-runs are deterministic
    for ch in range(1, 16):
        ch_dir = OUT_BOOK / f"ch{ch:02d}"
        if ch_dir.exists():
            for old in ch_dir.glob("*.webp"):
                old.unlink()
        ch_dir.mkdir(parents=True, exist_ok=True)

    manifest_chapters = []
    total_bytes = 0
    total_pages = 0

    for ch in range(1, 16):
        items = by_ch[ch]
        # Keep at most 1 clean divider cover, deduplicate duplicate scanned book pages (e.g. Ch 1 p.4/5, Ch 2 p.24/25)
        dividers = [x for x in items if x["is_divider"]][:1]
        for dv in dividers:
            dv["book_page"] = None  # dividers never override numbered page ranges (fixes Ch 7 pp. 83-94)
        seen_bps = set()
        numbered = []
        for x in sorted([x for x in items if not x["is_divider"] and x["book_page"] is not None], key=lambda x: x["book_page"]):
            if x["book_page"] in seen_bps:
                continue
            seen_bps.add(x["book_page"])
            numbered.append(x)
        other = [x for x in items if not x["is_divider"] and x["book_page"] is None]
        ordered = dividers + other[:1] + numbered + other[1:]

        ch_dir = OUT_BOOK / f"ch{ch:02d}"
        pages_meta = []
        ch_bytes = 0
        for idx, it in enumerate(ordered, 1):
            webp_bytes, w, h = page_to_webp_bytes(it["page_obj"], target_width=920, quality=72)
            fname = f"p_{idx:03d}.webp"
            (ch_dir / fname).write_bytes(webp_bytes)
            ch_bytes += len(webp_bytes)
            bp = it["book_page"]
            label = "Chapter Cover" if it["is_divider"] else (f"Page {bp}" if bp is not None else f"Sheet {idx}")
            pages_meta.append({
                "index": idx,
                "url": f"/book/ch{ch:02d}/{fname}",
                "bookPage": bp,
                "label": label,
                "isDivider": it["is_divider"],
                "heading": it["heading"],
                "width": w,
                "height": h,
            })

        total_bytes += ch_bytes
        total_pages += len(pages_meta)
        bps = [p["bookPage"] for p in pages_meta if isinstance(p["bookPage"], int)]
        pr_str = f"pp. {min(bps)}–{max(bps)}" if bps else ""

        # Load readable verbatim text
        book_ch_path = BOOK_CH_DIR / f"ch{ch:02d}.json"
        readable_pages = []
        if book_ch_path.exists():
            bc = json.loads(book_ch_path.read_text(encoding="utf-8"))
            for pg in sorted(bc.get("pages", []), key=lambda p: p.get("book_page") if isinstance(p.get("book_page"), int) else 9999):
                readable_pages.append({
                    "bookPage": pg.get("book_page"),
                    "headings": pg.get("section_headings") or [],
                    "text": (pg.get("text") or "").strip(),
                    "slokas": pg.get("sanskrit_slokas") or [],
                    "footnotes": pg.get("footnotes") or [],
                })

        # Load DOCX & PPTX structured data
        ms_path = MS_DIR / f"ch{ch:02d}.json"
        docx_data = None
        pptx_data = None
        docx_url = None
        pptx_url = None
        if ms_path.exists():
            ms = json.loads(ms_path.read_text(encoding="utf-8"))
            d_raw = ms.get("docx") or {}
            docx_data = {
                "filename": d_raw.get("filename"),
                "pageRange": d_raw.get("page_range"),
                "wordCount": d_raw.get("word_count"),
                "sections": d_raw.get("sections") or [],
                "tables": d_raw.get("tables") or [],
            }
            if d_raw.get("filename"):
                docx_url = f"{GITHUB_RAW_BASE}/{d_raw['filename']}"
            p_raw = ms.get("pptx") or {}
            if p_raw:
                pptx_data = {
                    "filename": p_raw.get("filename"),
                    "slideCount": p_raw.get("slide_count"),
                    "slides": p_raw.get("slides") or [],
                }
                if p_raw.get("filename"):
                    pptx_url = f"{GITHUB_RAW_BASE}/{p_raw['filename']}"

        extras = {
            "chapter": ch,
            "title": CHAPTER_TITLES[ch],
            "pageRange": pr_str,
            "pageCount": len(pages_meta),
            "pages": pages_meta,
            "readablePages": readable_pages,
            "docx": docx_data,
            "pptx": pptx_data,
            "downloads": {
                "docxUrl": docx_url,
                "pptxUrl": pptx_url,
            },
        }
        (ch_dir / "extras.json").write_text(
            json.dumps(extras, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
        )

        manifest_chapters.append({
            "chapter": ch,
            "title": CHAPTER_TITLES[ch],
            "pageRange": pr_str,
            "pageCount": len(pages_meta),
            "slideCount": pptx_data["slideCount"] if pptx_data else 0,
            "hasDocx": bool(docx_data),
            "coverUrl": pages_meta[0]["url"] if pages_meta else None,
            "extrasUrl": f"/book/ch{ch:02d}/extras.json",
        })
        print(f"  Ch {ch:02d}: {len(pages_meta):2d} pages ({pr_str}), {ch_bytes/1024:6.0f} KB, slides={pptx_data['slideCount'] if pptx_data else 0} — {CHAPTER_TITLES[ch]}")

    manifest = {
        "bookTitle": "Strategic Lessons from Mahābhārata",
        "totalPages": total_pages,
        "totalSizeMB": round(total_bytes / (1024 * 1024), 2),
        "chapters": manifest_chapters,
    }
    (OUT_BOOK / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nDONE: {total_pages} crisp WebP pages ({total_bytes/1024/1024:.2f} MB), skipped {skipped} blank/bleed-through pages.")


if __name__ == "__main__":
    main()
