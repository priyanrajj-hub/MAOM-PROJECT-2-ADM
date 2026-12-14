#!/usr/bin/env python3
"""
01_transcribe_book.py
Transcribes scanned PDF pages of 'Strategic Lessons from Mahabharata'
via Gemini Vision API with multi-key rotation, retry/backoff, and resumable caching.
NEVER hardcodes API keys: reads GEMINI_API_KEY_1 / GEMINI_API_KEY_2 / GEMINI_API_KEY
from environment or an external --env-file outside the repo.
"""
import argparse
import base64
import concurrent.futures
import json
import os
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
OUT_PAGES_DIR = ROOT / "data" / "book" / "pages"
OUT_DIR = ROOT / "data" / "book"

PROMPT = """Transcribe this scanned page from the book "Strategic Lessons from Mahābhārata" with 100% verbatim fidelity.
Ignore yellow highlighter marks, fingers/thumbs at the bottom, page shadows, and "Made with Xodo PDF Reader and Editor" watermarks.
Preserve all IAST Sanskrit diacritics (ā, ī, ū, ṛ, ṇ, ṭ, ḍ, ś, ṣ, ṃ, ṁ, ḥ, ñ, ṅ) and Devanāgarī ślokas accurately.

Return ONLY a valid JSON object matching this exact schema:
{
  "book_page": <integer printed at bottom of page, or null if blank/unnumbered/divider>,
  "running_header": <string header at top of page, or null>,
  "chapter_marker": <integer chapter number if explicitly shown like "Chapter 5", else null>,
  "is_divider_or_blank": <true if page is blank, cover, copyright, or only a chapter title divider>,
  "section_headings": [<list of bold/section headings on this page>],
  "text": "<complete verbatim body text in reading order, preserving paragraph breaks with \\n\\n>",
  "sanskrit_slokas": ["<any Devanagari or transliterated Sanskrit verses verbatim>"],
  "footnotes": ["<any footnote text if visible>"]
}"""

lock = threading.Lock()
rr_counter = 0


def load_keys(env_file: str | None) -> list[str]:
    env = dict(os.environ)
    if env_file and os.path.exists(env_file):
        for line in open(env_file, encoding="utf-8"):
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                k, v = line.split("=", 1)
                env.setdefault(k.strip(), v.strip().strip('"').strip("'"))
    keys = []
    for k in ("GEMINI_API_KEY_1", "GEMINI_API_KEY_2", "GEMINI_API_KEY"):
        v = env.get(k)
        if v and v not in keys:
            keys.append(v)
    return keys


def next_key_idx(n: int) -> int:
    global rr_counter
    with lock:
        idx = rr_counter % n
        rr_counter += 1
        return idx


def extract_json(raw: str) -> dict:
    s = raw.strip()
    if s.startswith("```"):
        s = re.sub(r"^```(?:json)?\s*", "", s)
        s = re.sub(r"\s*```$", "", s)
    try:
        return json.loads(s)
    except json.JSONDecodeError:
        m = re.search(r"\{.*\}", s, re.S)
        if m:
            return json.loads(m.group(0))
        raise


