import { ALL_QUESTIONS } from '../data/questions';
import { MockHistoryEntry, Question, StudyState, SubjectId } from '../types';

const STORAGE_KEY = 'defense_pm3_study_state_v1';
const THEME_KEY = 'defense_pm3_theme_v1';

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getYesterdayKey(): string {
  const now = new Date();
  now.setDate(now.getDate() - 1);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createInitialState(): StudyState {
  return {
    progress: {},
    streakDays: 0,
    lastStudyDate: null,
    todayDate: getTodayKey(),
    todayCount: 0,
    dailyGoal: 15,
    mockHistory: [],
  };
}

export function loadStudyState(): StudyState {
  const today = getTodayKey();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as StudyState;
    const isSameDay = parsed.todayDate === today;
    const isConsecutive =
      parsed.lastStudyDate === today || parsed.lastStudyDate === getYesterdayKey();
    return {
      progress: parsed.progress ?? {},
      streakDays: isConsecutive ? parsed.streakDays ?? 0 : 0,
      lastStudyDate: parsed.lastStudyDate ?? null,
      todayDate: today,
      todayCount: isSameDay ? parsed.todayCount ?? 0 : 0,
      dailyGoal: parsed.dailyGoal ?? 15,
      mockHistory: Array.isArray(parsed.mockHistory) ? parsed.mockHistory : [],
    };
  } catch {
    return createInitialState();
  }
}

export function saveStudyState(state: StudyState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function loadTheme(): 'dark' | 'light' {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    return saved === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: 'dark' | 'light'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore
  }
}

export function recordAnswer(
  state: StudyState,
  questionId: string,
  isCorrect: boolean
): StudyState {
  const today = getTodayKey();
  const prev = state.progress[questionId];
  const consecutiveCorrect = isCorrect ? (prev?.consecutiveCorrect ?? 0) + 1 : 0;

  let streakDays = state.streakDays;
  if (state.lastStudyDate !== today) {
    if (state.lastStudyDate === getYesterdayKey()) {
      streakDays = Math.max(1, state.streakDays + 1);
    } else {
      streakDays = 1;
    }
  }

  const todayCount = state.todayDate === today ? state.todayCount + 1 : 1;

  return {
    ...state,
    streakDays,
    lastStudyDate: today,
    todayDate: today,
    todayCount,
    progress: {
      ...state.progress,
      [questionId]: {
        attempts: (prev?.attempts ?? 0) + 1,
        correct: (prev?.correct ?? 0) + (isCorrect ? 1 : 0),
        consecutiveCorrect,
        lastAnsweredAt: Date.now(),
        lastCorrect: isCorrect,
        bookmarked: prev?.bookmarked ?? false,
        mastered: prev?.mastered ? isCorrect : consecutiveCorrect >= 2,
      },
    },
  };
}

export function toggleBookmark(state: StudyState, questionId: string): StudyState {
  const prev = state.progress[questionId];
  return {
    ...state,
    progress: {
      ...state.progress,
      [questionId]: {
        attempts: prev?.attempts ?? 0,
        correct: prev?.correct ?? 0,
        consecutiveCorrect: prev?.consecutiveCorrect ?? 0,
        lastAnsweredAt: prev?.lastAnsweredAt ?? 0,
        lastCorrect: prev?.lastCorrect ?? false,
        bookmarked: !(prev?.bookmarked ?? false),
        mastered: prev?.mastered ?? false,
      },
    },
  };
}

export function toggleMastered(state: StudyState, questionId: string): StudyState {
  const prev = state.progress[questionId];
  return {
    ...state,
    progress: {
      ...state.progress,
      [questionId]: {
        attempts: prev?.attempts ?? 0,
        correct: prev?.correct ?? 0,
        consecutiveCorrect: prev?.consecutiveCorrect ?? 0,
        lastAnsweredAt: prev?.lastAnsweredAt ?? 0,
        lastCorrect: prev?.lastCorrect ?? false,
        bookmarked: prev?.bookmarked ?? false,
        mastered: !(prev?.mastered ?? false),
      },
    },
  };
}

export function addMockHistory(state: StudyState, entry: MockHistoryEntry): StudyState {
  return {
    ...state,
    mockHistory: [entry, ...state.mockHistory].slice(0, 20),
  };
}

export function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * 출퇴근 데일리 퀴즈 스마트 구성:
 * 1순위: 최근 오답 문제 (최대 40%)
 * 2순위: 아직 안 푼 미학습 문제
 * 3순위: 오래 전에 푼 복습 대상 문제
 */
export function buildDailyQuestions(state: StudyState, count: number): Question[] {
  const wrong: Question[] = [];
  const unseen: Question[] = [];
  const review: Question[] = [];

  for (const q of ALL_QUESTIONS) {
    const p = state.progress[q.id];
    if (!p || p.attempts === 0) {
      unseen.push(q);
    } else if (!p.lastCorrect && !p.mastered) {
      wrong.push(q);
    } else {
      review.push(q);
    }
  }

  const maxWrong = Math.ceil(count * 0.4);
  const pickedWrong = shuffleArray(wrong).slice(0, maxWrong);
  const remainingAfterWrong = count - pickedWrong.length;
  const pickedUnseen = shuffleArray(unseen).slice(0, remainingAfterWrong);
  const remainingAfterUnseen = remainingAfterWrong - pickedUnseen.length;

  review.sort(
    (a, b) =>
      (state.progress[a.id]?.lastAnsweredAt ?? 0) -
      (state.progress[b.id]?.lastAnsweredAt ?? 0)
  );
  const pickedReview = review.slice(0, remainingAfterUnseen);

  return shuffleArray([...pickedWrong, ...pickedUnseen, ...pickedReview]);
}

/**
 * 실전 모의고사 구성 (4과목 균등 배분)
 */
export function buildMockExamQuestions(perSubject: number): Question[] {
  const subjects: SubjectId[] = ['s1', 's2', 's3', 's4'];
  const result: Question[] = [];
  for (const sid of subjects) {
    const pool = ALL_QUESTIONS.filter((q) => q.subject === sid);
    result.push(...shuffleArray(pool).slice(0, perSubject));
  }
  return result;
}

export function getWrongQuestions(state: StudyState): Question[] {
  return ALL_QUESTIONS.filter((q) => {
    const p = state.progress[q.id];
    return p && p.attempts > 0 && !p.lastCorrect && !p.mastered;
  });
}

export function getBookmarkedQuestions(state: StudyState): Question[] {
  return ALL_QUESTIONS.filter((q) => state.progress[q.id]?.bookmarked);
}

export function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
