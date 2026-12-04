import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Lightbulb,
  RotateCcw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { MockHistoryEntry, Question, SUBJECTS, StudyState, SubjectId } from '../types';
import { formatDuration } from '../utils/storage';

export interface QuizConfig {
  title: string;
  subtitle: string;
  questions: Question[];
  mode: 'study' | 'mock20' | 'mock100';
  immediateFeedback: boolean;
  timeLimitSeconds?: number;
}

interface QuizSessionProps {
  config: QuizConfig;
  studyState: StudyState;
  onAnswer: (questionId: string, isCorrect: boolean) => void;
  onToggleBookmark: (questionId: string) => void;
  onToggleMastered: (questionId: string) => void;
  onSaveMockResult: (entry: MockHistoryEntry) => void;
  onRetryWrong: (wrongQuestions: Question[]) => void;
  onExit: () => void;
}

const OPTION_CIRCLES = ['①', '②', '③', '④'] as const;

export const QuizSession: React.FC<QuizSessionProps> = ({
  config,
  studyState,
  onAnswer,
  onToggleBookmark,
  onToggleMastered,
  onSaveMockResult,
  onRetryWrong,
  onExit,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<string, number>>({});
  const [finished, setFinished] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [reviewFilter, setReviewFilter] = useState<'all' | 'wrong'>('wrong');

  const currentQuestion = config.questions[currentIdx];
  const selectedOption = currentQuestion ? selectedAnswers[currentQuestion.id] : undefined;
  const hasAnsweredCurrent = selectedOption !== undefined;
  const showFeedbackNow = config.immediateFeedback && hasAnsweredCurrent;

  const progress = currentQuestion ? studyState.progress[currentQuestion.id] : undefined;
  const isBookmarked = progress?.bookmarked ?? false;
  const isMastered = progress?.mastered ?? false;

  useEffect(() => {
    if (finished) return;
    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (config.timeLimitSeconds && next >= config.timeLimitSeconds) {
          window.clearInterval(timer);
          handleFinish(selectedAnswers, next);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished, config.timeLimitSeconds]);

  const handleSelectOption = (optionIdx: number) => {
    if (!currentQuestion) return;
    if (config.immediateFeedback && hasAnsweredCurrent) return;

    const nextAnswers = { ...selectedAnswers, [currentQuestion.id]: optionIdx };
    setSelectedAnswers(nextAnswers);

    if (config.immediateFeedback) {
      onAnswer(currentQuestion.id, optionIdx === currentQuestion.answer);
    }
  };

  const handleFinish = (answersMap: Record<string, number>, elapsed: number) => {
    if (finished) return;

    if (!config.immediateFeedback) {
      for (const q of config.questions) {
        const chosen = answersMap[q.id];
        if (chosen !== undefined) {
          onAnswer(q.id, chosen === q.answer);
        }
      }
    }

    if (config.mode === 'mock20' || config.mode === 'mock100') {
      const subjectScores = buildSubjectScores(config.questions, answersMap);
      const totalCorrect = config.questions.filter((q) => answersMap[q.id] === q.answer).length;
      const averageScore = Math.round((totalCorrect / config.questions.length) * 100);
      const noFail = (Object.keys(subjectScores) as SubjectId[]).every(
        (sid) => subjectScores[sid].total === 0 || subjectScores[sid].score >= 40
      );
      const passed = averageScore >= 60 && noFail;

      onSaveMockResult({
        id: `mock-${Date.now()}`,
        date: new Date().toLocaleDateString('ko-KR'),
        mode: config.mode === 'mock100' ? 'full100' : 'mini20',
        totalQuestions: config.questions.length,
        totalCorrect,
        averageScore,
        subjectScores,
        passed,
        elapsedSeconds: elapsed,
      });
    }

    setFinished(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNext = () => {
    if (currentIdx < config.questions.length - 1) {
      setCurrentIdx((idx) => idx + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      handleFinish(selectedAnswers, elapsedSeconds);
    }
  };

  const handlePrev = () => {
    if (currentIdx > 0) {
      setCurrentIdx((idx) => idx - 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const resultStats = useMemo(() => {
    const subjectScores = buildSubjectScores(config.questions, selectedAnswers);
    const totalCorrect = config.questions.filter(
      (q) => selectedAnswers[q.id] === q.answer
    ).length;
    const wrongQuestions = config.questions.filter(
      (q) => selectedAnswers[q.id] !== q.answer
    );
    const averageScore =
      config.questions.length > 0
        ? Math.round((totalCorrect / config.questions.length) * 100)
        : 0;
    const hasSubjectFail = (Object.keys(subjectScores) as SubjectId[]).some(
      (sid) => subjectScores[sid].total > 0 && subjectScores[sid].score < 40
    );
    const passed = averageScore >= 60 && !hasSubjectFail;

    return { subjectScores, totalCorrect, wrongQuestions, averageScore, hasSubjectFail, passed };
  }, [config.questions, selectedAnswers]);

  if (!currentQuestion) {
    return (
      <div className="empty-state">
        <p>출제할 문제가 없습니다.</p>
        <button className="btn btn-primary" onClick={onExit}>
          돌아가기
        </button>
      </div>
    );
  }

  if (finished) {
    const reviewList =
      reviewFilter === 'wrong' ? resultStats.wrongQuestions : config.questions;

    return (
      <div className="quiz-shell">
        <header className="quiz-topbar">
          <button className="icon-btn" onClick={onExit} aria-label="닫기">
            <ArrowLeft size={20} />
          </button>
          <div className="quiz-topbar-center">
            <span className="quiz-topbar-title">학습 결과 리포트</span>
            <span className="quiz-topbar-sub">{config.title}</span>
          </div>
          <div style={{ width: 38 }} />
        </header>

        <div className="result-container">
          <div className={`result-hero ${resultStats.passed ? 'pass' : 'fail'}`}>
            <div className="result-badge">
              {config.mode === 'study'
                ? '학습 완료'
                : resultStats.passed
                  ? '합격 기준 충족 🎉'
                  : resultStats.hasSubjectFail
                    ? '과락 발생 (40점 미만 과목 있음)'
                    : '불합격 (평균 60점 미만)'}
            </div>
            <div className="result-score-big">{resultStats.averageScore}점</div>
            <p className="result-meta">
              {config.questions.length}문항 중 <strong>{resultStats.totalCorrect}문항</strong> 정답
              · 소요시간 {formatDuration(elapsedSeconds)}
            </p>
          </div>

          <div className="card">
            <h3 className="section-heading">과목별 성적 분석 (과락 기준: 40점)</h3>
            <div className="subject-score-list">
              {SUBJECTS.map((subj) => {
                const stat = resultStats.subjectScores[subj.id];
                if (stat.total === 0) return null;
                const isFail = stat.score < 40;
                return (
                  <div key={subj.id} className="subject-score-row">
                    <div className="subject-score-head">
                      <span>
                        <strong>{subj.shortName}</strong> {subj.name}
                      </span>
                      <span className={isFail ? 'text-danger' : 'text-success'}>
                        {stat.score}점 ({stat.correct}/{stat.total}) {isFail ? '· 과락' : ''}
                      </span>
                    </div>
                    <div className="progress-track">
                      <div
                        className="progress-fill"
                        style={{
                          width: `${stat.score}%`,
                          backgroundColor: isFail ? 'var(--danger)' : subj.accent,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="result-actions">
            {resultStats.wrongQuestions.length > 0 && (
              <button
                className="btn btn-primary btn-full"
                onClick={() => onRetryWrong(resultStats.wrongQuestions)}
              >
                <RotateCcw size={18} />
                틀린 {resultStats.wrongQuestions.length}문제만 바로 다시 풀기
              </button>
            )}
            <button className="btn btn-secondary btn-full" onClick={onExit}>
              홈 / 목록으로 돌아가기
            </button>
          </div>

          <div className="review-header-row">
            <h3 className="section-heading">문항별 해설 복습</h3>
            <div className="pill-toggle">
              <button
                className={reviewFilter === 'wrong' ? 'active' : ''}
                onClick={() => setReviewFilter('wrong')}
              >
                오답만 ({resultStats.wrongQuestions.length})
              </button>
              <button
                className={reviewFilter === 'all' ? 'active' : ''}
                onClick={() => setReviewFilter('all')}
              >
                전체 ({config.questions.length})
              </button>
            </div>
          </div>

          {reviewList.length === 0 ? (
            <div className="card empty-mini">
              <CheckCircle2 size={28} className="text-success" />
              <p>모든 문제를 정확히 맞히셨습니다!</p>
            </div>
          ) : (
            <div className="review-list">
              {reviewList.map((q) => {
                const chosen = selectedAnswers[q.id];
                const isCorrect = chosen === q.answer;
                return (
                  <div key={q.id} className={`review-item ${isCorrect ? 'ok' : 'no'}`}>
                    <div className="review-item-tags">
                      <span className="tag tag-law">{q.lawTag}</span>
                      <span className="tag tag-cite">{q.citation}</span>
                      <span className={`tag ${isCorrect ? 'tag-ok' : 'tag-no'}`}>
                        {isCorrect ? '정답' : chosen === undefined ? '미응답' : '오답'}
                      </span>
                    </div>
                    <p className="review-q">{q.question}</p>
                    <p className="review-ans">
                      정답: <strong>{OPTION_CIRCLES[q.answer]} {q.options[q.answer]}</strong>
                      {chosen !== undefined && !isCorrect && (
                        <>
                          <br />
                          <span className="text-danger">
                            내 선택: {OPTION_CIRCLES[chosen]} {q.options[chosen]}
                          </span>
                        </>
                      )}
                    </p>
                    <p className="review-exp">{q.explanation}</p>
                    <div className="keypoint-box compact">
                      <Lightbulb size={15} />
                      <span>{q.keyPoint}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  const remainingSeconds = config.timeLimitSeconds
    ? Math.max(0, config.timeLimitSeconds - elapsedSeconds)
    : elapsedSeconds;
  const subjectMeta = SUBJECTS.find((s) => s.id === currentQuestion.subject);
  const progressPercent = ((currentIdx + 1) / config.questions.length) * 100;
  const answeredCount = Object.keys(selectedAnswers).length;

  return (
    <div className="quiz-shell">
      <header className="quiz-topbar">
        <button className="icon-btn" onClick={onExit} aria-label="나가기">
          <ArrowLeft size={20} />
        </button>
        <div className="quiz-topbar-center">
          <span className="quiz-topbar-title">
            {currentIdx + 1} / {config.questions.length}
          </span>
          <span className="quiz-topbar-sub">{config.title}</span>
        </div>
        <div className="quiz-topbar-right">
          <span className="timer-chip">
            <Clock size={13} />
            {formatDuration(remainingSeconds)}
          </span>
          <button
            className={`icon-btn ${isBookmarked ? 'bookmarked' : ''}`}
            onClick={() => onToggleBookmark(currentQuestion.id)}
            aria-label="북마크"
          >
            <Bookmark size={19} fill={isBookmarked ? 'currentColor' : 'none'} />
          </button>
        </div>
      </header>

      <div className="top-progress-bar">
        <div className="top-progress-fill" style={{ width: `${progressPercent}%` }} />
      </div>

      <main className="quiz-body">
        <div className="q-meta-row">
          <span
            className="tag tag-subject"
            style={{ borderColor: subjectMeta?.accent, color: subjectMeta?.accent }}
          >
            {subjectMeta?.shortName} · {currentQuestion.subtopic}
          </span>
          <span className="tag tag-law">{currentQuestion.lawTag}</span>
          <span className={`tag tag-diff diff-${currentQuestion.difficulty}`}>
            {currentQuestion.difficulty}
          </span>
        </div>

        <h2 className="question-text">
          <span className="q-num">Q{currentIdx + 1}.</span> {currentQuestion.question}
        </h2>

        <div className="options-stack">
          {currentQuestion.options.map((opt, idx) => {
            const isSelected = selectedOption === idx;
            const isCorrectOpt = idx === currentQuestion.answer;
            let stateClass = '';

            if (showFeedbackNow) {
              if (isCorrectOpt) stateClass = 'opt-correct';
              else if (isSelected && !isCorrectOpt) stateClass = 'opt-wrong';
              else stateClass = 'opt-dim';
            } else if (isSelected) {
              stateClass = 'opt-selected';
            }

            return (
              <button
                key={idx}
                className={`option-btn ${stateClass}`}
                onClick={() => handleSelectOption(idx)}
                disabled={showFeedbackNow}
              >
                <span className="opt-circle">{OPTION_CIRCLES[idx]}</span>
                <span className="opt-label">{opt}</span>
                {showFeedbackNow && isCorrectOpt && (
                  <CheckCircle2 size={20} className="opt-icon text-success" />
                )}
                {showFeedbackNow && isSelected && !isCorrectOpt && (
                  <XCircle size={20} className="opt-icon text-danger" />
                )}
              </button>
            );
          })}
        </div>

        {showFeedbackNow && (
          <section
            className={`explanation-card ${
              selectedOption === currentQuestion.answer ? 'is-correct' : 'is-wrong'
            }`}
          >
            <div className="exp-banner">
              {selectedOption === currentQuestion.answer ? (
                <>
                  <CheckCircle2 size={20} />
                  <span>정답입니다!</span>
                </>
              ) : (
                <>
                  <XCircle size={20} />
                  <span>
                    오답입니다 · 정답은 {OPTION_CIRCLES[currentQuestion.answer]}번
                  </span>
                </>
              )}
            </div>

            <div className="exp-citation">
              <BookOpen size={15} />
              <span>근거: {currentQuestion.citation}</span>
            </div>

            <p className="exp-body">{currentQuestion.explanation}</p>

            <div className="keypoint-box">
              <Lightbulb size={17} />
              <div>
                <div className="keypoint-label">출퇴근 한 줄 암기</div>
                <div className="keypoint-text">{currentQuestion.keyPoint}</div>
              </div>
            </div>

            <div className="exp-actions">
              <button
                className={`chip-btn ${isBookmarked ? 'active' : ''}`}
                onClick={() => onToggleBookmark(currentQuestion.id)}
              >
                <Bookmark size={14} fill={isBookmarked ? 'currentColor' : 'none'} />
                {isBookmarked ? '북마크 저장됨' : '북마크 추가'}
              </button>
              <button
                className={`chip-btn ${isMastered ? 'active-green' : ''}`}
                onClick={() => onToggleMastered(currentQuestion.id)}
              >
                <ShieldCheck size={14} />
                {isMastered ? '완전 이해 완료' : '완전 이해 표시'}
              </button>
            </div>
          </section>
        )}
      </main>

      <footer className="quiz-footer">
        <button
          className="btn btn-secondary"
          onClick={handlePrev}
          disabled={currentIdx === 0}
        >
          이전
        </button>

        {!config.immediateFeedback && (
          <button
            className="btn btn-outline-accent"
            onClick={() => handleFinish(selectedAnswers, elapsedSeconds)}
          >
            채점 ({answeredCount}/{config.questions.length})
          </button>
        )}

        <button
          className="btn btn-primary btn-grow"
          onClick={handleNext}
          disabled={config.immediateFeedback && !hasAnsweredCurrent}
        >
          {currentIdx === config.questions.length - 1 ? (
            '결과 보기'
          ) : (
            <>
              다음 문제 <ArrowRight size={17} />
            </>
          )}
        </button>
      </footer>
    </div>
  );
};

function buildSubjectScores(
  questions: Question[],
  answersMap: Record<string, number>
): Record<SubjectId, { correct: number; total: number; score: number }> {
  const result: Record<SubjectId, { correct: number; total: number; score: number }> = {
    s1: { correct: 0, total: 0, score: 0 },
    s2: { correct: 0, total: 0, score: 0 },
    s3: { correct: 0, total: 0, score: 0 },
    s4: { correct: 0, total: 0, score: 0 },
  };
  for (const q of questions) {
    result[q.subject].total += 1;
    if (answersMap[q.id] === q.answer) {
      result[q.subject].correct += 1;
    }
  }
  (Object.keys(result) as SubjectId[]).forEach((sid) => {
    const { correct, total } = result[sid];
    result[sid].score = total > 0 ? Math.round((correct / total) * 100) : 0;
  });
  return result;
}