def transcribe_one(item: dict, keys: list[str], models: list[str], force: bool = False) -> tuple[int, str]:
    seq = item["seq"]
    out_file = OUT_PAGES_DIR / f"seq_{seq:03d}.json"
    if out_file.exists() and not force:
        try:
            existing = json.loads(out_file.read_text(encoding="utf-8"))
            if existing.get("status") == "ok":
                return seq, "cached"
        except Exception:
            pass

    img_bytes = Path(item["img"]).read_bytes()
    b64 = base64.b64encode(img_bytes).decode("ascii")

    last_err = None
    start_k = next_key_idx(len(keys))
    for attempt in range(len(keys) * len(models) * 2):
        key = keys[(start_k + attempt) % len(keys)]
        model = models[(attempt // len(keys)) % len(models)]
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
        payload = {
            "contents": [{
                "parts": [
                    {"text": PROMPT},
                    {"inline_data": {"mime_type": "image/jpeg", "data": b64}},
                ]
            }],
            "generationConfig": {
                "temperature": 0.0,
                "responseMimeType": "application/json",
            },
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = extract_json(text)
            record = {
                "seq": seq,
                "source_pdf": item["source_pdf"],
                "source_page": item["source_page"],
                "model": model,
                "status": "ok",
                **parsed,
            }
            out_file.write_text(json.dumps(record, ensure_ascii=False, indent=2), encoding="utf-8")
            return seq, f"ok ({model}, bp={parsed.get('book_page')}, chars={len(parsed.get('text') or '')})"
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")[:180]
            last_err = f"HTTP {e.code} ({model}): {body}"
            if e.code in (429, 500, 503):
                time.sleep(min(8.0, 0.8 * (attempt + 1)))
            else:
                time.sleep(0.3)
        except Exception as e:
            last_err = f"{type(e).__name__} ({model}): {str(e)[:150]}"
            time.sleep(min(6.0, 0.5 * (attempt + 1)))

    fail = {
        "seq": seq,
        "source_pdf": item["source_pdf"],
        "source_page": item["source_page"],
        "status": "error",
        "error": last_err,
    }
    out_file.write_text(json.dumps(fail, ensure_ascii=False, indent=2), encoding="utf-8")
    return seq, f"ERROR: {last_err}"


# Canonical chapter page ranges from the book / DOCX metadata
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

def assemble():
    pages = []
    for p in sorted(OUT_PAGES_DIR.glob("seq_*.json")):
        pages.append(json.loads(p.read_text(encoding="utf-8")))

    # Infer chapter sequentially using chapter_marker and book_page boundaries
    curr_ch = None
    last_bp = 0
    for pg in pages:
        if pg.get("status") != "ok":
            continue
        cm = pg.get("chapter_marker")
        bp = pg.get("book_page")
        hdr = (pg.get("running_header") or "").lower()
        txt = (pg.get("text") or "").strip()

        if isinstance(cm, int) and 1 <= cm <= 15:
            curr_ch = cm
        elif bp is not None and isinstance(bp, int):
            if 3 <= bp <= 17:
                curr_ch = 1
            elif 18 <= bp <= 33:
                curr_ch = 2
            elif 34 <= bp <= 41:
                curr_ch = 3
            elif 42 <= bp <= 49:
                curr_ch = 4
            elif 50 <= bp <= 67:
                curr_ch = 5
            elif 68 <= bp <= 81:
                curr_ch = 6
            elif 82 <= bp <= 95:
                curr_ch = 7
            elif 96 <= bp <= 107:
                curr_ch = 8
            elif 108 <= bp <= 121:
                curr_ch = 9
            elif 122 <= bp <= 135:
                curr_ch = 10
            elif 136 <= bp <= 149:
                curr_ch = 11
            elif 150 <= bp <= 163:
                curr_ch = 12
            elif 164 <= bp <= 173:
                curr_ch = 13
            elif 174 <= bp <= 185:
                curr_ch = 14
            elif 186 <= bp <= 200:
                curr_ch = 15
            last_bp = bp
        pg["chapter"] = curr_ch
        pg["chapter_title"] = CHAPTER_TITLES.get(curr_ch) if curr_ch else None

    # Save enriched per-chapter book files & full_book.md
    by_ch: dict[int, list[dict]] = {c: [] for c in range(1, 16)}
    ok_cnt = 0
    err_cnt = 0
    total_words = 0
    md_lines = ["# Strategic Lessons from Mahābhārata — Complete Transcribed Text\n"]

    for pg in pages:
        if pg.get("status") != "ok":
            err_cnt += 1
            continue
        ok_cnt += 1
        ch = pg.get("chapter")
        bp = pg.get("book_page")
        body = (pg.get("text") or "").strip()
        total_words += len(body.split())
        if ch in by_ch and body and not pg.get("is_divider_or_blank"):
            by_ch[ch].append(pg)
            md_lines.append(f"\n---\n**[Chapter {ch}: {CHAPTER_TITLES[ch]} | Book p. {bp if bp is not None else '?'} | PDF seq {pg['seq']}]**\n")
            if pg.get("section_headings"):
                md_lines.append("*Headings:* " + " | ".join(pg["section_headings"]) + "\n")
            md_lines.append(body + "\n")
            if pg.get("sanskrit_slokas"):
                md_lines.append("\n*Sanskrit Ślokas:*\n" + "\n".join(f"> {s}" for s in pg["sanskrit_slokas"]) + "\n")

    ch_dir = OUT_DIR / "chapters"
    ch_dir.mkdir(parents=True, exist_ok=True)
    summary = {"total_pages": len(pages), "ok_pages": ok_cnt, "error_pages": err_cnt, "total_words": total_words, "chapters": {}}
    for ch in range(1, 16):
        c_pages = by_ch[ch]
        bps = [p["book_page"] for p in c_pages if isinstance(p.get("book_page"), int)]
        words = sum(len((p.get("text") or "").split()) for p in c_pages)
        out = {
            "chapter": ch,
            "title": CHAPTER_TITLES[ch],
            "page_range": [min(bps), max(bps)] if bps else None,
            "page_count": len(c_pages),
            "word_count": words,
            "pages": c_pages,
        }
        (ch_dir / f"ch{ch:02d}.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
        summary["chapters"][str(ch)] = {"title": CHAPTER_TITLES[ch], "pages": len(c_pages), "page_range": out["page_range"], "words": words}

    (OUT_DIR / "full_book.md").write_text("\n".join(md_lines), encoding="utf-8")
    (OUT_DIR / "index.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nASSEMBLED: {ok_cnt}/{len(pages)} ok ({err_cnt} errors), {total_words} total words")
    for ch in range(1, 16):
        s = summary["chapters"][str(ch)]
        print(f"  Ch {ch:02d}: {s['pages']:2d} pages, range={s['page_range']}, {s['words']:4d} words — {s['title']}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--env-file", default=None)
    ap.add_argument("--workers", type=int, default=6)
    ap.add_argument("--models", default="gemini-3-flash-preview,gemini-3.1-flash-lite,gemini-flash-lite-latest")
    ap.add_argument("--force", action="store_true")
    ap.add_argument("--assemble-only", action="store_true")
    args = ap.parse_args()

    OUT_PAGES_DIR.mkdir(parents=True, exist_ok=True)
    if args.assemble_only:
        assemble()
        return

    keys = load_keys(args.env_file)
    if not keys:
        print("ERROR: No GEMINI API key found in env or --env-file", file=sys.stderr)
        sys.exit(1)
    models = [m.strip() for m in args.models.split(",") if m.strip()]
    manifest = json.loads(Path(args.manifest).read_text(encoding="utf-8"))
    print(f"Transcribing {len(manifest)} pages using {len(keys)} keys, models={models}, workers={args.workers}")

    done = 0
    errors = 0
    t0 = time.time()
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = [ex.submit(transcribe_one, item, keys, models, args.force) for item in manifest]
        for fut in concurrent.futures.as_completed(futs):
            seq, msg = fut.result()
            done += 1
            if msg.startswith("ERROR"):
                errors += 1
            if done % 15 == 0 or done == len(manifest) or msg.startswith("ERROR"):
                print(f"[{done:3d}/{len(manifest)}] seq={seq:03d} ({time.time()-t0:.1f}s) {msg}", flush=True)

    print(f"Done in {time.time()-t0:.1f}s. Errors: {errors}")
    assemble()


if __name__ == "__main__":
    main()
