#!/usr/bin/env python3
"""
03_build_rag_index.py
Builds the grounded hybrid RAG index (Sanskrit-normalized BM25 + exact provenance)
from:
  1. Transcribed book pages (data/book/chapters/chXX.json) — PRIMARY AUTHORITATIVE SOURCE
  2. Structured DOCX revision notes (data/manuscripts/chXX.json) — SUPPLEMENTARY STUDY SOURCE
Outputs:
  - data/rag/chunks.jsonl
  - frontend/api/_rag/rag_index.json  (compact index loaded by Vercel /api/chat & Vite middleware)
"""
import json
import math
import re
import unicodedata
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BOOK_CH_DIR = ROOT / "data" / "book" / "chapters"
MS_DIR = ROOT / "data" / "manuscripts"
OUT_DATA_RAG = ROOT / "data" / "rag"
OUT_API_RAG = ROOT / "frontend" / "api" / "_rag"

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

STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "been", "being", "but", "by",
    "can", "did", "do", "does", "for", "from", "had", "has", "have", "he",
    "her", "here", "him", "his", "how", "i", "if", "in", "into", "is", "it",
    "its", "may", "me", "more", "most", "my", "no", "not", "of", "on", "one",
    "or", "other", "our", "out", "she", "should", "so", "some", "such", "than",
    "that", "the", "their", "them", "then", "there", "these", "they", "this",
    "those", "to", "too", "up", "us", "very", "was", "we", "were", "what",
    "when", "where", "which", "who", "whom", "why", "will", "with", "would",
    "you", "your", "about", "also", "all", "any", "because", "between", "both",
    "could", "each", "even", "many", "much", "only", "over", "same", "still",
    "tell", "explain", "describe", "please", "give", "know", "chapter", "ch",
    "book", "lesson", "page", "pages", "mean", "meaning", "say", "says",
}

# Canonical Sanskrit spelling normalizer (mirrors frontend/api/_rag/retriever.js!)
SYNONYM_MAP = {
    "bhishma": "bhisma",
    "krishna": "krsna",
    "krisna": "krsna",
    "mahabharata": "mahabharata",
    "shloka": "sloka",
    "shlokas": "sloka",
    "slokas": "sloka",
    "shanti": "santi",
    "ashwatthama": "asvatthama",
    "dhrtarashtra": "dhrtarastra",
    "dhritarashtra": "dhrtarastra",
    "yudhishthira": "yudhisthira",
    "yudhisthira": "yudhisthira",
    "yajnaseni": "yajnaseni",
    "draupadi": "draupadi",
    "dushasana": "duhsasana",
    "dussasana": "duhsasana",
    "shakuni": "sakuni",
    "shishupala": "sisupala",
    "ashoka": "asoka",
    "parashurama": "parasurama",
    "vyadha": "vyadha",
    "kausika": "kausika",
    "kaushika": "kausika",
    "sankara": "sankara",
    "shankara": "sankara",
    "sankaracharya": "sankaracarya",
    "shankaracharya": "sankaracarya",
    "ashram": "asrama",
    "ashrama": "asrama",
    "sanatsujata": "sanatsujata",
    "sanatsujatiya": "sanatsujatiya",
    "moksha": "moksa",
    "ahimsa": "ahimsa",
    "artha": "artha",
    "kama": "kama",
    "purushartha": "purusartha",
    "purusharthas": "purusartha",
    "purusarthas": "purusartha",
    "vishwarupa": "visvarupa",
    "vishvarupa": "visvarupa",
    "rajadharma": "rajadharma",
    "svadharma": "svadharma",
    "apaddharma": "apaddharma",
    "pratijna": "pratijna",
    "pratigna": "pratijna",
    "gandhari": "gandhari",
    "pandava": "pandava",
    "pandavas": "pandava",
    "kaurava": "kaurava",
    "kauravas": "kaurava",
    "kurukshetra": "kuruksetra",
    "hastinapura": "hastinapura",
    "indraprastha": "indraprastha",
    "rishis": "rsi",
    "rishi": "rsi",
    "upanishad": "upanisad",
    "upanishads": "upanisad",
    "samskritam": "samskrta",
    "sanskrit": "samskrta",
    "samskrta": "samskrta",
    "gita": "gita",
    "bhagavadgita": "bhagavadgita",
    "brahmana": "brahmana",
    "brahmin": "brahmana",
    "shastra": "sastra",
    "sastra": "sastra",
    "itihasa": "itihasa",
    "purana": "purana",
    "puranas": "purana",
    "veda": "veda",
    "vedas": "veda",
    "amritapuri": "amrtapuri",
    "amma": "amma",
    "vivekananda": "vivekananda",
    "tilak": "tilak",
    "gandhi": "gandhi",
    "aurobindo": "aravinda",
    "aravinda": "aravinda",
    "ramana": "ramana",
    "svargarohana": "svargarohana",
    "swargarohana": "svargarohana",
    "vow": "pratijna",
    "vows": "pratijna",
    "oath": "pratijna",
    "oaths": "pratijna",
    "butcher": "vyadha",
    "kingship": "rajadharma",
    "polity": "rajadharma",
    "deathlessness": "deathlessness",
}


