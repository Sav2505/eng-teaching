import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronLeft, Volume2 } from 'lucide-react';
import { api } from '../../services/api';
import type { SessionMode, SessionWord, WordStatus } from '../app/types';

interface SessionPayload {
  session: { id: string; mode: SessionMode; checkpoint: { currentIndex?: number; wordSenseIds?: string[] } | null };
  chapter: { id: string; name: string; level: { name: string } };
  words: SessionWord[];
}

interface SessionSummary {
  correctAnswers: number;
  incorrectAnswers: number;
  wordsToReview: number;
  chapterCompleted: boolean;
}

interface LearningSessionPageProps {
  sessionId: string;
  mode: SessionMode;
  onExit: () => void;
  onChooseGame: (sessionId: string) => void;
}

const statusButtons: Array<{ value: WordStatus; label: string; className: string; confidence: number }> = [
  { value: 'UNKNOWN', label: 'לא זכרתי', className: 'rating-unknown', confidence: 1 },
  { value: 'MEDIUM', label: 'בערך', className: 'rating-medium', confidence: 3 },
  { value: 'KNOWN', label: 'ידעתי', className: 'rating-known', confidence: 5 },
];

export const LearningSessionPage = ({ sessionId, mode, onExit, onChooseGame }: LearningSessionPageProps) => {
  const [data, setData] = useState<SessionPayload | null>(null);
  const [index, setIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [summary, setSummary] = useState<SessionSummary | null>(null);
  const wordShownAt = useRef(Date.now());

  useEffect(() => {
    let mounted = true;
    api.get<SessionPayload>(`/learning/sessions/${sessionId}`)
      .then((response) => {
        if (!mounted) return;
        setData(response.data);
        const checkpointIndex = response.data.session.checkpoint?.currentIndex ?? 0;
        setIndex(Math.min(checkpointIndex, response.data.words.length));
      })
      .catch(() => { if (mounted) setError('לא הצלחנו לחדש את המפגש.'); });
    return () => { mounted = false; };
  }, [sessionId]);

  const word = data?.words[index];
  const progress = data?.words.length ? Math.min(100, Math.round((index / data.words.length) * 100)) : 0;

  const finishCards = async () => {
    if (mode === 'MIXED') {
      onChooseGame(sessionId);
      return;
    }
    try {
      const response = await api.post<SessionSummary>(`/learning/sessions/${sessionId}/complete`);
      setSummary(response.data);
    } catch {
      setError('הכרטיסיות הושלמו, אך שמירת סיכום המפגש נכשלה.');
    }
  };

  const rateWord = async (status: WordStatus, confidence: number) => {
    if (!word || isSubmitting) return;
    setError('');
    setIsSubmitting(true);
    try {
      await api.post('/learning/answer', {
        sessionId,
        wordSenseId: word.id,
        isCorrect: status === 'KNOWN',
        selfAssessment: status,
        confidence,
        responseTimeMs: Math.max(0, Math.min(300_000, Date.now() - wordShownAt.current)),
        exerciseType: 'FLASHCARD',
      });
      const nextIndex = index + 1;
      setIndex(nextIndex);
      setIsRevealed(false);
      wordShownAt.current = Date.now();
      if (nextIndex >= (data?.words.length ?? 0)) await finishCards();
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? 'לא הצלחנו לשמור את התשובה.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const speakWord = () => {
    if (!word || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(word.word);
    utterance.lang = 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  if (summary) {
    return (
      <main className="focused-page session-summary-page" dir="rtl">
        <section className="summary-panel"><span className="summary-success-mark"><Check size={26} /></span><p className="eyebrow">סיכום המפגש</p><h1>{summary.chapterCompleted ? 'הפרק הושלם!' : 'יופי, התקדמת.'}</h1><p>התשובות וההתקדמות נשמרו לחשבון שלך.</p>
          <div className="summary-stats"><div><strong>{summary.correctAnswers}</strong><span>נכונות</span></div><div><strong>{summary.incorrectAnswers}</strong><span>לתרגול נוסף</span></div><div><strong>{summary.wordsToReview}</strong><span>מילים לחזרה</span></div></div>
          <button className="button button-primary" onClick={onExit}>חזרה לפרק <ArrowRight size={17} /></button>
        </section>
      </main>
    );
  }

  if (!data) return <main className="focused-page" dir="rtl"><button className="back-link" onClick={onExit}><ArrowRight size={16} /> יציאה מהמפגש</button>{error ? <div className="inline-alert">{error}</div> : <div className="skeleton skeleton-hero" />}</main>;

  if (mode === 'MIXED' && index >= data.words.length) {
    return <main className="focused-page session-summary-page" dir="rtl"><section className="summary-panel"><span className="summary-success-mark"><Check size={26} /></span><p className="eyebrow">הכרטיסיות הושלמו</p><h1>עוברים לתרגול?</h1><p>בחר/י משחק שמתרגל את המילים מהמפגש. הסשן יישאר פתוח עד לסיום המשחק.</p><button className="button button-primary" onClick={() => onChooseGame(sessionId)}>בחירת משחק <ChevronLeft size={17} /></button><button className="text-button summary-secondary" onClick={finishCards}>סיום בלי משחק</button></section></main>;
  }

  if (!word) return <main className="focused-page" dir="rtl"><button className="back-link" onClick={onExit}><ArrowRight size={16} /> יציאה מהמפגש</button><div className="inline-alert">אין מילים זמינות במפגש הזה.</div></main>;

  return (
    <main className="focused-page study-page" dir="rtl">
      <header className="study-topbar"><button className="icon-button" onClick={onExit} aria-label="יציאה מהמפגש" title="יציאה מהמפגש"><ArrowRight size={20} /></button><div className="study-progress-wrap"><div className="study-progress-label"><span>{data.chapter.name}</span><span>{Math.min(index + 1, data.words.length)} / {data.words.length}</span></div><div className="thin-progress"><span style={{ width: `${progress}%` }} /></div></div><span className="study-level">{data.chapter.level.name}</span></header>
      <section className="study-card-area">
        <div className="study-card">
          <div className="study-card-meta"><span className="word-part-of-speech">{word.partOfSpeech}</span><button className="icon-button sound-button" onClick={speakWord} aria-label="השמעת הגייה" title="השמעת הגייה"><Volume2 size={19} /></button></div>
          <p className="study-card-prompt">איך אומרים בעברית?</p>
          <h1 className="study-word" lang="en" dir="ltr">{word.word}</h1>
          {word.pronunciation && <p className="study-pronunciation" dir="ltr">{word.pronunciation}</p>}
          {isRevealed ? (
            <div className="study-answer-reveal">
              <strong>{word.translation}</strong>
              <p lang="en" dir="ltr">{word.exampleSentence}</p>
              <small>{word.exampleTranslation}</small>
            </div>
          ) : <button className="button button-outline reveal-button" onClick={() => setIsRevealed(true)}>חשיפת התרגום <ChevronLeft size={17} /></button>}
        </div>
        {isRevealed && <div className="rating-controls"><p>איך הרגשת עם המילה?</p><div>{statusButtons.map(({ value, label, className, confidence }) => <button key={value} className={`rating-button ${className}`} disabled={isSubmitting} onClick={() => rateWord(value, confidence)}>{label}</button>)}</div></div>}
        {error && <div className="inline-alert study-error" role="alert">{error}</div>}
      </section>
      <footer className="study-footer"><span>אפשר לצאת ולחזור למפגש מאוחר יותר</span><button className="text-button" onClick={onExit}>יציאה מהמפגש</button></footer>
    </main>
  );
};
