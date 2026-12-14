#!/usr/bin/env python3
"""
07_expand_mcqs.py
Tops up existing verified chapter MCQ banks to target counts:
  - 70 dual-verified MCQs for the 8 core/important chapters: 1, 2, 4, 7, 8, 9, 12, 15
  - 50 dual-verified MCQs for the remaining 7 chapters: 3, 5, 6, 10, 11, 13, 14
Total: 910 verified MCQs!
Preserves all existing verified MCQs, avoids duplicate/similar stems, runs
BOTH programmatic quote-containment checking (>= 0.72) AND independent temp-0.0
LLM fact/ambiguity verification, rejects stale option-position wording in explanations,
and rebalances A/B/C/D answer positions evenly.
"""
import argparse
import concurrent.futures
import json
import os
import random
import re
import sys
import threading
import time
import unicodedata
import urllib.error
import urllib.request
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BOOK_CH_DIR = ROOT / "data" / "book" / "chapters"
MS_DIR = ROOT / "data" / "manuscripts"
OUT_DIR = ROOT / "data" / "questions"

IMPORTANT_CHAPTERS = {1, 2, 4, 7, 8, 9, 12, 15}
TARGETS = {ch: (70 if ch in IMPORTANT_CHAPTERS else 50) for ch in range(1, 16)}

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

FORBIDDEN_RE = re.compile(
    r"\bOp\s*[A-D]\b|\(Correct\)|placeholder|lorem ipsum|\bTBD\b|option A represents the correct",
    re.I,
)
POS_EXPL_RE = re.compile(r"\b(first|second|third|fourth|last)\s+option\b|\boption\s+[A-D]\b", re.I)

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


def fold(s: str) -> str:
    s = unicodedata.normalize("NFD", str(s or "").lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9\s]", " ", s)


def stem_signature(stem: str) -> set[str]:
    return {w for w in fold(stem).split() if len(w) >= 4}


def is_too_similar(stem: str, existing_sigs: list[set[str]]) -> bool:
    sig = stem_signature(stem)
    if len(sig) < 3:
        return True
    for es in existing_sigs:
        if not es:
            continue
        inter = len(sig & es)
        union = len(sig | es)
        if union > 0 and (inter / union) >= 0.72:
            return True
    return False


def extract_json(raw: str):
    s = raw.strip()
    if s.startswith("```"):
        s = re.sub(r"^```(?:json)?\s*", "", s)
        s = re.sub(r"\s*```$", "", s)
    try:
        return json.loads(s)
    except json.JSONDecodeError:
        m = re.search(r"(\{.*\}|\[.*\])", s, re.S)
        if m:
            return json.loads(m.group(0))
        raise