def fold_text(s: str) -> str:
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(ch for ch in s if unicodedata.category(ch) != "Mn")
    return s


def tokenize(s: str) -> list[str]:
    folded = fold_text(s)
    # Remove punctuation except internal letters/digits
    words = re.findall(r"[a-z0-9]+", folded)
    out = []
    for w in words:
        if len(w) <= 1 or w in STOPWORDS:
            continue
        w = SYNONYM_MAP.get(w, w)
        # Lightweight plural strip for English recall
        if len(w) > 4 and w.endswith("ies"):
            w = w[:-3] + "y"
        elif len(w) > 4 and w.endswith("s") and not w.endswith("ss"):
            cand = w[:-1]
            w = SYNONYM_MAP.get(cand, cand)
        out.append(w)
    return out


def chunk_paragraphs(text: str, target_words: int = 180, overlap_words: int = 35) -> list[str]:
    paras = [p.strip() for p in re.split(r"\n\s*\n", text) if p.strip()]
    chunks = []
    buf = []
    buf_words = 0

    for p in paras:
        pw = len(p.split())
        if buf and buf_words + pw > target_words:
            chunks.append("\n\n".join(buf))
            # Retain trailing paragraph/tail as overlap
            tail = buf[-1]
            tail_words = tail.split()
            if len(tail_words) > overlap_words:
                tail = " ".join(tail_words[-overlap_words:])
            buf = [tail] if overlap_words > 0 else []
            buf_words = len(buf[0].split()) if buf else 0
        # Handle very long single paragraph by splitting sentences
        if pw > target_words * 1.6:
            sents = re.split(r"(?<=[.!?।])\s+", p)
            s_buf = []
            s_cnt = 0
            for s in sents:
                sw = len(s.split())
                if s_buf and s_cnt + sw > target_words:
                    chunks.append(" ".join(s_buf))
                    s_buf = s_buf[-1:]
                    s_cnt = len(s_buf[0].split())
                s_buf.append(s)
                s_cnt += sw
            if s_buf:
                buf.append(" ".join(s_buf))
                buf_words += s_cnt
        else:
            buf.append(p)
            buf_words += pw

    if buf:
        joined = "\n\n".join(buf).strip()
        if joined and (not chunks or len(joined.split()) >= 25):
            chunks.append(joined)
        elif chunks and joined:
            chunks[-1] = chunks[-1] + "\n\n" + joined
    return chunks


