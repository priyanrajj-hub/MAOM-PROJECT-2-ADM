#!/usr/bin/env python3
"""
06_sync_and_audit.py
Synchronizes verified lessons, questions, chapter metadata, and flashcards
from data/ into frontend/src/data/ cleanly (REPLACING corrupted legacy files!).
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA_LESSONS = ROOT / "data" / "lessons"
DATA_QUESTIONS = ROOT / "data" / "questions"
FE_DATA = ROOT / "frontend" / "src" / "data"
FE_LESSONS = FE_DATA / "lessons"
FE_QUESTIONS = FE_DATA / "questions"


def main():
    FE_LESSONS.mkdir(parents=True, exist_ok=True)
    FE_QUESTIONS.mkdir(parents=True, exist_ok=True)

    chapters_meta = []
    all_flashcards = []
    total_qs = 0
    total_sections = 0

    for ch in range(1, 16):
        l_src = DATA_LESSONS / f"lesson_ch{ch:02d}.json"
        q_src = DATA_QUESTIONS / f"questions_ch{ch:02d}.json"

        lesson = json.loads(l_src.read_text(encoding="utf-8"))
        qdata = json.loads(q_src.read_text(encoding="utf-8"))

        # Clean replace (no merging stale mock data!)
        (FE_LESSONS / f"ch{ch:02d}.json").write_text(
            json.dumps(lesson, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        (FE_QUESTIONS / f"ch{ch:02d}.json").write_text(
            json.dumps(qdata, ensure_ascii=False, indent=2), encoding="utf-8"
        )

        qs = qdata.get("questions", [])
        total_qs += len(qs)
        total_sections += len(lesson.get("point_by_point_explanation", []))

        chapters_meta.append({
            "chapter": ch,
            "isMock": False,
            "important": bool(qdata.get("important", False)),
            "theme": lesson["theme"],
            "domain": lesson.get("domain", "Dharma & Ethics"),
            "bookPageRange": lesson.get("book_page_range", ""),
            "estimatedReadMinutes": lesson.get("estimated_read_minutes", 18),
            "questionCount": len(qs),
            "sectionCount": len(lesson.get("point_by_point_explanation", [])),
            "flashcardCount": len(lesson.get("flashcards", [])),
            "abstract": lesson.get("abstract", ""),
        })

        for fi, card in enumerate(lesson.get("flashcards", []), 1):
            all_flashcards.append({
                "id": f"fc-ch{ch:02d}-{fi:02d}",
                "chapter": ch,
                "chapterLabel": f"Ch {ch}: {lesson['theme']}",
                "domain": lesson.get("domain", "Dharma & Ethics"),
                "concept": card.get("concept", "Key Concept"),
                "question": card.get("question", ""),
                "answer": card.get("answer", ""),
            })

    # Write typed chapters.ts module
    ts_content = (
        "export interface ChapterMeta {\n"
        "  chapter: number;\n"
        "  isMock: boolean;\n"
        "  important?: boolean;\n"
        "  theme: string;\n"
        "  domain: string;\n"
        "  bookPageRange: string;\n"
        "  estimatedReadMinutes: number;\n"
        "  questionCount: number;\n"
        "  sectionCount: number;\n"
        "  flashcardCount: number;\n"
        "  abstract: string;\n"
        "}\n\n"
        "const chaptersData: { chapters: ChapterMeta[] } = {\n"
        f"  chapters: {json.dumps(chapters_meta, ensure_ascii=False, indent=2)}\n"
        "};\n\n"
        "export default chaptersData;\n"
    )
    (FE_DATA / "chapters.ts").write_text(ts_content, encoding="utf-8")

    # Also update data/chapters/chapters.json so root data stays consistent
    (ROOT / "data" / "chapters").mkdir(parents=True, exist_ok=True)
    (ROOT / "data" / "chapters" / "chapters.json").write_text(
        json.dumps({"chapters": chapters_meta}, ensure_ascii=False, indent=2), encoding="utf-8"
    )

    # Write flashcards.json for real Spaced Repetition
    (FE_DATA / "flashcards.json").write_text(
        json.dumps({"total": len(all_flashcards), "flashcards": all_flashcards}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"SYNC COMPLETE: 15 chapters, {total_sections} detailed sections, {total_qs} verified MCQs, {len(all_flashcards)} flashcards.")


if __name__ == "__main__":
    main()