def call_gemini_json(prompt: str, keys: list[str], models: list[str], max_tokens: int = 16384, temp: float = 0.35):
    last_err = None
    start = next_key_idx(len(keys))
    for attempt in range(len(keys) * len(models) * 2):
        key = keys[(start + attempt) % len(keys)]
        model = models[(attempt // len(keys)) % len(models)]
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
        payload = {
            "contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {
                "temperature": temp,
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
            body = e.read().decode("utf-8", errors="ignore")[:180]
            last_err = f"HTTP {e.code} ({model}): {body}"
            time.sleep(min(10.0, 1.0 * (attempt + 1)))
        except Exception as e:
            last_err = f"{type(e).__name__} ({model}): {str(e)[:160]}"
            time.sleep(min(8.0, 1.0 * (attempt + 1)))
    raise RuntimeError(f"Gemini JSON failed: {last_err}")


def load_chapter_source(ch: int) -> tuple[str, set[str], set[int]]:
    book_file = BOOK_CH_DIR / f"ch{ch:02d}.json"
    ms_file = MS_DIR / f"ch{ch:02d}.json"
    parts = []
    valid_pages = set()
    corpus_chunks = []
    if book_file.exists():
        bdata = json.loads(book_file.read_text(encoding="utf-8"))
        for pg in bdata.get("pages", []):
            bp = pg.get("book_page")
            if isinstance(bp, int):
                valid_pages.add(bp)
            txt = (pg.get("text") or "").strip()
            slokas = "\n".join(pg.get("sanskrit_slokas") or [])
            fns = "\n".join(pg.get("footnotes") or [])
            corpus_chunks.append(txt + " " + slokas + " " + fns)
            parts.append(f"\n[Book p. {bp if bp is not None else '?'}]\n{txt}" + (f"\nŚlokas: {slokas}" if slokas else ""))
    if ms_file.exists():
        mdata = json.loads(ms_file.read_text(encoding="utf-8"))
        docx_txt = mdata["docx"]["full_text"]
        corpus_chunks.append(docx_txt)
        parts.append("\n\n=== DOCX REVISION NOTES & TABLES (SUPPLEMENTAL) ===\n" + docx_txt[:14000])
    corpus_words = set(fold(" ".join(corpus_chunks)).split())
    return "\n".join(parts), corpus_words, valid_pages


def programmatic_check(q: dict, corpus_words: set[str], valid_pages: set[int]) -> bool:
    stem = str(q.get("stem") or "").strip()
    opts = q.get("options") or []
    ans = str(q.get("answer") or "").strip()
    expl = str(q.get("explanation") or "").strip()
    quote = str(q.get("source_quote") or "").strip()
    diff = q.get("difficulty")

    if len(stem) < 18 or ("?" not in stem and ":" not in stem):
        return False
    if not isinstance(opts, list) or len(opts) != 4:
        return False
    clean_opts = [str(o).strip() for o in opts]
    if any(not o for o in clean_opts) or len(set(fold(o) for o in clean_opts)) != 4:
        return False
    if ans not in clean_opts:
        m = [o for o in clean_opts if o.lower() == ans.lower()]
        if not m:
            return False
        q["answer"] = m[0]
    if diff not in (1, 2, 3, 4, 5):
        return False
    if len(expl) < 35 or POS_EXPL_RE.search(expl):
        return False
    if FORBIDDEN_RE.search(json.dumps(q, ensure_ascii=False)):
        return False
    q_tokens = [w for w in fold(quote).split() if len(w) >= 3]
    if len(q_tokens) < 4:
        return False
    if sum(1 for w in q_tokens if w in corpus_words) / len(q_tokens) < 0.72:
        return False
    bp = q.get("book_page")
    if valid_pages and isinstance(bp, int) and bp not in valid_pages and (bp - 1) not in valid_pages and (bp + 1) not in valid_pages:
        return False
    return True


def generate_batch(ch: int, title: str, domain: str, source_text: str, count: int, existing_stems: list[str], keys: list[str], models: list[str], focus_hint: str) -> list[dict]:
    avoid_list = "\n".join(f"- {s[:95]}" for s in existing_stems[-60:])
    prompt = f"""Generate {count} BRAND-NEW, rigorous, ZERO-ERROR MCQs strictly from Chapter {ch} of "Strategic Lessons from Mahābhārata":
Title: "{title}" | Domain: "{domain}"
Focus: {focus_hint}

DO NOT repeat or closely paraphrase ANY of these existing questions:
{avoid_list}

STRICT RULES:
1. Ground every question EXCLUSIVELY in the source text below. Zero outside trivia!
2. Distribute difficulties across 1, 2, 3, 4, 5 (recall, key facts, comprehension/comparison, ethical dilemma/analysis, synthesis/quote/ADM application).
3. Include exact `book_page` (integer `[Book p. X]`), short verbatim `source_quote` (8–25 words copied directly from source), and `section`.
4. Provide exactly 4 plausible, distinct, balanced-length options (NO "Op A", NO "(Correct)", NO "All/None of the above").
5. `explanation` (2–4 sentences) MUST cite `(p. X)` and explain why the right answer holds and distractors fail — NEVER say "first option", "second option", "Option A/B/C/D"!
6. Target fresh details not covered above: footnotes, secondary figures, specific Sanskrit terms/adages, comparisons, numbers, parvas, and practical ADM scenarios.

Return ONLY valid JSON:
{{
  "questions": [
    {{
      "chapter": {ch},
      "difficulty": 2,
      "section": "<section name>",
      "book_page": <int>,
      "source_quote": "<8-25 word verbatim substring>",
      "stem": "<clear question ending in ?>",
      "options": ["<opt1>", "<opt2>", "<opt3>", "<opt4>"],
      "answer": "<exact copy of ONE correct option>",
      "explanation": "<book-cited explanation with zero option-position references>"
    }}
  ]
}}

SOURCE TEXT:
{source_text}
"""
    res = call_gemini_json(prompt, keys, models, max_tokens=16384, temp=0.38)
    return res.get("questions", []) if isinstance(res, dict) else (res if isinstance(res, list) else [])


def verify_batch(ch: int, title: str, source_text: str, candidates: list[dict], keys: list[str], models: list[str]) -> list[dict]:
    slim = [
        {
            "idx": i,
            "stem": q["stem"],
            "options": q["options"],
            "proposed_answer": q["answer"],
            "book_page": q.get("book_page"),
            "source_quote": q.get("source_quote"),
            "explanation": q["explanation"],
        }
        for i, q in enumerate(candidates)
    ]
    prompt = f"""You are a STRICT anti-hallucination exam auditor for Chapter {ch}: "{title}".
Audit EACH candidate MCQ strictly against the source text below.
Return `"pass": true` ONLY if:
1. The source text unambiguously proves `proposed_answer` is TRUE.
2. All 3 other options are unambiguously FALSE (zero ambiguity).
3. `explanation` is factually accurate with zero outside hallucination and zero "first/second/option A" references.
4. Question is clear, well-written, and faithful to Chapter {ch}.

Return ONLY valid JSON: {{"results": [{{"idx": 0, "pass": true, "reason": "short"}}]}}

CANDIDATES:
{json.dumps(slim, ensure_ascii=False)}

SOURCE TEXT:
{source_text}
"""
    res = call_gemini_json(prompt, keys, models, max_tokens=8192, temp=0.0)
    raw_list = res.get("results", []) if isinstance(res, dict) else (res if isinstance(res, list) else [])
    verdicts = {int(r["idx"]): r for r in raw_list if isinstance(r, dict) and "idx" in r}
    passed = []
    for i, q in enumerate(candidates):
        v = verdicts.get(i)
        if v and v.get("pass") is True:
            q["verified"] = True
            passed.append(q)
    return passed


def balance_shuffle_options(questions: list[dict], seed: int) -> list[dict]:
    rng = random.Random(seed)
    slots = [i % 4 for i in range(len(questions))]
    rng.shuffle(slots)
    out = []
    for q, target_pos in zip(questions, slots):
        ans = q["answer"]
        dists = [o for o in q["options"] if o != ans]
        rng.shuffle(dists)
        nc = dict(q)
        nc["options"] = dists[:target_pos] + [ans] + dists[target_pos:]
        out.append(nc)
    return out


def expand_chapter(ch: int, keys: list[str], models: list[str]) -> tuple[int, str]:
    target = TARGETS[ch]
    title, domain = CHAPTER_META[ch]
    qfile = OUT_DIR / f"questions_ch{ch:02d}.json"
    existing_obj = json.loads(qfile.read_text(encoding="utf-8"))
    pool = list(existing_obj.get("questions", []))
    if len(pool) >= target:
        return ch, f"already at {len(pool)}/{target}"

    source_text, corpus_words, valid_pages = load_chapter_source(ch)
    sigs = [stem_signature(q["stem"]) for q in pool]
    stems_txt = [q["stem"] for q in pool]

    rounds = 0
    while len(pool) < target and rounds < 4:
        rounds += 1
        needed = target - len(pool)
        diff_cnt = Counter(q["difficulty"] for q in pool)
        low_diffs = [d for d in range(1, 6) if diff_cnt.get(d, 0) < (target // 5)]
        batch_req = min(22, needed + 6)
        focus_parts = [
            f"Prioritize difficulties {low_diffs or [1, 2, 3, 4, 5]}.",
            "Mine deeper nuances, comparisons, Sanskrit terminology, ślokas, secondary examples, footnotes, and applied ADM scenarios.",
        ]
        # Split into 2 diverse requests if we need a lot
        candidates = []
        if needed >= 26:
            c1 = generate_batch(ch, title, domain, source_text, 18, stems_txt, keys, models, " ".join(focus_parts) + " Focus on FIRST HALF of the chapter (exact facts, definitions, quotes, narrative details).")
            c2 = generate_batch(ch, title, domain, source_text, 18, stems_txt + [x.get("stem", "") for x in c1], keys, models, " ".join(focus_parts) + " Focus on SECOND HALF of the chapter (analysis, voices, comparisons, ADM takeaways, conclusions).")
            candidates = c1 + c2
        else:
            candidates = generate_batch(ch, title, domain, source_text, batch_req, stems_txt, keys, models, " ".join(focus_parts))

        prog_ok = []
        for q in candidates:
            if not programmatic_check(q, corpus_words, valid_pages):
                continue
            if is_too_similar(q["stem"], sigs):
                continue
            sigs.append(stem_signature(q["stem"]))
            stems_txt.append(q["stem"])
            prog_ok.append(q)

        if not prog_ok:
            continue

        for s in range(0, len(prog_ok), 18):
            verified = verify_batch(ch, title, source_text, prog_ok[s : s + 18], keys, models)
            for vq in verified:
                if len(pool) < target:
                    pool.append(vq)

    pool = balance_shuffle_options(pool[:target], seed=202612 + ch)
    final_qs = []
    for i, q in enumerate(pool, 1):
        final_qs.append({
            "id": f"ch{ch:02d}-q{i:02d}",
            "chapter": ch,
            "domain": domain,
            "difficulty": int(q["difficulty"]),
            "section": str(q.get("section") or title)[:120],
            "book_page": q.get("book_page") if isinstance(q.get("book_page"), int) else None,
            "source_quote": str(q.get("source_quote") or "").strip(),
            "stem": str(q["stem"]).strip(),
            "options": [str(o).strip() for o in q["options"]],
            "answer": str(q["answer"]).strip(),
            "explanation": str(q["explanation"]).strip(),
            "verified": True,
        })

    out_obj = {
        "chapter": ch,
        "theme": title,
        "domain": domain,
        "important": ch in IMPORTANT_CHAPTERS,
        "grounded": True,
        "total_verified": len(final_qs),
        "questions": final_qs,
    }
    qfile.write_text(json.dumps(out_obj, ensure_ascii=False, indent=2), encoding="utf-8")
    dc = dict(sorted(Counter(q["difficulty"] for q in final_qs).items()))
    pc = dict(sorted(Counter(q["options"].index(q["answer"]) for q in final_qs).items()))
    return ch, f"ok ({len(final_qs)}/{target}, {'CORE' if ch in IMPORTANT_CHAPTERS else 'STD'}, {rounds}r, diffs={dc}, pos={pc})"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--env-file", default=None)
    ap.add_argument("--chapters", default="1-15")
    ap.add_argument("--workers", type=int, default=5)
    ap.add_argument("--models", default="gemini-3.1-flash-lite,gemini-flash-lite-latest,gemini-3.5-flash-lite")
    args = ap.parse_args()

    keys = load_keys(args.env_file)
    if not keys:
        print("ERROR: No Gemini keys", file=sys.stderr)
        sys.exit(1)
    models = [m.strip() for m in args.models.split(",") if m.strip()]
    chs = []
    for part in args.chapters.split(","):
        if "-" in part:
            a, b = map(int, part.split("-"))
            chs.extend(range(a, b + 1))
        else:
            chs.append(int(part))

    print(f"Expanding MCQs to 50 (standard) / 70 (important) for chapters {chs} (target total={sum(TARGETS[c] for c in chs)})")
    t0 = time.time()
    errors = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(expand_chapter, ch, keys, models): ch for ch in chs}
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
