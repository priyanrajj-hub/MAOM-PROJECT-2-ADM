#!/usr/bin/env python3
"""
08_enrich_summaries_takeaways.py
Enriches all 15 chapters' lessons with:
  - detailed_summary (rich multi-paragraph narrative with [p. X] citations)
  - detailed_highlights (9-12 structured {title, detail, book_page} highlights)
  - key_takeaways (6-8 structured {title, takeaway, practical_action, book_page})
Strictly grounded in each chapter's transcribed book pages + DOCX revision notes.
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
LESSON_DIR = ROOT / "data" / "lessons"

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


def call_gemini(prompt: str, keys: list[str], models: list[str]) -> dict:
    last_err = None
    start = next_key_idx(len(keys))
    for attempt in range(len(keys) * len(models) * 2):
        key = keys[(start + attempt) % len(keys)]
        model = models[(attempt // len(keys)) % len(models)]
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": 0.15,
                "maxOutputTokens": 8192,
                "responseMimeType": "application/json",
            },
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(payload).encode("utf-8"),
            headers={"Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(req, timeout=90) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            return extract_json(data["candidates"][0]["content"]["parts"][0]["text"])
        except urllib.error.HTTPError as e:
            last_err = f"HTTP {e.code} ({model}): {e.read().decode('utf-8', 'ignore')[:160]}"
            time.sleep(min(8.0, 1.0 * (attempt + 1)))
        except Exception as e:
            last_err = f"{type(e).__name__} ({model}): {str(e)[:140]}"
            time.sleep(min(6.0, 1.0 * (attempt + 1)))
    raise RuntimeError(f"Failed: {last_err}")


def enrich_one(ch: int, keys: list[str], models: list[str], force: bool = False) -> tuple[int, str]:
    lpath = LESSON_DIR / f"lesson_ch{ch:02d}.json"
    lesson = json.loads(lpath.read_text(encoding="utf-8"))
    if not force and len(lesson.get("detailed_highlights", [])) >= 8 and len(lesson.get("key_takeaways", [])) >= 6:
        return ch, "cached"

    bdata = json.loads((BOOK_CH_DIR / f"ch{ch:02d}.json").read_text(encoding="utf-8"))
    mdata = json.loads((MS_DIR / f"ch{ch:02d}.json").read_text(encoding="utf-8"))
    source_parts = []
    for pg in bdata.get("pages", []):
        source_parts.append(f"[Book p. {pg.get('book_page')}]\n{pg.get('text','')}")
    source_parts.append("\n=== REVISION NOTES ===\n" + mdata["docx"]["full_text"][:12000])
    source_text = "\n".join(source_parts)

    prompt = f"""You are crafting crystal-clear, comprehensive, exam-ready Chapter Summary, Detailed Highlights, and Key Takeaways for Chapter {ch}: "{lesson['theme']}" ({lesson.get('book_page_range','')}) of "Strategic Lessons from Mahābhārata".

STRICT GROUNDING RULES:
- Use ONLY facts, stories, Sanskrit terms, quotes, and voices explicitly present in the source text below.
- Cite exact book page references like `p. 43` or `pp. 44–45`.
- Zero hallucinations, zero outside trivia, zero fluff.

Return ONLY a valid JSON object:
{{
  "detailed_summary": {{
    "overview": "<1 rich paragraph framing the chapter's central problem and thesis with page refs>",
    "core_narrative": "<2 detailed paragraphs walking chronologically through the chapter's main events, analogies, voices, and arguments with page refs>",
    "resolution_and_message": "<1 crisp paragraph summarizing the author's conclusion and core philosophical synthesis with page refs>"
  }},
  "detailed_highlights": [
    {{
      "title": "<short bold headline, 3-7 words>",
      "detail": "<2-3 sentences explaining the exact concept, quote, story, or fact from the book>",
      "book_page": "<e.g., p. 43 or pp. 44–45>"
    }}
  ],
  "key_takeaways": [
    {{
      "title": "<memorable takeaway headline>",
      "takeaway": "<clear 1-2 sentence principle distilled directly from the chapter>",
      "practical_action": "<concrete 1 sentence showing how to apply it in study, leadership, or daily life>",
      "book_page": "<e.g., p. 47>"
    }}
  ]
}}

Produce:
- `detailed_highlights`: 9 to 11 rich items covering the entire chapter from start to finish.
- `key_takeaways`: 6 to 8 high-impact actionable takeaways.

SOURCE MATERIAL:
{source_text}
"""
    res = call_gemini(prompt, keys, models)
    lesson["detailed_summary"] = res.get("detailed_summary", {})
    lesson["detailed_highlights"] = res.get("detailed_highlights", [])
    lesson["key_takeaways"] = res.get("key_takeaways", [])
    # Keep legacy summary/highlights in sync cleanly
    ds = lesson["detailed_summary"]
    if isinstance(ds, dict) and ds.get("overview"):
        lesson["summary"] = "\n\n".join(
            x for x in [ds.get("overview"), ds.get("core_narrative"), ds.get("resolution_and_message")] if x
        )
    if lesson["detailed_highlights"]:
        lesson["highlights"] = [
            f"**{h.get('title','')}:** {h.get('detail','')} ({h.get('book_page','')})"
            for h in lesson["detailed_highlights"]
        ]
    lpath.write_text(json.dumps(lesson, ensure_ascii=False, indent=2), encoding="utf-8")
    return ch, f"ok ({len(lesson['detailed_highlights'])} highlights, {len(lesson['key_takeaways'])} takeaways)"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--env-file", default=None)
    ap.add_argument("--workers", type=int, default=5)
    ap.add_argument("--models", default="gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-3.5-flash-lite")
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    keys = load_keys(args.env_file)
    models = [m.strip() for m in args.models.split(",") if m.strip()]
    print(f"Enriching detailed summaries, highlights & key takeaways for all 15 chapters (workers={args.workers})")
    t0 = time.time()
    errors = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(enrich_one, ch, keys, models, args.force): ch for ch in range(1, 16)}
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
