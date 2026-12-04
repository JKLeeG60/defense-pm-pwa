import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookMarked,
  CheckCircle2,
  Download,
  Flame,
  Home,
  Layers,
  Moon,
  Play,
  Scale,
  Settings,
  Share,
  Shield,
  Smartphone,
  Sun,
  Timer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { ALL_QUESTIONS } from './data/questions';
import { LAW_TAGS, LawTag, MockHistoryEntry, Question, SUBJECTS, StudyState } from './types';
import { QuizConfig, QuizSession } from './components/QuizSession';
import { ReviewTab } from './components/SummaryView';
import {
  addMockHistory,
  buildDailyQuestions,
  buildMockExamQuestions,
  createInitialState,
  getWrongQuestions,
  loadStudyState,
  loadTheme,
  recordAnswer,
  saveStudyState,
  saveTheme,
  shuffleArray,
  toggleBookmark,
  toggleMastered,
} from './utils/storage';

type TabId = 'home' | 'study' | 'review' | 'settings';
type StudySubTab = 'subject' | 'law' | 'mock';

function isIosSafariBrowser(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent;
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return isIos && !isStandalone;
}

export const App: React.FC = () => {
  const [studyState, setStudyState] = useState<StudyState>(() => loadStudyState());
  const [theme, setTheme] = useState<'dark' | 'light'>(() => loadTheme());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [studySubTab, setStudySubTab] = useState<StudySubTab>('subject');
  const [mockImmediate, setMockImmediate] = useState<boolean>(true);
  const [activeQuiz, setActiveQuiz] = useState<QuizConfig | null>(null);
  const [showIosBanner, setShowIosBanner] = useState<boolean>(() => isIosSafariBrowser());
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveStudyState(studyState);
  }, [studyState]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    saveTheme(theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0f172a' : '#f8fafc');
    }
  }, [theme]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg(null), 2400);
  };

  const stats = useMemo(() => {
    const entries = Object.values(studyState.progress);
    const attempted = entries.filter((p) => p.attempts > 0);
    const totalAttempts = attempted.reduce((acc, p) => acc + p.attempts, 0);
    const totalCorrect = attempted.reduce((acc, p) => acc + p.correct, 0);
    const masteredCount = entries.filter((p) => p.mastered).length;
    const wrongCount = getWrongQuestions(studyState).length;
    const accuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 0;

    return {
      solvedUnique: attempted.length,
      totalQuestions: ALL_QUESTIONS.length,
      accuracy,
      masteredCount,
      wrongCount,
    };
  }, [studyState]);

  const handleStartStudyQuiz = (
    title: string,
    subtitle: string,
    questions: Question[],
    immediateFeedback = true
  ) => {
    if (questions.length === 0) {
      showToast('출제할 문제가 없습니다.');
      return;
    }
    setActiveQuiz({
      title,
      subtitle,
      questions,
      mode: 'study',
      immediateFeedback,
    });
    window.scrollTo({ top: 0 });
  };

  const handleStartDaily = () => {
    const picked = buildDailyQuestions(studyState, studyState.dailyGoal);
    handleStartStudyQuiz(
      `출퇴근 데일리 ${studyState.dailyGoal}문제`,
      '오답 우선 + 미학습 문제 자동 조합',
      picked,
      true
    );
  };

  const handleStartMock = (mode: 'mock20' | 'mock100') => {
    const perSubject = mode === 'mock100' ? 25 : 5;
    const questions = buildMockExamQuestions(perSubject);
    setActiveQuiz({
      title: mode === 'mock100' ? '실전 모의고사 (100문항)' : '미니 모의고사 (20문항)',
      subtitle: mode === 'mock100' ? '과목당 25문항 · 100분 제한' : '과목당 5문항 · 20분 제한',
      questions,
      mode,
      immediateFeedback: mockImmediate,
      timeLimitSeconds: mode === 'mock100' ? 100 * 60 : 20 * 60,
    });
    window.scrollTo({ top: 0 });
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(studyState, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `defense-pm3-backup-${studyState.todayDate}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('학습 기록 백업 파일을 저장했습니다.');
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as StudyState;
        if (parsed && typeof parsed.progress === 'object') {
          setStudyState({
            ...createInitialState(),
            ...parsed,
          });
          showToast('학습 기록을 복원했습니다!');
        } else {
          showToast('올바른 백업 파일 형식이 아닙니다.');
        }
      } catch {
        showToast('파일 읽기에 실패했습니다.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetAll = () => {
    if (window.confirm('모든 풀이 기록, 오답노트, 북마크, 모의고사 성적을 초기화할까요?')) {
      setStudyState(createInitialState());
      showToast('학습 기록이 초기화되었습니다.');
    }
  };

  if (activeQuiz) {
    return (
      <QuizSession
        config={activeQuiz}
        studyState={studyState}
        onAnswer={(qid, isCorrect) =>
          setStudyState((prev) => recordAnswer(prev, qid, isCorrect))
        }
        onToggleBookmark={(qid) => setStudyState((prev) => toggleBookmark(prev, qid))}
        onToggleMastered={(qid) => setStudyState((prev) => toggleMastered(prev, qid))}
        onSaveMockResult={(entry: MockHistoryEntry) =>
          setStudyState((prev) => addMockHistory(prev, entry))
        }
        onRetryWrong={(wrongQs) =>
          setActiveQuiz({
            title: '방금 틀린 문제 재도전',
            subtitle: `${wrongQs.length}문항 즉시 해설`,
            questions: shuffleArray(wrongQs),
            mode: 'study',
            immediateFeedback: true,
          })
        }
        onExit={() => setActiveQuiz(null)}
      />
    );
  }

  const dailyPercent = Math.min(
    100,
    Math.round((studyState.todayCount / studyState.dailyGoal) * 100)
  );

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <div className="brand-icon">
            <Shield size={18} />
          </div>
          <div>
            <div className="brand-title">국방사업관리사 3급</div>
            <div className="brand-sub">무기체계 · 200문항 출퇴근 마스터</div>
          </div>
        </div>
        <button
          className="icon-btn"
          onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          aria-label="테마 전환"
        >
          {theme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
        </button>
      </header>

      {toastMsg && <div className="toast">{toastMsg}</div>}

      <main className="app-main">
        {activeTab === 'home' && (
          <div className="tab-content">
            {showIosBanner && (
              <div className="ios-banner">
                <div className="ios-banner-head">
                  <div className="ios-banner-title">
                    <Smartphone size={16} />
                    <strong>아이폰 앱처럼 홈 화면에 추가하세요</strong>
                  </div>
                  <button
                    className="icon-btn-sm"
                    onClick={() => setShowIosBanner(false)}
                    aria-label="닫기"
                  >
                    <X size={16} />
                  </button>
                </div>
                <p>
                  Safari 하단 <Share size={13} style={{ verticalAlign: '-2px' }} /> 공유 버튼 →{' '}
                  <strong>‘홈 화면에 추가’</strong>를 누르면 지하철 오프라인에서도 앱처럼 실행됩니다.
                </p>
              </div>
            )}

            <section className="hero-card">
              <div className="hero-top">
                <span className="streak-pill">
                  <Flame size={15} />
                  연속 {studyState.streakDays}일 학습 중
                </span>
                <span className="goal-text">
                  오늘 {studyState.todayCount} / {studyState.dailyGoal}문항
                </span>
              </div>

              <h1 className="hero-title">출퇴근 10분, 매일 쌓이는 합격 실력</h1>
              <p className="hero-desc">
                오답 문제와 안 푼 법령·이론 문제를 우선 조합해 즉시 해설과 함께 복습합니다.
              </p>

              <div className="hero-progress-wrap">
                <div className="progress-track light">
                  <div className="progress-fill accent" style={{ width: `${dailyPercent}%` }} />
                </div>
                <span className="hero-percent">{dailyPercent}%</span>
              </div>

              <button className="btn btn-hero btn-full" onClick={handleStartDaily}>
                <Play size={18} fill="currentColor" />
                출퇴근 데일리 {studyState.dailyGoal}문제 시작
              </button>
            </section>

            <section className="stats-grid">
              <div className="stat-box">
                <span className="stat-label">학습 진도</span>
                <strong className="stat-value">
                  {stats.solvedUnique}
                  <small>/{stats.totalQuestions}</small>
                </strong>
              </div>
              <div className="stat-box">
                <span className="stat-label">누적 정답률</span>
                <strong className="stat-value">{stats.accuracy}%</strong>
              </div>
              <div
                className="stat-box clickable"
                onClick={() => setActiveTab('review')}
              >
                <span className="stat-label">밀린 오답</span>
                <strong className="stat-value text-danger">{stats.wrongCount}</strong>
              </div>
              <div className="stat-box">
                <span className="stat-label">마스터 완료</span>
                <strong className="stat-value text-success">{stats.masteredCount}</strong>
              </div>
            </section>

            <section className="section-block">
              <div className="section-title-row">
                <h2 className="section-heading">과목별 진도 (무기체계 4과목)</h2>
                <button className="text-link" onClick={() => setActiveTab('study')}>
                  전체 보기
                </button>
              </div>
              <div className="subject-grid">
                {SUBJECTS.map((subj) => {
                  const pool = ALL_QUESTIONS.filter((q) => q.subject === subj.id);
                  const solved = pool.filter(
                    (q) => (studyState.progress[q.id]?.attempts ?? 0) > 0
                  ).length;
                  const pct = Math.round((solved / pool.length) * 100);
                  const unseen = pool.filter(
                    (q) => (studyState.progress[q.id]?.attempts ?? 0) === 0
                  );
                  return (
                    <button
                      key={subj.id}
                      className="card subject-mini-card"
                      onClick={() =>
                        handleStartStudyQuiz(
                          `${subj.shortName} ${subj.name}`,
                          unseen.length > 0
                            ? `미학습 우선 ${Math.min(15, unseen.length)}문항`
                            : '랜덤 15문항 복습',
                          shuffleArray(unseen.length > 0 ? unseen : pool).slice(0, 15)
                        )
                      }
                    >
                      <div className="subject-mini-head">
                        <span className="subject-dot" style={{ background: subj.accent }} />
                        <strong>{subj.shortName}</strong>
                        <span className="subject-mini-cnt">
                          {solved}/{pool.length}
                        </span>
                      </div>
                      <div className="subject-mini-name">{subj.name}</div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{ width: `${pct}%`, backgroundColor: subj.accent }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="quick-row">
              <button
                className="card quick-tile"
                onClick={() => {
                  setStudySubTab('law');
                  setActiveTab('study');
                }}
              >
                <Scale size={20} className="text-accent" />
                <div>
                  <strong>법령·훈령 집중 풀이</strong>
                  <span>방위사업법·관리규정·훈령별</span>
                </div>
              </button>
              <button
                className="card quick-tile"
                onClick={() => {
                  setStudySubTab('mock');
                  setActiveTab('study');
                }}
              >
                <Timer size={20} className="text-warning" />
                <div>
                  <strong>실전 모의고사</strong>
                  <span>20문항 미니 / 100문항 실전</span>
                </div>
              </button>
            </section>
          </div>
        )}

        {activeTab === 'study' && (
          <div className="tab-content">
            <div className="segmented-control">
              <button
                className={studySubTab === 'subject' ? 'active' : ''}
                onClick={() => setStudySubTab('subject')}
              >
                과목별 (전 과목)
              </button>
              <button
                className={studySubTab === 'law' ? 'active' : ''}
                onClick={() => setStudySubTab('law')}
              >
                법령별 집중
              </button>
              <button
                className={studySubTab === 'mock' ? 'active' : ''}
                onClick={() => setStudySubTab('mock')}
              >
                실전 모의고사
              </button>
            </div>

            {studySubTab === 'subject' && (
              <div className="card-stack">
                {SUBJECTS.map((subj) => {
                  const pool = ALL_QUESTIONS.filter((q) => q.subject === subj.id);
                  const attempted = pool.filter(
                    (q) => (studyState.progress[q.id]?.attempts ?? 0) > 0
                  );
                  const unseen = pool.filter(
                    (q) => (studyState.progress[q.id]?.attempts ?? 0) === 0
                  );
                  const correctSum = attempted.reduce(
                    (acc, q) => acc + (studyState.progress[q.id]?.correct ?? 0),
                    0
                  );
                  const attemptSum = attempted.reduce(
                    (acc, q) => acc + (studyState.progress[q.id]?.attempts ?? 0),
                    0
                  );
                  const accPct =
                    attemptSum > 0 ? Math.round((correctSum / attemptSum) * 100) : 0;

                  return (
                    <div key={subj.id} className="card study-card">
                      <div className="study-card-head">
                        <span
                          className="tag tag-subject"
                          style={{ borderColor: subj.accent, color: subj.accent }}
                        >
                          {subj.shortName} · {pool.length}문항
                        </span>
                        <span className="study-card-stat">
                          진도 {attempted.length}/{pool.length} · 정답률 {accPct}%
                        </span>
                      </div>
                      <h3>{subj.name}</h3>
                      <p className="study-card-sub">{subj.subtitle}</p>
                      <div className="study-card-actions">
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            handleStartStudyQuiz(
                              `${subj.shortName} ${subj.name}`,
                              unseen.length > 0 ? '안 푼 문제 15문항' : '랜덤 15문항',
                              shuffleArray(unseen.length > 0 ? unseen : pool).slice(0, 15)
                            )
                          }
                        >
                          {unseen.length > 0
                            ? `미학습 ${Math.min(15, unseen.length)}문항`
                            : '랜덤 15문항'}
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() =>
                            handleStartStudyQuiz(
                              `${subj.shortName} 전체 정복`,
                              `${pool.length}문항 순차 풀이`,
                              pool
                            )
                          }
                        >
                          전체 {pool.length}문항
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {studySubTab === 'law' && (
              <div className="card-stack">
                <div className="info-banner">
                  <Scale size={16} />
                  <span>
                    국방사업관리사 3급 출제의 핵심인 법령·훈령 조문별로 모아 풀고 즉시 근거 조문을 확인합니다.
                  </span>
                </div>

                {LAW_TAGS.map((law: LawTag) => {
                  const pool = ALL_QUESTIONS.filter((q) => q.lawTag === law);
                  const solved = pool.filter(
                    (q) => (studyState.progress[q.id]?.attempts ?? 0) > 0
                  ).length;
                  const pct = pool.length > 0 ? Math.round((solved / pool.length) * 100) : 0;

                  return (
                    <div key={law} className="card law-card">
                      <div className="law-card-main">
                        <div>
                          <div className="law-card-title">{law}</div>
                          <div className="law-card-sub">
                            총 {pool.length}문항 · 학습 {solved}/{pool.length} ({pct}%)
                          </div>
                        </div>
                        <button
                          className="btn btn-primary btn-sm"
                          onClick={() =>
                            handleStartStudyQuiz(
                              `${law} 집중 풀이`,
                              `${pool.length}문항 조문 해설 포함`,
                              shuffleArray(pool)
                            )
                          }
                        >
                          풀기
                        </button>
                      </div>
                      <div className="progress-track">
                        <div className="progress-fill accent" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {studySubTab === 'mock' && (
              <div className="card-stack">
                <div className="card">
                  <div className="toggle-row">
                    <div>
                      <strong>문제 풀 때마다 즉시 해설 보기</strong>
                      <p className="text-muted-sm">
                        끄면 실제 시험처럼 100문항 완료 후 일괄 채점·해설을 확인합니다.
                      </p>
                    </div>
                    <button
                      className={`switch ${mockImmediate ? 'on' : ''}`}
                      onClick={() => setMockImmediate((v) => !v)}
                      role="switch"
                      aria-checked={mockImmediate}
                    >
                      <span className="switch-knob" />
                    </button>
                  </div>
                </div>

                <div className="card mock-card">
                  <div className="mock-badge">출퇴근 추천 · 20분</div>
                  <h3>미니 모의고사 (20문항)</h3>
                  <p>
                    4개 과목에서 5문항씩 균등 출제합니다. 과목별 40점 과락 여부와 평균 60점 합격 기준을 동일하게 판정합니다.
                  </p>
                  <button
                    className="btn btn-primary btn-full"
                    onClick={() => handleStartMock('mock20')}
                  >
                    <Timer size={17} />
                    미니 모의고사 시작 (20분)
                  </button>
                </div>

                <div className="card mock-card highlight">
                  <div className="mock-badge gold">실제 시험 동일 · 100분</div>
                  <h3>실전 모의고사 (100문항)</h3>
                  <p>
                    실제 국방사업관리사 3급(무기체계)과 동일하게 과목당 25문항(총 100문항), 100분 타이머로 실전 감각을 점검합니다.
                  </p>
                  <button
                    className="btn btn-hero btn-full"
                    onClick={() => handleStartMock('mock100')}
                  >
                    <Award size={17} />
                    실전 100문항 모의고사 시작
                  </button>
                </div>

                {studyState.mockHistory.length > 0 && (
                  <div className="card">
                    <h3 className="section-heading">최근 모의고사 성적 기록</h3>
                    <div className="history-list">
                      {studyState.mockHistory.slice(0, 6).map((item) => (
                        <div key={item.id} className="history-row">
                          <div>
                            <strong>
                              {item.mode === 'full100' ? '실전 100문항' : '미니 20문항'}
                            </strong>
                            <span className="text-muted-sm"> · {item.date}</span>
                          </div>
                          <div className="history-right">
                            <strong>{item.averageScore}점</strong>
                            <span
                              className={`tag ${item.passed ? 'tag-ok' : 'tag-no'}`}
                            >
                              {item.passed ? '합격' : '불합격'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'review' && (
          <ReviewTab
            studyState={studyState}
            onStartQuiz={(title, subtitle, qs) =>
              handleStartStudyQuiz(title, subtitle, qs, true)
            }
            onToggleBookmark={(qid) =>
              setStudyState((prev) => toggleBookmark(prev, qid))
            }
          />
        )}

        {activeTab === 'settings' && (
          <div className="tab-content card-stack">
            <div className="card">
              <h3 className="section-heading">하루 출퇴근 목표 문항 수</h3>
              <p className="text-muted-sm" style={{ marginBottom: 12 }}>
                홈 화면 데일리 퀴즈에서 한 번에 출제할 문항 수를 설정합니다.
              </p>
              <div className="goal-pills">
                {[10, 15, 20, 30].map((goal) => (
                  <button
                    key={goal}
                    className={`goal-pill ${studyState.dailyGoal === goal ? 'active' : ''}`}
                    onClick={() => {
                      setStudyState((prev) => ({ ...prev, dailyGoal: goal }));
                      showToast(`하루 목표를 ${goal}문항으로 설정했습니다.`);
                    }}
                  >
                    {goal}문항
                  </button>
                ))}
              </div>
            </div>

            <div className="card">
              <div className="toggle-row">
                <div>
                  <strong>화면 테마 (다크 모드)</strong>
                  <p className="text-muted-sm">
                    아이폰 OLED 화면에서 눈의 피로를 줄여줍니다.
                  </p>
                </div>
                <button
                  className={`switch ${theme === 'dark' ? 'on' : ''}`}
                  onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                  role="switch"
                  aria-checked={theme === 'dark'}
                >
                  <span className="switch-knob" />
                </button>
              </div>
            </div>

            <div className="card">
              <h3 className="section-heading">아이폰 홈 화면 등록 방법 (PWA)</h3>
              <ol className="guide-list">
                <li>
                  아이폰 <strong>Safari</strong>에서 GitHub Pages 주소를 엽니다.
                </li>
                <li>
                  화면 하단 중앙의 <strong>공유 아이콘(□↑)</strong>을 탭합니다.
                </li>
                <li>
                  메뉴를 내려 <strong>‘홈 화면에 추가’</strong> → 우측 상단 <strong>‘추가’</strong>를 누릅니다.
                </li>
                <li>
                  홈 화면의 <strong>국방PM 3급</strong> 아이콘으로 실행하면 지하철 오프라인 환경에서도 정상 작동합니다.
                </li>
              </ol>
            </div>

            <div className="card">
              <h3 className="section-heading">학습 데이터 백업 및 복원</h3>
              <p className="text-muted-sm" style={{ marginBottom: 12 }}>
                학습 기록은 아이폰 내부에 안전하게 저장됩니다. 기기 변경 전 JSON 파일로 백업할 수 있습니다.
              </p>
              <div className="backup-actions">
                <button className="btn btn-secondary" onClick={handleExportBackup}>
                  <Download size={16} />
                  백업 내보내기
                </button>
                <button
                  className="btn btn-secondary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={16} />
                  백업 불러오기
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json"
                  style={{ display: 'none' }}
                  onChange={handleImportBackup}
                />
              </div>
            </div>

            <div className="card">
              <h3 className="section-heading">데이터 초기화</h3>
              <button className="btn btn-danger btn-full" onClick={handleResetAll}>
                <Trash2 size={16} />
                전체 학습 기록 초기화
              </button>
            </div>

            <div className="app-version-note">
              <CheckCircle2 size={14} />
              <span>국방사업관리사 3급(무기체계) · 총 {ALL_QUESTIONS.length}문항 수록 · 오프라인 PWA 지원</span>
            </div>
          </div>
        )}
      </main>

      <nav className="bottom-nav" aria-label="하단 내비게이션">
        <button
          className={activeTab === 'home' ? 'active' : ''}
          onClick={() => setActiveTab('home')}
        >
          <Home size={20} />
          <span>홈</span>
        </button>
        <button
          className={activeTab === 'study' ? 'active' : ''}
          onClick={() => setActiveTab('study')}
        >
          <Layers size={20} />
          <span>문제풀이</span>
        </button>
        <button
          className={activeTab === 'review' ? 'active' : ''}
          onClick={() => setActiveTab('review')}
        >
          <BookMarked size={20} />
          <span>복습·요약</span>
        </button>
        <button
          className={activeTab === 'settings' ? 'active' : ''}
          onClick={() => setActiveTab('settings')}
        >
          <Settings size={20} />
          <span>설정</span>
        </button>
      </nav>
    </div>
  );
};

export default App;
