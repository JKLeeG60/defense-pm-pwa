import React, { useState } from 'react';
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Play,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { SUMMARY_CARDS } from '../data/summaries';
import { Question, StudyState } from '../types';
import { getBookmarkedQuestions, getWrongQuestions } from '../utils/storage';

interface ReviewTabProps {
  studyState: StudyState;
  onStartQuiz: (title: string, subtitle: string, questions: Question[]) => void;
  onToggleBookmark: (id: string) => void;
}

export const ReviewTab: React.FC<ReviewTabProps> = ({
  studyState,
  onStartQuiz,
  onToggleBookmark,
}) => {
  const [subTab, setSubTab] = useState<'summary' | 'wrong' | 'bookmark'>('summary');
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({ 'sum-1': true });

  const wrongQuestions = getWrongQuestions(studyState);
  const bookmarkedQuestions = getBookmarkedQuestions(studyState);

  const toggleCard = (id: string) => {
    setOpenCards((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <div className="tab-content">
      <div className="segmented-control">
        <button
          className={subTab === 'summary' ? 'active' : ''}
          onClick={() => setSubTab('summary')}
        >
          핵심 암기장
        </button>
        <button
          className={subTab === 'wrong' ? 'active' : ''}
          onClick={() => setSubTab('wrong')}
        >
          오답노트 ({wrongQuestions.length})
        </button>
        <button
          className={subTab === 'bookmark' ? 'active' : ''}
          onClick={() => setSubTab('bookmark')}
        >
          북마크 ({bookmarkedQuestions.length})
        </button>
      </div>

      {subTab === 'summary' && (
        <div className="summary-stack">
          <div className="info-banner">
            <Sparkles size={17} />
            <span>지하철에서 3분씩 눈으로 훑는 무기체계 3급 필수 법령·공식 요약집입니다.</span>
          </div>

          {SUMMARY_CARDS.map((card) => {
            const isOpen = !!openCards[card.id];
            return (
              <div key={card.id} className="card summary-card">
                <button className="summary-header" onClick={() => toggleCard(card.id)}>
                  <div className="summary-head-text">
                    <span className="tag tag-law">{card.category}</span>
                    <h3>{card.title}</h3>
                    <p>{card.subtitle}</p>
                  </div>
                  {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                </button>

                {isOpen && (
                  <div className="summary-body">
                    <div className="summary-items">
                      {card.items.map((item, idx) => (
                        <div key={idx} className="summary-row">
                          <div className="summary-row-head">
                            <strong>{item.label}</strong>
                            {item.badge && <span className="tag tag-cite">{item.badge}</span>}
                          </div>
                          <p>{item.detail}</p>
                        </div>
                      ))}
                    </div>
                    <div className="keypoint-box compact">
                      <Lightbulb size={15} />
                      <span>{card.tip}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {subTab === 'wrong' && (
        <div className="review-pane">
          {wrongQuestions.length === 0 ? (
            <div className="card empty-mini">
              <RotateCcw size={28} className="text-muted" />
              <p>현재 밀린 오답이 없습니다!</p>
              <span className="text-muted-sm">
                문제를 틀리면 자동 등록되며, 2회 연속 정답 시 자동 졸업합니다.
              </span>
            </div>
          ) : (
            <>
              <button
                className="btn btn-primary btn-full"
                onClick={() =>
                  onStartQuiz(
                    '오답노트 집중 복습',
                    `틀린 ${wrongQuestions.length}문항 다시 풀기`,
                    wrongQuestions
                  )
                }
              >
                <Play size={17} />
                오답 {wrongQuestions.length}문제 한 번에 다시 풀기
              </button>

              <div className="mini-q-list">
                {wrongQuestions.map((q) => (
                  <div key={q.id} className="card mini-q-card">
                    <div className="mini-q-meta">
                      <span className="tag tag-law">{q.lawTag}</span>
                      <span className="tag tag-cite">{q.citation}</span>
                    </div>
                    <p className="mini-q-text">{q.question}</p>
                    <div className="keypoint-box compact">
                      <Lightbulb size={14} />
                      <span>{q.keyPoint}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {subTab === 'bookmark' && (
        <div className="review-pane">
          {bookmarkedQuestions.length === 0 ? (
            <div className="card empty-mini">
              <Bookmark size={28} className="text-muted" />
              <p>북마크한 문제가 아직 없습니다.</p>
              <span className="text-muted-sm">
                풀이 중 우측 상단 북마크 아이콘을 눌러 중요한 법령 문제를 저장하세요.
              </span>
            </div>
          ) : (
            <>
              <button
                className="btn btn-primary btn-full"
                onClick={() =>
                  onStartQuiz(
                    '북마크 집중 복습',
                    `저장한 ${bookmarkedQuestions.length}문항`,
                    bookmarkedQuestions
                  )
                }
              >
                <Play size={17} />
                북마크 {bookmarkedQuestions.length}문제 풀어보기
              </button>

              <div className="mini-q-list">
                {bookmarkedQuestions.map((q) => (
                  <div key={q.id} className="card mini-q-card">
                    <div className="mini-q-meta">
                      <span className="tag tag-law">{q.lawTag}</span>
                      <button
                        className="icon-btn-sm bookmarked"
                        onClick={() => onToggleBookmark(q.id)}
                        aria-label="북마크 해제"
                      >
                        <Bookmark size={16} fill="currentColor" />
                      </button>
                    </div>
                    <p className="mini-q-text">{q.question}</p>
                    <div className="keypoint-box compact">
                      <Lightbulb size={14} />
                      <span>{q.keyPoint}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};
