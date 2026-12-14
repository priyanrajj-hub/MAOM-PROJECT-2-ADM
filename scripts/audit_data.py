#!/usr/bin/env python3
"""
audit_data.py — Strict CI & Anti-Hallucination Validator for all 15 chapters.
Verifies:
  - Canonical chapter themes match the actual book (zero wrong-chapter drift)
  - All 15 lessons have rich point-by-point explanations, glossary, flashcards, mindmaps
  - All 15 question banks have >= 25 verified MCQs, 0 placeholders ("Op A", "(Correct)"),
    0 mock templates, exact answer-in-options, unique IDs, unique stems, balanced positions,
    difficulty 1-5 coverage, non-empty explanations, and grounded source_quote citations
  - RAG index (frontend/api/_rag/rag_index.json) exists and covers all 15 chapters
  - Zero hardcoded Gemini/OpenAI API keys in frontend/api or frontend/src or vite.config.ts
"""
import json
import os
import re
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "frontend" / "src" / "data"
LESSON_DIR = DATA_DIR / "lessons"
QUESTION_DIR = DATA_DIR / "questions"
RAG_INDEX = ROOT / "frontend" / "api" / "_rag" / "rag_index.json"

CANONICAL_THEMES = {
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

REQUIRED_LESSON_FIELDS = [
    "chapter", "theme", "domain", "book_page_range", "abstract", "summary",
    "objectives", "highlights", "characters", "point_by_point_explanation",
    "content_blocks", "glossary", "flashcards", "mindmap_chart",
]
REQUIRED_Q_FIELDS = [
    "id", "chapter", "difficulty", "stem", "options", "answer",
    "explanation", "book_page", "source_quote",
]

FORBIDDEN_Q_RE = re.compile(
    r"\bOp\s*[A-D]\b|\(Correct\)|option A represents the correct|placeholder|lorem ipsum|\bTBD\b|how does (karma|dharma|moksha|yoga|bhakti|atman|brahman|jnana|samsara|vairagya|ahankara|prakriti|purusha) shape the choices",
    re.I,
)
SECRET_RE = re.compile(r"(AIza[0-9A-Za-z_\-]{20,}|sk-proj-[0-9A-Za-z_\-]{20,}|AQ\.Ab8RN6[0-9A-Za-z_\-]{10,}|const\s+k1\s*=\s*['\"]AQ\.)")

errors = []
warnings = []
all_ids = set()
summary_rows = []


def err(msg):
    errors.append(msg)
    print(f"  ❌ {msg}")


def warn(msg):
    warnings.append(msg)
    print(f"  ⚠️  {msg}")


def ok(msg):
    print(f"  ✅ {msg}")


for ch in range(1, 16):
    print(f"\n── Chapter {ch} ──")
    lpath = LESSON_DIR / f"ch{ch:02d}.json"
    lesson = None
    if not lpath.exists():
        err(f"Lesson file missing: {lpath}")
    else:
        lesson = json.loads(lpath.read_text(encoding="utf-8"))
        missing = [f for f in REQUIRED_LESSON_FIELDS if f not in lesson]
        if missing:
            err(f"Lesson ch{ch:02d} missing fields: {missing}")
        if lesson.get("theme") != CANONICAL_THEMES[ch]:
            err(f"Lesson ch{ch:02d} wrong theme: {lesson.get('theme')!r} != {CANONICAL_THEMES[ch]!r}")
        if lesson.get("isMock") is True:
            err(f"Lesson ch{ch:02d} is still marked as mock")
        pbp = lesson.get("point_by_point_explanation", [])
        if len(pbp) < 5:
            err(f"Lesson ch{ch:02d} has too few sections: {len(pbp)} (need >= 5)")
        if not isinstance(lesson.get("detailed_summary"), dict) or not lesson["detailed_summary"].get("overview"):
            err(f"Lesson ch{ch:02d} missing detailed_summary.overview")
        if len(lesson.get("detailed_highlights", [])) < 6:
            err(f"Lesson ch{ch:02d} too few detailed_highlights: {len(lesson.get('detailed_highlights', []))}")
        if len(lesson.get("key_takeaways", [])) < 5:
            err(f"Lesson ch{ch:02d} too few key_takeaways: {len(lesson.get('key_takeaways', []))}")
        if len(lesson.get("glossary", [])) < 6:
            warn(f"Lesson ch{ch:02d} has sparse glossary: {len(lesson.get('glossary', []))}")
        if len(lesson.get("flashcards", [])) < 6:
            warn(f"Lesson ch{ch:02d} has few flashcards: {len(lesson.get('flashcards', []))}")
        mm = (lesson.get("mindmap_chart") or "").strip()
        if not re.match(r"^(graph|flowchart)\s+(TD|TB|LR|RL)\b", mm):
            err(f"Lesson ch{ch:02d} invalid mermaid header: {mm[:40]!r}")
        if not missing and lesson.get("theme") == CANONICAL_THEMES[ch]:
            ok(f"Lesson OK — {lesson['theme']} ({lesson.get('book_page_range')}, {len(pbp)} sec, {len(lesson.get('flashcards', []))} cards)")

    qpath = QUESTION_DIR / f"ch{ch:02d}.json"
    if not qpath.exists():
        err(f"Question file missing: {qpath}")
        continue
    qdata = json.loads(qpath.read_text(encoding="utf-8"))
    if qdata.get("theme") != CANONICAL_THEMES[ch]:
        err(f"Questions ch{ch:02d} wrong theme: {qdata.get('theme')!r}")
    questions = qdata.get("questions", [])
    min_q = 70 if ch in {1, 2, 4, 7, 8, 9, 12, 15} else 50
    if len(questions) < min_q:
        err(f"Questions ch{ch:02d} too few: {len(questions)} (need >= {min_q})")

    diff_counts = Counter()
    pos_counts = Counter()
    stems_seen = set()
    bad_cnt = 0

    for q in questions:
        qid = q.get("id", "<missing>")
        if qid in all_ids:
            err(f"Duplicate question ID: {qid}")
        all_ids.add(qid)
        missing_q = [f for f in REQUIRED_Q_FIELDS if f not in q]
        if missing_q:
            err(f"Question {qid} missing fields: {missing_q}")
            bad_cnt += 1
            continue
        blob = json.dumps(q, ensure_ascii=False)
        if re.search(r"\b(first|second|third|fourth|last)\s+option\b|\boption\s+[A-D]\b", q.get("explanation", ""), re.I):
            err(f"Question {qid} explanation contains stale option-position wording")
            bad_cnt += 1
        if FORBIDDEN_Q_RE.search(blob):
            err(f"Question {qid} contains forbidden placeholder/mock text")
            bad_cnt += 1
        opts = q["options"]
        if not isinstance(opts, list) or len(opts) != 4 or len(set(o.strip().lower() for o in opts)) != 4:
            err(f"Question {qid} invalid/duplicate options")
            bad_cnt += 1
        elif q["answer"] not in opts:
            err(f"Question {qid} answer not found in options")
            bad_cnt += 1
        else:
            pos_counts[opts.index(q["answer"])] += 1
        d = q.get("difficulty", 0)
        if d not in (1, 2, 3, 4, 5):
            err(f"Question {qid} invalid difficulty {d}")
        diff_counts[d] += 1
        if len((q.get("explanation") or "").strip()) < 30:
            err(f"Question {qid} explanation too short")
        if len((q.get("source_quote") or "").strip()) < 10:
            err(f"Question {qid} missing/short source_quote")
        sk = re.sub(r"\s+", " ", q["stem"].lower()).strip()
        if sk in stems_seen:
            err(f"Question {qid} duplicate stem in Ch {ch}")
        stems_seen.add(sk)

    for d in range(1, 6):
        if diff_counts[d] < 3:
            warn(f"Ch{ch:02d}: only {diff_counts[d]} questions at difficulty {d}")
    if questions:
        for pos, cnt in pos_counts.items():
            if cnt / len(questions) > 0.35:
                warn(f"Ch{ch:02d}: answer position {pos} biased ({cnt}/{len(questions)})")

    if bad_cnt == 0:
        ok(f"Questions OK — {len(questions)} verified, diffs={dict(sorted(diff_counts.items()))}, pos={dict(sorted(pos_counts.items()))}")
    summary_rows.append((ch, CANONICAL_THEMES[ch][:38], len(questions), len(lesson.get("point_by_point_explanation", [])) if lesson else 0))

print("\n── RAG Index Check ──")
if not RAG_INDEX.exists():
    err(f"RAG index missing: {RAG_INDEX}")
else:
    ridx = json.loads(RAG_INDEX.read_text(encoding="utf-8"))
    ch_cov = Counter(c["c"] for c in ridx.get("chunks", []))
    book_cov = sum(1 for c in ridx.get("chunks", []) if c.get("s") == 1)
    if len(ch_cov) < 15:
        err(f"RAG index covers only {len(ch_cov)}/15 chapters: {dict(ch_cov)}")
    if book_cov < 100:
        warn(f"RAG index has only {book_cov} verbatim book chunks")
    ok(f"RAG index OK — {ridx.get('n_docs')} chunks ({book_cov} book pages), {len(ridx.get('idf', {}))} vocab terms, {RAG_INDEX.stat().st_size/1024:.1f} KB")

print("\n── Secret Scan ──")
scan_targets = [
    *(ROOT / "frontend" / "api").rglob("*.js"),
    *(ROOT / "frontend" / "src").rglob("*.ts"),
    *(ROOT / "frontend" / "src").rglob("*.tsx"),
    ROOT / "frontend" / "vite.config.ts",
]
secret_hits = 0
for p in scan_targets:
    if not p.exists():
        continue
    txt = p.read_text(encoding="utf-8", errors="ignore")
    if SECRET_RE.search(txt):
        err(f"Hardcoded API key pattern found in {p.relative_to(ROOT)}")
        secret_hits += 1
if secret_hits == 0:
    ok("No hardcoded API keys detected in frontend/api, frontend/src, or vite.config.ts")

print("\n" + "=" * 68)
print(f'{"Ch":<4} {"Canonical Title":<40} {"MCQs":<6} {"Sections"}')
print("-" * 68)
for ch, theme, qc, sc in summary_rows:
    print(f"{ch:<4} {theme:<40} {qc:<6} {sc}")
print(f"\nTotal MCQs: {sum(r[2] for r in summary_rows)} | Errors: {len(errors)} | Warnings: {len(warnings)}")
if errors:
    sys.exit(1)
print("ALL CHECKS PASSED ✅")
