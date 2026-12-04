export type SubjectId = 's1' | 's2' | 's3' | 's4';

export type LawTag =
  | '방위사업법'
  | '국방전력발전업무훈령'
  | '방위사업관리규정'
  | '국방과학기술혁신촉진법'
  | '방위산업발전법'
  | '국가계약법·방산원가'
  | '군수품관리법·기타법령'
  | 'PMBOK·사업관리이론';

export interface Question {
  id: string;
  subject: SubjectId;
  subtopic: string;
  lawTag: LawTag;
  citation: string;
  difficulty: '기초' | '중급' | '심화';
  question: string;
  options: [string, string, string, string];
  answer: 0 | 1 | 2 | 3;
  explanation: string;
  keyPoint: string;
}

export interface SubjectMeta {
  id: SubjectId;
  shortName: string;
  name: string;
  subtitle: string;
  accent: string;
}

export const SUBJECTS: SubjectMeta[] = [
  {
    id: 's1',
    shortName: '1과목',
    name: '프로젝트관리',
    subtitle: 'PMBOK · EVM · 일정/리스크 · SE · 국방M&S',
    accent: '#38bdf8',
  },
  {
    id: 's2',
    shortName: '2과목',
    name: '수행체계 및 착수관리',
    subtitle: '방위사업법 · 국방기획관리 · 소요기획 · 선행연구 · IPT',
    accent: '#818cf8',
  },
  {
    id: 's3',
    shortName: '3과목',
    name: '특수관리 영역 I',
    subtitle: '연구개발 · 시험평가 · 형상관리 · 지재권 · RAM/TLCSM',
    accent: '#34d399',
  },
  {
    id: 's4',
    shortName: '4과목',
    name: '특수관리 영역 II',
    subtitle: '방산계약 · 방산원가 · 지체상금 · 부품국산화 · 수출/보안',
    accent: '#fbbf24',
  },
];

export const LAW_TAGS: LawTag[] = [
  '방위사업법',
  '국방전력발전업무훈령',
  '방위사업관리규정',
  '국방과학기술혁신촉진법',
  '방위산업발전법',
  '국가계약법·방산원가',
  '군수품관리법·기타법령',
  'PMBOK·사업관리이론',
];

export interface QuestionProgress {
  attempts: number;
  correct: number;
  consecutiveCorrect: number;
  lastAnsweredAt: number;
  lastCorrect: boolean;
  bookmarked: boolean;
  mastered: boolean;
}

export interface MockHistoryEntry {
  id: string;
  date: string;
  mode: 'mini20' | 'full100';
  totalQuestions: number;
  totalCorrect: number;
  averageScore: number;
  subjectScores: Record<SubjectId, { correct: number; total: number; score: number }>;
  passed: boolean;
  elapsedSeconds: number;
}

export interface StudyState {
  progress: Record<string, QuestionProgress>;
  streakDays: number;
  lastStudyDate: string | null; // YYYY-MM-DD
  todayDate: string;
  todayCount: number;
  dailyGoal: number;
  mockHistory: MockHistoryEntry[];
}

export interface SummaryCard {
  id: string;
  category: '주체·권한' | '획득절차' | '필수수치' | '핵심공식' | '핵심법령';
  title: string;
  subtitle: string;
  items: { label: string; detail: string; badge?: string }[];
  tip: string;
}
