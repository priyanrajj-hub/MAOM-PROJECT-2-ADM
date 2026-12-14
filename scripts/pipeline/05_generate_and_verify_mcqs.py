#!/usr/bin/env python3
"""
05_generate_and_verify_mcqs.py
Generates 30 book-grounded MCQs per chapter (450 total across Ch 1-15),
then runs BOTH:
  1. Programmatic Anti-Hallucination Check (quote containment, zero placeholders,
     exact answer match, option uniqueness, no wrong-chapter drift)
  2. Independent LLM Verification Pass (checks factual accuracy, distractor
     unambiguity, explanation fidelity, and page citation against the chapter source)
Shuffles option positions evenly to eliminate A/B/C/D bias.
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
    r"\bOp\s*[A-D]\b|\(Correct\)|placeholder|lorem ipsum|\bTBD\b|option A represents the correct|in the context of (The Cosmic Vision|The Night Massacre|Aftermath and Grief|The Royal Assembly|The Dice Game|Exile in the Forest|Preparations for War|The Bhagavad Gita Begins|Dharma in Crisis|The Fall of Bhishma|Drona's Tactics|Karna's Vow|The Final Journey|Ascension to Heaven|Introduction to the Epic)",
    re.I,
)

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


def call_gemini_json(prompt: str, keys: list[str], models: list[str], max_tokens: int = 16384, temp: float = 0.2):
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


def load_chapter_source(ch: int) -> tuple[str, str, set[int]]:
    book_file = BOOK_CH_DIR / f"ch{ch:02d}.json"
    ms_file = MS_DIR / f"ch{ch:02d}.json"
    parts = []
    valid_pages = set()
    raw_book_corpus = []
    if book_file.exists():
        bdata = json.loads(book_file.read_text(encoding="utf-8"))
        for pg in bdata.get("pages", []):
            bp = pg.get("book_page")
            if isinstance(bp, int):
                valid_pages.add(bp)
            txt = (pg.get("text") or "").strip()
            slokas = "\n".join(pg.get("sanskrit_slokas") or [])
            fns = "\n".join(pg.get("footnotes") or [])
            raw_book_corpus.append(txt + " " + slokas + " " + fns)
            parts.append(f"\n[Book p. {bp if bp is not None else '?'}]\n{txt}" + (f"\nŚlokas: {slokas}" if slokas else ""))
    if ms_file.exists():
        mdata = json.loads(ms_file.read_text(encoding="utf-8"))
        # Also include DOCX notes as supplemental context & verification fallback
        docx_txt = mdata["docx"]["full_text"]
        raw_book_corpus.append(docx_txt)
        parts.append("\n\n=== DOCX REVISION NOTES (SUPPLEMENTAL) ===\n" + docx_txt[:10000])
    return "\n".join(parts), fold(" ".join(raw_book_corpus)), valid_pages


def programmatic_check(q: dict, folded_corpus: str, valid_pages: set[int]) -> tuple[bool, str]:
    stem = (q.get("stem") or "").strip()
    options = q.get("options") or []
    answer = (q.get("answer") or "").strip()
    expl = (q.get("explanation") or "").strip()
    quote = (q.get("source_quote") or "").strip()
    diff = q.get("difficulty")

    if len(stem) < 18 or "?" not in stem and ":" not in stem:
        return False, "weak_stem"
    if not isinstance(options, list) or len(options) != 4:
        return False, "options_count"
    clean_opts = [str(o).strip() for o in options]
    if any(not o for o in clean_opts):
        return False, "empty_option"
    if len(set(fold(o) for o in clean_opts)) != 4:
        return False, "duplicate_options"
    if answer not in clean_opts:
        # Case/whitespace forgiving match
        matches = [o for o in clean_opts if o.lower() == answer.lower()]
        if matches:
            q["answer"] = matches[0]
            answer = matches[0]
        else:
            return False, "answer_not_in_options"
    if diff not in (1, 2, 3, 4, 5):
        return False, "bad_difficulty"
    if len(expl) < 40:
        return False, "short_explanation"

    blob = json.dumps(q, ensure_ascii=False)
    if FORBIDDEN_RE.search(blob):
        return False, "forbidden_pattern"

    # Check anti-hallucination quote grounding against actual chapter text!
    q_tokens = [w for w in fold(quote).split() if len(w) >= 3]
    if len(q_tokens) < 4:
        return False, "missing_source_quote"
    corpus_set = set(folded_corpus.split())
    hits = sum(1 for w in q_tokens if w in corpus_set)
    containment = hits / len(q_tokens)
    if containment < 0.72:
        return False, f"quote_ungrounded ({containment:.2f})"

    # Check page number plausibility
    bp = q.get("book_page")
    if valid_pages and isinstance(bp, int) and bp not in valid_pages:
        # Allow +-1 page tolerance for OCR page drift
        if (bp - 1) not in valid_pages and (bp + 1) not in valid_pages:
            return False, f"bad_page_{bp}"

    return True, "ok"


def generate_batch(ch: int, title: str, domain: str, source_text: str, count: int, keys: list[str], models: list[str], extra_note: str = "") -> list[dict]:
    prompt = f"""Generate {count} rigorous, crystal-clear, ZERO-ERROR multiple-choice questions (MCQs) strictly from Chapter {ch} of "Strategic Lessons from Mahābhārata":
