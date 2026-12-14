export interface Question {
    id: string;
    chapter: number;
    domain?: string;
    difficulty: number;
    section?: string;
    book_page?: number | null;
    source_quote?: string;
    stem: string;
    options: string[];
    answer: string;
    explanation: string;
    verified?: boolean;
    generatedByRag?: boolean;
}

export interface QuizHistoryEntry {
    qId: string;
    selected: string;
    correct: boolean;
}

export interface QuizState {
    pool: Question[];
    currentIndex: number;
    score: number;
    history: QuizHistoryEntry[];
    finished: boolean;
}

function shuffle<T>(arr: T[]): T[] {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
}

export class QuizEngine {
    state: QuizState;

    constructor(questions: Question[], length: number = 15, shuffleOptions: boolean = true) {
        const picked = this.selectQuestions(questions, length).map(q =>
            shuffleOptions ? { ...q, options: shuffle(q.options) } : q
        );
        this.state = {
            pool: picked,
            currentIndex: 0,
            score: 0,
            history: [],
            finished: false,
        };
    }

    private selectQuestions(questions: Question[], length: number): Question[] {
        const valid = questions.filter(
            q => Array.isArray(q.options) && q.options.length === 4 && q.options.includes(q.answer)
        );
        return shuffle(valid).slice(0, Math.min(length, valid.length));
    }

    public getCurrentQuestion(): Question | null {
        if (this.state.finished || this.state.currentIndex >= this.state.pool.length) return null;
        return this.state.pool[this.state.currentIndex];
    }

    public answerQuestion(selected: string): boolean {
        const q = this.getCurrentQuestion();
        if (!q) return false;
        // Prevent double-answering the same question
        if (this.state.history.some(h => h.qId === q.id)) {
            return selected === q.answer;
        }
        const isCorrect = selected === q.answer;
        if (isCorrect) this.state.score++;
        this.state.history.push({ qId: q.id, selected, correct: isCorrect });
        return isCorrect;
    }

    public next(): boolean {
        if (this.state.currentIndex + 1 < this.state.pool.length) {
            this.state.currentIndex++;
            return true;
        }
        this.state.finished = true;
        return false;
    }

    public getProgress(): number {
        if (!this.state.pool.length) return 0;
        return Math.round(((this.state.currentIndex + (this.state.finished ? 1 : 0)) / this.state.pool.length) * 100);
    }

    public getPercentage(): number {
        if (!this.state.pool.length) return 0;
        return Math.round((this.state.score / this.state.pool.length) * 100);
    }

    public getMissedQuestions(): { question: Question; selected: string }[] {
        const byId = new Map(this.state.pool.map(q => [q.id, q]));
        return this.state.history
            .filter(h => !h.correct)
            .map(h => ({ question: byId.get(h.qId)!, selected: h.selected }))
            .filter(x => Boolean(x.question));
    }

    public getCorrectIds(): string[] {
        return this.state.history.filter(h => h.correct).map(h => h.qId);
    }

    public getMissedIds(): string[] {
        return this.state.history.filter(h => !h.correct).map(h => h.qId);
    }
}
