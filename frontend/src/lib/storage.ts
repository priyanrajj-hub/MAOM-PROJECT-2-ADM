export interface QuizAttempt {
  id: string;
  chapter: number;
  domain: string;
  score: number;
  total: number;
  percentage: number;
  missedQuestionIds: string[];
  timestamp: string;
}

export interface FlashcardProgress {
  ease: number;
  intervalDays: number;
  reps: number;
  dueAt: number; // epoch ms
  lastRating: 'hard' | 'good' | 'easy';
}

export interface UserProgress {
  completedLessons: number[];
  lastChapter: number | null;
  quizAttempts: QuizAttempt[];
  missedQuestionIds: string[];
  flashcards: Record<string, FlashcardProgress>;
  studyDays: string[]; // YYYY-MM-DD
}

const STORAGE_KEY = 'mahabharata_adm_progress_v2';

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_PROGRESS: UserProgress = {
  completedLessons: [],
  lastChapter: null,
  quizAttempts: [],
  missedQuestionIds: [],
  flashcards: {},
  studyDays: [],
};

export function loadProgress(): UserProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PROGRESS };
    const parsed = JSON.parse(raw);
    return {
      completedLessons: Array.isArray(parsed.completedLessons) ? parsed.completedLessons : [],
      lastChapter: typeof parsed.lastChapter === 'number' ? parsed.lastChapter : null,
      quizAttempts: Array.isArray(parsed.quizAttempts) ? parsed.quizAttempts : [],
      missedQuestionIds: Array.isArray(parsed.missedQuestionIds) ? parsed.missedQuestionIds : [],
      flashcards: parsed.flashcards && typeof parsed.flashcards === 'object' ? parsed.flashcards : {},
      studyDays: Array.isArray(parsed.studyDays) ? parsed.studyDays : [],
    };
  } catch {
    return { ...DEFAULT_PROGRESS };
  }
}

export function saveProgress(p: UserProgress): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

function touchStudyDay(p: UserProgress): void {
  const tk = todayKey();
  if (!p.studyDays.includes(tk)) {
    p.studyDays.push(tk);
  }
}

export function setLastChapter(chapter: number): void {
  const p = loadProgress();
  p.lastChapter = chapter;
  touchStudyDay(p);
  saveProgress(p);
}

export function toggleLessonComplete(chapter: number): boolean {
  const p = loadProgress();
  let completed: boolean;
  if (p.completedLessons.includes(chapter)) {
    p.completedLessons = p.completedLessons.filter(c => c !== chapter);
    completed = false;
  } else {
    p.completedLessons = [...p.completedLessons, chapter].sort((a, b) => a - b);
    completed = true;
  }
  touchStudyDay(p);
  saveProgress(p);
  return completed;
}

export function recordQuizAttempt(attempt: Omit<QuizAttempt, 'id' | 'timestamp' | 'percentage'>, answeredCorrectIds: string[]): UserProgress {
  const p = loadProgress();
  const percentage = attempt.total > 0 ? Math.round((attempt.score / attempt.total) * 100) : 0;
  const full: QuizAttempt = {
    ...attempt,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    percentage,
    timestamp: new Date().toISOString(),
  };
  p.quizAttempts = [full, ...p.quizAttempts].slice(0, 100);
  p.lastChapter = attempt.chapter;
  const missedSet = new Set(p.missedQuestionIds);
  for (const id of answeredCorrectIds) missedSet.delete(id);
  for (const id of attempt.missedQuestionIds) missedSet.add(id);
  p.missedQuestionIds = [...missedSet];
  touchStudyDay(p);
  saveProgress(p);
  return p;
}

export function rateFlashcard(cardId: string, rating: 'hard' | 'good' | 'easy'): FlashcardProgress {
  const p = loadProgress();
  const prev = p.flashcards[cardId] || {
    ease: 2.5,
    intervalDays: 0,
    reps: 0,
    dueAt: Date.now(),
    lastRating: 'good' as const,
  };

  let ease = prev.ease;
  let intervalDays = prev.intervalDays;
  let reps = prev.reps;

  if (rating === 'hard') {
    reps = 0;
    intervalDays = 0.01; // ~15 minutes — due again soon
    ease = Math.max(1.3, ease - 0.15);
  } else if (rating === 'good') {
    reps += 1;
    intervalDays = reps === 1 ? 1 : reps === 2 ? 3 : Math.round(intervalDays * ease);
  } else {
    reps += 1;
    ease = Math.min(3.0, ease + 0.15);
    intervalDays = reps === 1 ? 4 : Math.round(Math.max(intervalDays, 2) * ease * 1.3);
  }

  const next: FlashcardProgress = {
    ease: Number(ease.toFixed(2)),
    intervalDays,
    reps,
    dueAt: Date.now() + intervalDays * 86400 * 1000,
    lastRating: rating,
  };
  p.flashcards[cardId] = next;
  touchStudyDay(p);
  saveProgress(p);
  return next;
}

export function getBestScoreByChapter(attempts: QuizAttempt[]): Record<number, number> {
  const best: Record<number, number> = {};
  for (const a of attempts) {
    if (best[a.chapter] === undefined || a.percentage > best[a.chapter]) {
      best[a.chapter] = a.percentage;
    }
  }
  return best;
}

export function computeStreakDays(studyDays: string[]): number {
  if (!studyDays.length) return 0;
  const set = new Set(studyDays);
  let streak = 0;
  const cur = new Date();
  for (let i = 0; i < 365; i++) {
    const key = cur.toISOString().slice(0, 10);
    if (set.has(key)) {
      streak++;
      cur.setDate(cur.getDate() - 1);
    } else if (i === 0) {
      // Allow yesterday to still count if user hasn't studied today yet
      cur.setDate(cur.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

export function clearProgress(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
}


const GEN_Q_PREFIX = 'mahabharata_adm_rag_qs_v1_ch';

export function loadGeneratedQuestions(chapter: number): any[] {
  try {
    const raw = localStorage.getItem(`${GEN_Q_PREFIX}${chapter}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendGeneratedQuestions(chapter: number, newQs: any[]): any[] {
  const existing = loadGeneratedQuestions(chapter);
  const seen = new Set(existing.map(q => q.id));
  const merged = [...existing, ...newQs.filter(q => q && q.id && !seen.has(q.id))].slice(-60);
  try {
    localStorage.setItem(`${GEN_Q_PREFIX}${chapter}`, JSON.stringify(merged));
  } catch {
    // ignore storage errors
  }
  return merged;
}