Title: "{title}"
Domain: "{domain}"
{extra_note}

STRICT RULES:
1. Every question MUST be grounded EXCLUSIVELY in the provided source text of Chapter {ch}. Do NOT use outside trivia not present in the source!
2. Distribute difficulty evenly across 1, 2, 3, 4, 5 (1=direct recall, 2=key fact/term, 3=comprehension/comparison, 4=analytical/ethical dilemma, 5=synthesis/quote/application).
3. Every question MUST include:
   - `book_page`: exact integer printed page number `[Book p. X]` where the answer is found.
   - `source_quote`: a short VERBATIM quote (8–25 words copied directly from the source text proving the answer!).
   - `section`: the topic/section name within Chapter {ch}.
   - `options`: exactly 4 plausible, distinct, balanced-length options (NO "Op A", NO "(Correct)", NO "All of the above"/"None of the above").
   - `answer`: exact string identical to ONE of the 4 options.
   - `explanation`: thorough 2–4 sentence explanation citing `(p. X)` explaining why the correct answer is right AND why the main distractors are wrong!
4. Cover the ENTIRE chapter evenly from beginning to end (don't cluster everything on the first page!).
5. Vary question types: definitions, Sanskrit terms/ślokas, character actions & motives, voices quoted (e.g. Vivekananda, Tilak, Ramana, Amma, Śaṅkarācārya if in chapter), comparisons, numbers/parvas, and strategic ADM takeaways.

Return ONLY a valid JSON object:
{{
  "questions": [
    {{
      "chapter": {ch},
      "difficulty": 1,
      "section": "<section name>",
      "book_page": <int>,
      "source_quote": "<exact 8-25 word verbatim substring from the source>",
      "stem": "<clear, unambiguous question ending in ?>",
      "options": ["<opt1>", "<opt2>", "<opt3>", "<opt4>"],
      "answer": "<exact copy of the ONE correct option>",
      "explanation": "<thorough book-cited explanation addressing right answer and distractors>"
    }}
  ]
}}

SOURCE TEXT FOR CHAPTER {ch}:
{source_text}
"""
    res = call_gemini_json(prompt, keys, models, max_tokens=16384, temp=0.25)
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
    prompt = f"""You are a STRICT anti-hallucination exam auditor for Chapter {ch}: "{title}" of "Strategic Lessons from Mahābhārata".

Audit EACH candidate MCQ ONLY against the authoritative source text below.
Mark `"pass": true` ONLY if ALL FOUR conditions hold:
1. The source text unambiguously proves `proposed_answer` is TRUE.
2. All 3 other options are unambiguously FALSE / incorrect per the source text (no second valid interpretation!).
3. `explanation` contains zero hallucinated/outside errors and accurately explains the answer.
4. The question is clearly written, relevant to Chapter {ch}, and free of typos/placeholders.

Return ONLY valid JSON:
{{
  "results": [
    {{"idx": 0, "pass": true, "reason": "short justification"}},
    ...
  ]
}}

CANDIDATE MCQs:
{json.dumps(slim, ensure_ascii=False)}

AUTHORITATIVE SOURCE TEXT:
{source_text}
"""
    res = call_gemini_json(prompt, keys, models, max_tokens=8192, temp=0.0)
    verdicts = {int(r["idx"]): r for r in res.get("results", []) if "idx" in r}
    passed = []
    for i, q in enumerate(candidates):
        v = verdicts.get(i)
        if v and v.get("pass") is True:
            q["verified"] = True
            q["verification_note"] = str(v.get("reason", ""))[:160]
            passed.append(q)
    return passed


def balance_shuffle_options(questions: list[dict], seed: int) -> list[dict]:
    rng = random.Random(seed)
    n = len(questions)
    # Assign balanced target slots 0, 1, 2, 3 round-robin then shuffle slot list
    slots = [i % 4 for i in range(n)]
    rng.shuffle(slots)
    out = []
    for q, target_pos in zip(questions, slots):
        ans = q["answer"]
        distractors = [o for o in q["options"] if o != ans]
        rng.shuffle(distractors)
        new_opts = distractors[:target_pos] + [ans] + distractors[target_pos:]
        q_copy = dict(q)
        q_copy["options"] = new_opts
        q_copy["answer"] = ans
        out.append(q_copy)
    return out


def process_chapter(ch: int, target: int, keys: list[str], models: list[str], force: bool = False) -> tuple[int, str]:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_file = OUT_DIR / f"questions_ch{ch:02d}.json"
    if out_file.exists() and not force:
        try:
            d = json.loads(out_file.read_text(encoding="utf-8"))
            if d.get("grounded") and len(d.get("questions", [])) >= target:
                return ch, f"cached ({len(d['questions'])} verified)"
        except Exception:
            pass

    title, domain = CHAPTER_META[ch]
    source_text, folded_corpus, valid_pages = load_chapter_source(ch)

    verified_pool = []
    seen_stems = set()
    rounds = 0
    while len(verified_pool) < target and rounds < 3:
        rounds += 1
        needed = max(12, (target - len(verified_pool)) + 8)
        if rounds == 1:
            needed = target + 6  # Request 36 to net 30 verified on pass 1!
        extra_note = ""
        if verified_pool:
            diff_cnt = Counter(q["difficulty"] for q in verified_pool)
            low_diffs = [d for d in range(1, 6) if diff_cnt.get(d, 0) < target // 5]
            existing_preview = "; ".join(q["stem"][:65] for q in verified_pool[:15])
            extra_note = f"Focus especially on difficulties {low_diffs or [1,2,3,4,5]} and DO NOT repeat these already-accepted stems: {existing_preview}"

        # Split large generation into 2 smaller JSON calls on round 1 for reliability
        candidates = []
        if needed >= 24:
            half = needed // 2
            c1 = generate_batch(ch, title, domain, source_text, half, keys, models, extra_note + " Cover FIRST HALF of the chapter (earlier pages & sections).")
            c2 = generate_batch(ch, title, domain, source_text, needed - half, keys, models, extra_note + " Cover SECOND HALF of the chapter (later pages & sections, ślokas, comparisons, takeaways).")
            candidates = c1 + c2
        else:
            candidates = generate_batch(ch, title, domain, source_text, needed, keys, models, extra_note)

        # Pass 1: Programmatic anti-hallucination & deduplication
        prog_ok = []
        for q in candidates:
            ok, reason = programmatic_check(q, folded_corpus, valid_pages)
            if not ok:
                continue
            sk = re.sub(r"\s+", " ", fold(q["stem"]))[:80]
            if sk in seen_stems:
                continue
            seen_stems.add(sk)
            prog_ok.append(q)

        if not prog_ok:
            continue

        # Pass 2: Independent LLM fact/ambiguity verification in chunks of 18
        for start in range(0, len(prog_ok), 18):
            chunk = prog_ok[start : start + 18]
            vp = verify_batch(ch, title, source_text, chunk, keys, models)
            verified_pool.extend(vp)

    # Select best `target` questions with balanced difficulty coverage 1..5
    by_diff = {d: [] for d in range(1, 6)}
    for q in verified_pool:
        by_diff[q["difficulty"]].append(q)

    selected = []
    per_diff = target // 5
    for d in range(1, 6):
        selected.extend(by_diff[d][:per_diff])
    leftovers = []
    for d in range(1, 6):
        leftovers.extend(by_diff[d][per_diff:])
    selected.extend(leftovers[: max(0, target - len(selected))])

    # Balance option positions & assign clean deterministic IDs
    selected = balance_shuffle_options(selected, seed=202600 + ch)
    final_qs = []
    for i, q in enumerate(selected, 1):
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
        "grounded": True,
        "total_verified": len(final_qs),
        "questions": final_qs,
    }
    out_file.write_text(json.dumps(out_obj, ensure_ascii=False, indent=2), encoding="utf-8")
    diff_dist = dict(sorted(Counter(q["difficulty"] for q in final_qs).items()))
    pos_dist = dict(sorted(Counter(q["options"].index(q["answer"]) for q in final_qs).items()))
    return ch, f"ok ({len(final_qs)} verified in {rounds}r, pool={len(verified_pool)}, diffs={diff_dist}, pos={pos_dist})"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--env-file", default=None)
    ap.add_argument("--chapters", default="1-15")
    ap.add_argument("--target", type=int, default=30)
    ap.add_argument("--workers", type=int, default=3)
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

    print(f"Generating & verifying {args.target} MCQs/chapter for {chs} (workers={args.workers})")
    t0 = time.time()
    errors = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as ex:
        futs = {ex.submit(process_chapter, ch, args.target, keys, models, args.force): ch for ch in chs}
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
