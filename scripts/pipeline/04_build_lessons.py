#!/usr/bin/env python3
"""
04_build_lessons.py
Generates comprehensive, exam-ready, in-depth lesson JSON files for all 15 chapters
grounded STRICTLY in:
  - Transcribed book pages (data/book/chapters/chXX.json) — authoritative text & page numbers
  - Structured DOCX revision notes (data/manuscripts/chXX.json) — section checklists, tables, facts, practice Q&A

Outputs:
  - data/lessons/lesson_chXX.json
  - frontend/src/data/lessons/chXX.json (via 06_sync_and_audit.py)
  - frontend/src/data/flashcards.json (aggregated verified flashcards across all 15 chapters)
"""
import argparse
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
BOOK_CH_DIR = ROOT / "data" / "book" / "chapters"
MS_DIR = ROOT / "data" / "manuscripts"
OUT_DIR = ROOT / "data" / "lessons"

CHAPTER_META = {
    1: ("A Preamble to the Grand Itihāsa", "Dharma & Itihāsa"),
    2: ("Mahābhārata: A Brief Summary", "Narrative & Karma"),
    3: ("Mahābhārata: What's and What Nots", "Dharma & Ethics"),
    4: ("Dharmic Insights of a Butcher", "Karma & Duty"),
    5: ("The Unbroken Legacy", "Culture & Continuity"),
    6: ("A Timeless Itihāsa for Timely Needs", "Modern Relevance"),
    7: ("Pratijñā", "Dharma & Ethics"),
    8: ("Karṇa: The Maestro Who Went Wide of the Mark", "Leadership & Character"),
    9: ("Kingship and Polity Acumen", "Statecraft & Polity"),
    10: ("Mahābhārata in Adages", "Applied Wisdom"),
    11: ("Popular Regional Tales", "Living Traditions"),
    12: ("Strategical Silhouette of an Extraordinary Peace Mission", "Strategy & Diplomacy"),
    13: ("Yājñasenī: A Woman from Fire", "Justice & Agency"),
    14: ("Death and Deathlessness", "Philosophy & Mind"),
    15: ("The Goal of Life", "Mokṣa & Purpose"),
}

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


def next_key(keys: list[str]) -> str:
    global rr_counter
    with lock:
        idx = rr_counter % len(keys)
        rr_counter += 1
        return keys[idx]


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


def sanitize_mermaid(chart: str, ch: int, title: str) -> str:
    if not chart or not isinstance(chart, str):
        safe_title = re.sub(r'["\[\](){}<>;]', "", title)[:40]
        return f'flowchart TD\n  A["Ch.{ch}: {safe_title}"] --> B["Core Theme"]\n  B --> C["Key Lesson"]'
    c = chart.strip()
    if c.startswith("```"):
        c = re.sub(r"^```(?:mermaid)?\s*", "", c)
        c = re.sub(r"\s*```$", "", c).strip()
    lines = [ln.rstrip() for ln in c.splitlines() if ln.strip()]
    if not lines:
        return f'flowchart TD\n  A["Ch.{ch}: {title[:35]}"] --> B["Core Teaching"]'
    if not re.match(r"^(graph|flowchart)\s+(TD|TB|LR|RL)\b", lines[0]):
        lines.insert(0, "flowchart TD")
    # Ensure labels inside [...] are double-quoted cleanly with no inner double quotes or HTML tags
    cleaned = [lines[0]]
    for ln in lines[1:]:
        ln = re.sub(r"<[^>]+>", "", ln)
        # Replace unquoted labels containing parens or colons
        cleaned.append(ln)
    return "\n".join(cleaned)


def call_gemini_json(prompt: str, keys: list[str], models: list[str], max_tokens: int = 8192) -> dict:
    last_err = None
    start = keys.index(next_key(keys))
    for attempt in range(len(keys) * len(models) * 2):
        key = keys[(start + attempt) % len(keys)]
        model = models[(attempt // len(keys)) % len(models)]
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.15,
                "maxOutputTokens": max_tokens,
                "responseMimeType": "application/json",
            },
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=120) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            txt = data["candidates"][0]["content"]["parts"][0]["text"]
            return extract_json(txt)
        except urllib.error.HTTPError as e:
            body = e.read().decode("utf-8", errors="ignore")[:200]
            last_err = f"HTTP {e.code} ({model}): {body}"
            time.sleep(min(10.0, 1.0 * (attempt + 1)))
        except Exception as e:
            last_err = f"{type(e).__name__} ({model}): {str(e)[:180]}"
            time.sleep(min(8.0, 1.0 * (attempt + 1)))
    raise RuntimeError(f"Gemini JSON failed: {last_err}")