def main():
    OUT_DATA_RAG.mkdir(parents=True, exist_ok=True)
    OUT_API_RAG.mkdir(parents=True, exist_ok=True)

    chunks = []
    chunk_counter = 0

    # 1. PRIMARY: Transcribed Book Pages (exact page citations!)
    book_chunks = 0
    for ch in range(1, 16):
        ch_file = BOOK_CH_DIR / f"ch{ch:02d}.json"
        if not ch_file.exists():
            print(f"WARNING: Missing book chapter {ch_file}")
            continue
        ch_data = json.loads(ch_file.read_text(encoding="utf-8"))
        title = CHAPTER_TITLES[ch]
        for pg in ch_data.get("pages", []):
            bp = pg.get("book_page")
            body = (pg.get("text") or "").strip()
            slokas = pg.get("sanskrit_slokas") or []
            headings = pg.get("section_headings") or []
            footnotes = pg.get("footnotes") or []

            combined = body
            if slokas:
                combined += "\n\nSanskrit Ślokas:\n" + "\n".join(slokas)
            if footnotes:
                combined += "\n\nFootnotes:\n" + "\n".join(footnotes)
            if not combined.strip():
                continue

            heading_label = headings[0] if headings else title
            sub_chunks = chunk_paragraphs(combined, target_words=190, overlap_words=35)
            for idx, txt in enumerate(sub_chunks):
                chunk_counter += 1
                book_chunks += 1
                cid = f"book-ch{ch:02d}-p{bp if bp is not None else pg['seq']}-{idx+1}"
                chunks.append({
                    "id": cid,
                    "source": "book",
                    "chapter": ch,
                    "chapter_title": title,
                    "book_page": bp,
                    "section": heading_label,
                    "text": txt,
                })

    # 2. SUPPLEMENTARY: DOCX Revision Notes (tables, frameworks, comparisons, key terms)
    ms_chunks = 0
    for ch in range(1, 16):
        ms_file = MS_DIR / f"ch{ch:02d}.json"
        if not ms_file.exists():
            continue
        ms = json.loads(ms_file.read_text(encoding="utf-8"))
        title = CHAPTER_TITLES[ch]
        pr = ms["docx"].get("page_range")
        pr_str = f"{pr[0]}-{pr[1]}" if pr else None
        # Add structured sections (skip noisy "Highlights Marked" duplicate if desired — keep concise notes & tables!)
        for sec in ms["docx"].get("sections", []):
            h = sec["heading"]
            if any(skip in h.lower() for skip in ("highlights marked", "exam practice", "header", "mind map", "tree view")):
                continue
            body = "\n".join(sec["items"]).strip()
            if len(body.split()) < 15:
                continue
            for idx, txt in enumerate(chunk_paragraphs(body, target_words=175, overlap_words=25)):
                chunk_counter += 1
                ms_chunks += 1
                chunks.append({
                    "id": f"notes-ch{ch:02d}-{ms_chunks}",
                    "source": "revision_notes",
                    "chapter": ch,
                    "chapter_title": title,
                    "book_page": pr[0] if pr else None,
                    "book_page_range": pr_str,
                    "section": h,
                    "text": txt,
                })
        # Also index tables (key terms, facts, comparisons, slokas)
        for ti, rows in enumerate(ms["docx"].get("tables", []), 1):
            t_text = "\n".join(" | ".join(r) for r in rows if any(r)).strip()
            if len(t_text.split()) < 12:
                continue
            chunk_counter += 1
            ms_chunks += 1
            chunks.append({
                "id": f"table-ch{ch:02d}-t{ti}",
                "source": "revision_notes",
                "chapter": ch,
                "chapter_title": title,
                "book_page": pr[0] if pr else None,
                "book_page_range": pr_str,
                "section": f"Structured Table {ti}",
                "text": t_text[:1800],
            })

    # Compute BM25 stats + compact per-chunk term frequency maps
    df = Counter()
    doc_lens = []
    indexed_chunks = []

    for c in chunks:
        # Weight section title and chapter title lightly for topic queries
        tokens = tokenize(c["text"])
        sec_tokens = tokenize(c.get("section") or "")
        title_tokens = tokenize(c.get("chapter_title") or "")
        all_tokens = tokens + sec_tokens + title_tokens[:3]
        tf = Counter(all_tokens)
        dl = sum(tf.values()) or 1
        doc_lens.append(dl)
        for term in tf:
            df[term] += 1
        indexed_chunks.append({
            "id": c["id"],
            "s": 1 if c["source"] == "book" else 0,  # 1 = primary book page, 0 = revision notes
            "c": c["chapter"],
            "p": c.get("book_page"),
            "pr": c.get("book_page_range"),
            "h": c.get("section", "")[:120],
            "t": c["text"],
            "dl": dl,
            "tf": dict(tf),
        })

    n_docs = len(indexed_chunks)
    avg_dl = sum(doc_lens) / max(n_docs, 1)

    # Precompute IDF table rounded to 3 decimals to stay super compact
    idf = {term: round(math.log(1 + (n_docs - freq + 0.5) / (freq + 0.5)), 3) for term, freq in df.items()}

    # Save full chunks.jsonl for inspection/pipelines
    with open(OUT_DATA_RAG / "chunks.jsonl", "w", encoding="utf-8") as f:
        for c in chunks:
            f.write(json.dumps(c, ensure_ascii=False) + "\n")

    # Save compact index for Vercel serverless function & Vite dev middleware
    index_obj = {
        "version": "1.0",
        "book_title": "Strategic Lessons from Mahābhārata",
        "chapters": {str(k): v for k, v in CHAPTER_TITLES.items()},
        "n_docs": n_docs,
        "avg_dl": round(avg_dl, 2),
        "idf": idf,
        "chunks": indexed_chunks,
    }
    out_path = OUT_API_RAG / "rag_index.json"
    out_path.write_text(json.dumps(index_obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    size_kb = out_path.stat().st_size / 1024
    print(f"RAG INDEX BUILT: {n_docs} chunks ({book_chunks} book pages, {ms_chunks} revision notes/tables), {len(idf)} vocab terms, avg_dl={avg_dl:.1f}, size={size_kb:.1f} KB")


if __name__ == "__main__":
    main()
