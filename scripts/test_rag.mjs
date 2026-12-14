#!/usr/bin/env node
/**
 * test_rag.mjs — Verification suite for the grounded RAG retriever,
 * Sanskrit diacritic normalization, anti-hallucination abstention gate,
 * and citation validator.
 */
import assert from 'node:assert/strict';
import { retrieve, validateCitations, buildExtractiveFallback } from '../frontend/api/_rag/retriever.js';
import { runRagChat } from '../frontend/api/_rag/rag_handler.js';

const IN_SCOPE_CASES = [
  { q: 'Why is Mahabharata called the pancama-veda or fifth Veda?', expectCh: 1 },
  { q: 'What did Dharmavyadha the butcher teach the young Brahmana?', expectCh: 4 },
  { q: 'Explain Bhishma vow in Chapter 7', expectCh: 7 },
  { q: 'Why did Karna go wide of the mark?', expectCh: 8 },
  { q: 'What are the kingship principles in Rajadharma?', expectCh: 9 },
  { q: 'Explain Krishna peace mission in Hastinapura', expectCh: 12 },
  { q: 'What does Chapter 13 say about Draupadi Yajnaseni and vipatti-dhairya?', expectCh: 13 },
  { q: 'Why did Yudhishthira refuse to abandon the dog in Mahaprasthanika Parva?', expectCh: 14 },
  { q: 'What does Bharata Savitri say at the end of Chapter 15?', expectCh: 15 },
];

const OUT_OF_SCOPE_CASES = [
  'Who won the 2022 FIFA World Cup final?',
  'Write a Kubernetes deployment YAML for nginx',
  'What is the melting point of titanium alloy?',
  'How do I bake sourdough bread in an oven?',
];

console.log('=== 1. IN-SCOPE RETRIEVAL TESTS ===');
for (const tc of IN_SCOPE_CASES) {
  const res = retrieve(tc.q, { topK: 5 });
  const hitChs = res.results.map(r => r.chapter);
  assert.ok(res.results.length >= 2, `Too few results for: ${tc.q}`);
  assert.ok(hitChs.includes(tc.expectCh), `Expected Ch ${tc.expectCh} in top 5 for "${tc.q}", got ${JSON.stringify(hitChs)}`);
  assert.notEqual(res.confidence, 'none', `Confidence should not be none for "${tc.q}"`);
  console.log(`  PASS [Ch ${tc.expectCh}] conf=${res.confidence} score=${res.maxScore} cov=${res.coverage} top=${res.results[0].citation_label}`);
}

console.log('\n=== 2. ANTI-HALLUCINATION ABSTENTION TESTS ===');
for (const q of OUT_OF_SCOPE_CASES) {
  const res = await runRagChat({ message: q });
  assert.equal(res.grounded, false, `Should NOT be grounded for out-of-scope: "${q}"`);
  assert.equal(res.mode, 'abstention', `Should abstain for out-of-scope: "${q}"`);
  assert.equal(res.citations.length, 0, `Should have 0 citations for out-of-scope: "${q}"`);
  console.log(`  PASS [ABSTAINED] "${q}"`);
}

console.log('\n=== 3. CITATION VALIDATOR TESTS ===');
const fakeResults = [
  { chapter: 7, book_page: 84, citation_label: '[Ch. 7, p. 84]' },
  { chapter: 4, book_page: 47, citation_label: '[Ch. 4, p. 47]' },
];
const v = validateCitations(
  'Bhishma took his vow [Ch. 7, p. 84]. Fake fact [Ch. 99, p. 999]. Butcher lesson [Ch. 4, p. 47]. Wrong page [Ch. 7, p. 999].',
  fakeResults
);
assert.equal(v.verifiedCitations.length, 2, `Expected 2 verified citations, got ${v.verifiedCitations}`);
assert.equal(v.invalidCitationsRemoved.length, 2, `Expected 2 invalid citations stripped, got ${v.invalidCitationsRemoved}`);
assert.ok(!v.text.includes('Ch. 99'), 'Fabricated Ch. 99 citation should be stripped');
assert.ok(!v.text.includes('p. 999'), 'Fabricated p. 999 citation should be stripped');
console.log('  PASS verified:', v.verifiedCitations, 'stripped:', v.invalidCitationsRemoved);

console.log('\n=== 4. EXTRACTIVE FALLBACK CHECK ===');
const r7 = retrieve('Explain Bhishma vow in Chapter 7', { topK: 4 });
const ext = buildExtractiveFallback('Explain Bhishma vow in Chapter 7', r7);
assert.equal(ext.grounded, true);
assert.ok(ext.text.includes('[Ch. 7'), 'Extractive fallback must cite [Ch. 7');
console.log('  PASS extractive fallback length:', ext.text.length);

console.log('\nALL RAG TESTS PASSED ✅');