def build_chapter_source(ch: int) -> tuple[str, list[int], str]:
    book_file = BOOK_CH_DIR / f"ch{ch:02d}.json"
    ms_file = MS_DIR / f"ch{ch:02d}.json"

    parts = []
    source_pages = []
    if book_file.exists():
        bdata = json.loads(book_file.read_text(encoding="utf-8"))
        parts.append(f"=== AUTHORITATIVE TRANSCRIBED BOOK PAGES (Chapter {ch}: {CHAPTER_META[ch][0]}) ===")
        for pg in bdata.get("pages", []):
            bp = pg.get("book_page")
            if isinstance(bp, int):
                source_pages.append(bp)
            hdrs = " | ".join(pg.get("section_headings") or [])
            txt = (pg.get("text") or "").strip()
            slokas = pg.get("sanskrit_slokas") or []
            fns = pg.get("footnotes") or []
            block = f"\n[Book p. {bp if bp is not None else '?'}]{(' — ' + hdrs) if hdrs else ''}\n{txt}"
            if slokas:
                block += "\nSanskrit Ślokas:\n" + "\n".join(slokas)
            if fns:
                block += "\nFootnotes:\n" + "\n".join(fns)
            parts.append(block)

    if ms_file.exists():
        mdata = json.loads(ms_file.read_text(encoding="utf-8"))
        parts.append("\n\n=== STRUCTURED REVISION NOTES & TABLES (DOCX) ===")
        docx_text = mdata["docx"]["full_text"]
        # Keep concise — full DOCX is only 2-4k words, fits easily!
        parts.append(docx_text[:18000])

    pr = f"pp. {min(source_pages)}–{max(source_pages)}" if source_pages else "Book"
    return "\n".join(parts), sorted(set(source_pages)), pr


