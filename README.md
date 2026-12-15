# Mahābhārata: Adaptive Digital Mastery (ADM) & Grounded RAG Platform

[![CI Pipeline](https://github.com/priyanrajj-hub/MAOM-PROJECT-2-ADM/actions/workflows/ci.yml/badge.svg)](https://github.com/priyanrajj-hub/MAOM-PROJECT-2-ADM/actions/workflows/ci.yml)
[![Vercel Deployment](https://img.shields.io/badge/Vercel-Deployed-success?logo=vercel&logoColor=white)](https://maom-project-2-adm.vercel.app)

An interactive, **source-grounded** learning platform and reproducible RAG content pipeline built directly from ***Strategic Lessons from Mahābhārata*** (**Amrita Vishwa Vidyapeetham, Chennai Campus • Amrita Darshanam**, Chapters 1–15, book pages 3–193) and companion revision manuscripts.

---

## Key Capabilities

- **Authentic Epic Artwork, Amrita Chennai Branding & Chapter Icons**:
  - Real bronze **Kurukṣetra Śrī Kṛṣṇa–Arjuna Chariot** hero backdrop (with graceful WebGL fallback when hardware acceleration is unavailable) and crafted circular app/browser icons (`favicon.png`, `icon-192.png`, `apple-touch-icon.png`).
  - Official **Amrita Vishwa Vidyapeetham, Chennai Campus (Vengal)** photograph and logo showcase on the Dashboard and footer.
  - **15 curated public-domain / Creative Commons Mahābhārata banners** (`960×540` WebP) and **15 crafted gold-rimmed chapter icons** (`256×256` WebP) under `frontend/public/images/`, mapped with full source/license attribution in `frontend/src/data/chapterMedia.ts` and displayed across Dashboard, Lesson, Book Reader, Quiz, Review, and Analytics.
- **Interactive Chapter Flipbook & Multi-Mode Reader (`/book/:chapterId`)**:
  - **Flipbook**: 173 clean, deduplicated WebP scanned book pages across Chapters 1–15 with 3D-feel page-turn animations, 2-page spread / 1-page toggle, zoom (`75%–175%`), keyboard & touch-swipe navigation, thumbnail strip, fullscreen mode, and automatic `localStorage` bookmarks.
  - **Readable Text**: Verbatim chapter text with `Sepia` / `Light` / `Dark` themes, `A-`/`A+` font scaling, ślokas, footnotes, and `"View scanned page →"` links.
  - **Word Notes & Teaching Slides**: In-app viewer for all 15 `.docx` revision manuscripts (sections + tables) and all 15 `.pptx` teaching decks (with speaker notes and grid view), plus direct `.docx`/`.pptx` downloads.
- **Book-Verified 15-Chapter Curriculum**: Canonical chapter titles, exact printed book page ranges, 3-part **Detailed Chapter Summaries**, **146 Detailed Chapter Highlights** (with page badges), **91 Actionable Key Takeaways**, learning objectives, character/text spotlights, 89 point-by-point complete sections, Sanskrit ślokas, key facts/numbers, comparison tables, ADM takeaways, glossaries, exam practice Q&As, and Mermaid concept maps.
- **Verified Zero-Error Quiz Banks (910 MCQs)**: **70 dual-verified MCQs** for the 8 core exam chapters (Ch. 1, 2, 4, 7, 8, 9, 12, 15) and **50 dual-verified MCQs** for the remaining 7 chapters, balanced evenly across difficulties 1–5 and option positions A–D. Every question carries a `book_page` citation, verbatim `source_quote`, and multi-sentence explanation — verified via both programmatic quote-containment checks and an independent LLM fact/ambiguity auditor.
- **On-Demand AI RAG Quiz Generator (`/api/generate-questions`)**: Generate `+5` or `+10` fresh MCQs on any chapter or topic directly from retrieved book passages. Every generated MCQ must pass verbatim quote-containment verification before reaching the user, and saves to `localStorage`.
- **Zero-Hallucination RAG AI Tutor (`/api/chat`)**:
  - Hybrid Sanskrit-normalized BM25 retrieval (`frontend/api/_rag/retriever.js`) over indexed verbatim book pages and structured revision notes (`frontend/api/_rag/rag_index.json`).
  - Handles IAST diacritics and transliteration variants (`Bhīṣma` ↔ `Bhishma`, `Kṛṣṇa` ↔ `Krishna`, `Pratijñā` ↔ `Pratijna`, `Vyādha` ↔ `Vyadha`).
  - Confidence gate automatically **abstains** on out-of-scope queries instead of hallucinating.
  - Post-generation citation validator strips any `[Ch. X, p. Y]` reference not present in the retrieved source passages.
  - Automatic fallback to deterministic **extractive RAG** excerpts if live LLM keys are absent or rate-limited.
- **Real Client-Side Persistence**: `localStorage`-backed reading progress, quiz history, missed-question retries, SM-2 spaced repetition flashcards across all 15 chapters, and live domain Analytics.

---

## Reproducible Content & RAG Pipeline (`scripts/pipeline/`)

| Script | Purpose |
| :--- | :--- |
| `01_transcribe_book.py` | Vision-OCR transcribes scanned book PDF pages (`book_full.pdf` + `chapter5 to end.pdf`) into `data/book/` with exact page numbers, ślokas, and footnotes. |
| `02_extract_manuscripts.py` | Extracts all 15 `.docx` revision manuscripts and `.pptx` teaching decks into `data/manuscripts/`. |
| `03_build_rag_index.py` | Chunks book pages + revision notes with provenance and compiles `frontend/api/_rag/rag_index.json`. |
| `04_build_lessons.py` | Generates in-depth, cited lesson JSONs and flashcards grounded strictly in each chapter's text. |
| `05_generate_and_verify_mcqs.py` | Generates 30 MCQs/chapter with dual anti-hallucination verification (quote containment + independent LLM audit). |
| `06_sync_and_audit.py` | Cleanly syncs verified lessons, questions, chapter metadata, and flashcards into `frontend/src/data/`. |
| `07_expand_mcqs.py` | Expands question banks to `50` MCQs (standard chapters) and `70` MCQs (8 core chapters) = `910` total dual-verified MCQs. |
| `08_enrich_summaries_takeaways.py` | Generates 3-part Detailed Summaries, structured Detailed Highlights, and actionable Key Takeaways across all 15 chapters. |
| `09_build_flipbook_assets.py` | Converts the 3 clean PDFs into 173 deduplicated, ordered WebP flipbook pages + per-chapter `extras.json` bundles under `frontend/public/book/`. |

---

## Environment Variables (No Hardcoded Secrets)

Configure any of these in Vercel Environment Variables or a local `.env` (never committed to git):

```bash
GEMINI_API_KEY="your_primary_gemini_key"
GEMINI_API_KEY_2="optional_secondary_gemini_key"
OPENAI_API_KEY="optional_openai_fallback_key"
```

When no LLM key is set (or quota is exhausted), `/api/chat` remains online in **Extractive RAG mode**, returning verbatim cited passages from the book and abstaining on out-of-scope queries.

---

## Local Development & Verification

```bash
# Install frontend dependencies
cd frontend && npm ci

# Run dev server (includes live /api/chat RAG middleware)
npm run dev

# Type-check & production build
npm run lint
npm run build

# Strict data, citation, RAG index, and secret scan audit
cd ..
python3 scripts/audit_data.py

# RAG retrieval, abstention, and citation-validation tests
node scripts/test_rag.mjs
```

---

## Artwork & Image Attribution

All historical paintings, Sanskrit manuscript folios, temple reliefs, and campus imagery are stored locally under `frontend/public/images/` and attributed with license and source links in `frontend/src/data/chapterMedia.ts`, lesson headers, and the collapsible footer credits drawer. Sources include Wikimedia Commons (Public Domain, CC0, CC BY-SA 3.0/4.0, CC BY 4.0) and official Amrita Vishwa Vidyapeetham Chennai campus assets.

---

## Security Note

Hardcoded API keys previously present in older revisions have been removed from source code and replaced with environment variables. If any API key was previously shared publicly or committed in git history, **rotate/revoke it** in your provider console.