def build_lesson_for_chapter(ch: int, keys: list[str], models: list[str], force: bool = False) -> tuple[int, str]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_file = OUT_DIR / f"lesson_ch{ch:02d}.json"
    if out_file.exists() and not force:
        try:
            d = json.loads(out_file.read_text(encoding="utf-8"))
            if d.get("grounded") and len(d.get("point_by_point_explanation", [])) >= 5:
                return ch, "cached"
        except Exception:
            pass

    title, domain = CHAPTER_META[ch]
    source_text, source_pages, page_range_str = build_chapter_source(ch)

    prompt = f"""You are building an exhaustive, error-free, exam-ready lesson for Chapter {ch} of the book "Strategic Lessons from Mahābhārata":
Title: "{title}"
Book pages: {page_range_str}
Domain: "{domain}"

STRICT GROUNDING RULES:
- Stick 100% faithfully to the AUTHORITATIVE BOOK PAGES and DOCX REVISION NOTES below.
- Do NOT invent events, names, ślokas, quotes, or claims absent from the source text.
- Cite exact book page numbers inline like `(p. 84)` or `(pp. 84–85)` wherever supported by the transcribed book pages!
- Cover EVERY section, story, anecdote, philosophical voice (e.g., Vivekananda, Ramana Maharshi, Amma, Tilak, Gandhi, Śaṅkarācārya if mentioned in this chapter), śloka, table, and takeaway in complete, thorough, crystal-clear detail!
- Keep all node labels in `mindmap_chart` wrapped in double quotes with NO nested double quotes, NO HTML tags, and NO unquoted brackets/parentheses. Use `flowchart TD`.

Return ONLY a valid JSON object with this exact schema:
{{
  "chapter": {ch},
  "theme": "{title}",
  "domain": "{domain}",
  "book_page_range": "{page_range_str}",
  "isMock": false,
  "grounded": true,
  "estimated_read_minutes": <integer 10-30>,
  "abstract": "<2-3 crisp sentences summarizing the exact thesis of this chapter in the book>",
  "summary": "<rich 2-4 paragraph executive summary covering the full arc of the chapter from opening to conclusion, with page refs>",
  "objectives": ["<5-6 concrete, specific learning objectives from this chapter>"],
  "highlights": ["<8-10 high-yield exam takeaways / facts directly from the book, with page refs>"],
  "characters": [
    {{"name": "<person/sage/character/author ACTUALLY discussed in this chapter>", "role": "<exact role & significance in THIS chapter (1-2 sentences)>"}}
  ],
  "point_by_point_explanation": [
    {{
      "section_title": "<Descriptive section title matching the chapter's real sections — produce 6 to 10 sections covering the ENTIRE chapter!>",
      "book_pages": "<e.g., p. 43–44>",
      "points": [
        "**Key Concept:** Thorough, detailed explanation citing exact names, analogies, incidents, quotes, and `(p. X)` page references directly from the book."
      ]
    }}
  ],
  "content_blocks": [
    {{"type": "sloka_translation", "sanskrit": "<verbatim Devanagari and/or IAST verse ONLY if present in source>", "english_translation": "<exact meaning from the book>", "content": "<source text / parva / page ref>"}},
    {{"type": "key_concept", "title": "<concept name>", "content": "<deep explanation grounded in the book with page ref>"}}
  ],
  "key_facts": [
    {{"label": "<fact/number/parva/text>", "value": "<exact value from the book>"}}
  ],
  "comparisons": [
    {{
      "title": "<comparison or framework title ONLY if present in this chapter>",
      "headers": ["<col1>", "<col2>", "<col3>"],
      "rows": [["<val>", "<val>", "<val>"]]
    }}
  ],
  "adm_takeaways": [
    {{"principle": "<strategic / ethical decision-making principle>", "application": "<how the book illustrates it and how to apply it in modern leadership/life>"}}
  ],
  "glossary": [
    {{"term": "<Sanskrit or key term>", "definition": "<clear definition per the book>", "context": "<exact usage in this chapter with page ref>"}}
  ],
  "exam_practice": [
    {{"question": "<analytical / exam-style question directly from this chapter>", "answer": "<concise complete model answer grounded strictly in the book>"}}
  ],
  "flashcards": [
    {{"concept": "<short concept tag>", "question": "<active-recall question>", "answer": "<concise accurate answer citing the book (p. X)>"}}
  ],
  "mindmap_chart": "<valid Mermaid flowchart TD syntax mapping the chapter's exact structure and concepts — 8 to 14 nodes, all labels double-quoted>"
}}

Quality targets:
- `point_by_point_explanation`: 6 to 10 rich sections, 4 to 7 detailed points per section (zero fluff, zero truncation, cover EVERY topic in the chapter!).
- `characters`: 5 to 10 figures/texts actually featured in the chapter.
- `content_blocks`: include ALL major ślokas/sayings from the chapter (if the chapter quotes ślokas/adages) plus 3 to 5 `key_concept` blocks.
- `key_facts`: 6 to 12 exact facts, numbers, texts, or parvas.
- `glossary`: 10 to 16 terms.
- `adm_takeaways`: 4 to 6 principles.
- `exam_practice`: 5 to 8 Q&As.
- `flashcards`: 10 to 12 active-recall cards.
- Every single claim MUST come from the source below!

SOURCE MATERIAL:
{source_text}
"""

    data = call_gemini_json(prompt, keys, models, max_tokens=16384)
    # Enforce canonical metadata
    data["chapter"] = ch
    data["theme"] = title
    data["domain"] = domain
    data["book_page_range"] = page_range_str
    data["source_pages"] = source_pages
    data["isMock"] = False
    data["grounded"] = True
    data["mindmap_chart"] = sanitize_mermaid(data.get("mindmap_chart", ""), ch, title)

    # Ensure required lists exist
    for list_field in (
        "objectives", "highlights", "characters", "point_by_point_explanation",
        "content_blocks", "key_facts", "comparisons", "adm_takeaways",
        "glossary", "exam_practice", "flashcards",
    ):
        if not isinstance(data.get(list_field), list):
            data[list_field] = []

    out_file.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    pbp = len(data["point_by_point_explanation"])
    pts = sum(len(s.get("points", [])) for s in data["point_by_point_explanation"])
    fc = len(data["flashcards"])
    gl = len(data["glossary"])
    sz = out_file.stat().st_size / 1024
    return ch, f"ok ({sz:.1f} KB, {pbp} sections/{pts} pts, {gl} glossary, {fc} flashcards)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--env-file", default=None)
    ap.add_argument("--chapters", default="1-15")
    ap.add_argument("--workers", type=int, default=4)
    ap.add_argument("--models", default="gemini-3-flash-preview,gemini-3.1-flash-lite,gemini-flash-lite-latest")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()

    keys = load_keys(args.env_file)
    if not keys:
        print("ERROR: No Gemini keys found", file=sys.stderr)
        sys.exit(1)
    models = [m.strip() for m in args.models.split(",") if m.strip()]

    chs = []
    for part in args.chapters.split(","):
        if "-" in part:
            a, b = map(int, part.split("-"))
            chs.extend(range(a, b + 1))
        else:
            chs.append(int(part))

    print(f"Building in-depth grounded lessons for chapters {chs} (workers={args.workers})")
    t0 = time.time()
    errors = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(build_lesson_for_chapter, ch, keys, models, args.force): ch for ch in chs}
        for fut in concurrent.futures.as_completed(futs):
            ch = futs[fut]
            try:
                _, msg = fut.result()
                print(f"  [Ch {ch:02d}] {msg}", flush=True)
            except Exception as e:
                errors += 1
                print(f"  [Ch {ch:02d}] ERROR: {e}", flush=True)

    print(f"Done in {time.time()-t0:.1f}s. Errors: {errors}")
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
