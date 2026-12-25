import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { api } from '../../services/api';
import type { GameType } from '../app/types';

interface GamePageProps {
  gameSessionId: string;
  gameType: GameType;
  onExit: () => void;
  onFinished: () => void;
}

interface GameOption { id: string; translation: string }
interface GameQuestion { wordSenseId: string; word?: string; sentence?: string; options: GameOption[] }
interface GamePair { id: string; word: string; translation: string }
interface GameData {
  gameSession: { id: string; score: number; answers: Array<{ wordSenseId: string; isCorrect: boolean }> };
  chapter: { name: string };
  pairs: GamePair[];
  questions: GameQuestion[];
}

const gameTitles: Record<GameType, string> = {
  MEMORY: 'משחק זיכרון',
  TARGET_SHOOTING: 'קליעה למטרה',
  BASKETBALL: 'קליעה לסל',
  SENTENCE_COMPLETION: 'השלמת משפט',
};

export const GamePage = ({ gameSessionId, gameType, onExit, onFinished }: GamePageProps) => {
  const [data, setData] = useState<GameData | null>(null);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selectedWordId, setSelectedWordId] = useState<string | null>(null);
  const [matchedPairs, setMatchedPairs] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<boolean | null>(null);
  const [isAnswering, setIsAnswering] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [summary, setSummary] = useState<{ score: number; answerCount: number } | null>(null);
  const [error, setError] = useState('');
  const answerStartedAt = useRef(Date.now());

  useEffect(() => {
    let mounted = true;
    api.get<GameData>(`/games/sessions/${gameSessionId}`)
      .then((response) => {
        if (!mounted) return;
        setData(response.data);
        setScore(response.data.gameSession.score);
        setQuestionIndex(response.data.gameSession.answers.length);
        if (gameType === 'MEMORY') {
          setMatchedPairs([...new Set(response.data.gameSession.answers.filter((answer) => answer.isCorrect).map((answer) => answer.wordSenseId))]);
        }
      })
      .catch(() => { if (mounted) setError('לא הצלחנו לחדש את המשחק.'); });
    return () => { mounted = false; };
  }, [gameSessionId, gameType]);

  const finishGame = async () => {
    try {
      const response = await api.post(`/games/sessions/${gameSessionId}/complete`);
      setSummary({ score: response.data.score, answerCount: response.data.answerCount });
      setIsComplete(true);
    } catch {
      setError('המשחק הסתיים, אך לא הצלחנו לשמור את הסיכום.');
    }
  };

  const submitAnswer = async (questionWordSenseId: string, selectedWordSenseId: string) => {
    if (isAnswering) return false;
    setIsAnswering(true);
    setFeedback(null);
    try {
      const response = await api.post(`/games/sessions/${gameSessionId}/answer`, {
        questionWordSenseId,
        selectedWordSenseId,
        responseTimeMs: Math.max(0, Math.min(300_000, Date.now() - answerStartedAt.current)),
      });
      setFeedback(response.data.isCorrect);
      if (response.data.isCorrect) setScore((current) => current + 10);
      return response.data.isCorrect as boolean;
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? 'לא הצלחנו לשמור את התשובה.');
      return false;
    } finally {
      setIsAnswering(false);
    }
  };

  const answerChoice = async (question: GameQuestion, option: GameOption) => {
    const isLast = questionIndex + 1 >= (data?.questions.length ?? 0);
    await submitAnswer(question.wordSenseId, option.id);
    if (isLast) {
      await finishGame();
      return;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 650));
    setQuestionIndex((current) => current + 1);
    setFeedback(null);
    answerStartedAt.current = Date.now();
  };

  const chooseTranslation = async (translationId: string) => {
    if (!selectedWordId || isAnswering || matchedPairs.includes(selectedWordId)) return;
    const pairId = selectedWordId;
    const isCorrect = await submitAnswer(pairId, translationId);
    if (isCorrect) {
      const nextMatched = [...matchedPairs, pairId];
      setMatchedPairs(nextMatched);
      setSelectedWordId(null);
      if (nextMatched.length === (data?.pairs.length ?? 0)) await finishGame();
    } else {
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      setSelectedWordId(null);
      setFeedback(null);
      answerStartedAt.current = Date.now();
    }
  };

  if (summary) {
    return <main className="focused-page session-summary-page" dir="rtl"><section className="summary-panel"><span className="summary-success-mark"><Check size={26} /></span><p className="eyebrow">{gameTitles[gameType]}</p><h1>המשחק הסתיים</h1><p>הניקוד והתשובות נשמרו להתקדמות שלך.</p><div className="summary-stats"><div><strong>{summary.score}</strong><span>נקודות</span></div><div><strong>{summary.answerCount}</strong><span>תשובות</span></div></div><button className="button button-primary" onClick={onFinished}>חזרה ללמידה <ArrowRight size={17} /></button></section></main>;
  }
  if (!data) return <main className="focused-page" dir="rtl"><button className="back-link" onClick={onExit}><ArrowRight size={16} /> יציאה מהמשחק</button>{error ? <div className="inline-alert">{error}</div> : <div className="skeleton skeleton-hero" />}</main>;

  if (isComplete) return <main className="focused-page" dir="rtl"><div className="inline-alert">המשחק הושלם.</div></main>;

  if (gameType === 'MEMORY') {
    return (
      <main className="focused-page game-page memory-game-page" dir="rtl">
        <header className="study-topbar"><button className="icon-button" onClick={onExit} aria-label="יציאה מהמשחק"><ArrowRight size={20} /></button><div className="study-progress-wrap"><div className="study-progress-label"><span>{gameTitles[gameType]} · {data.chapter.name}</span><span>{matchedPairs.length} / {data.pairs.length}</span></div><div className="thin-progress"><span style={{ width: `${data.pairs.length ? matchedPairs.length / data.pairs.length * 100 : 0}%` }} /></div></div><span className="study-score">{score}</span></header>
        <section className="memory-board"><div className="memory-column"><p>English</p>{data.pairs.map((pair) => <button key={pair.id} className={`memory-tile${selectedWordId === pair.id ? ' selected' : ''}${matchedPairs.includes(pair.id) ? ' matched' : ''}`} onClick={() => { if (!matchedPairs.includes(pair.id)) { setSelectedWordId(pair.id); answerStartedAt.current = Date.now(); } }} disabled={matchedPairs.includes(pair.id)} lang="en" dir="ltr">{pair.word}</button>)}</div><div className="memory-column"><p>עברית</p>{data.pairs.map((pair) => <button key={pair.id} className={`memory-tile${matchedPairs.includes(pair.id) ? ' matched' : ''}`} onClick={() => void chooseTranslation(pair.id)} disabled={!selectedWordId || isAnswering || matchedPairs.includes(pair.id)}>{pair.translation}</button>)}</div></section>
        {feedback !== null && <div className={`game-feedback ${feedback ? 'correct' : 'incorrect'}`}>{feedback ? <><Check size={17} /> התאמה נכונה</> : <><X size={17} /> נסו שוב</>}</div>}
        {error && <div className="inline-alert" role="alert">{error}</div>}
      </main>
    );
  }

  const question = data.questions[questionIndex];
  if (!question) return <main className="focused-page" dir="rtl"><button className="button button-primary" onClick={finishGame}>סיום המשחק</button></main>;
  return (
    <main className={`focused-page game-page game-${gameType.toLowerCase()}`} dir="rtl">
      <header className="study-topbar"><button className="icon-button" onClick={onExit} aria-label="יציאה מהמשחק"><ArrowRight size={20} /></button><div className="study-progress-wrap"><div className="study-progress-label"><span>{gameTitles[gameType]} · {data.chapter.name}</span><span>{questionIndex + 1} / {data.questions.length}</span></div><div className="thin-progress"><span style={{ width: `${data.questions.length ? questionIndex / data.questions.length * 100 : 0}%` }} /></div></div><span className="study-score">{score}</span></header>
      <section className="game-question-area">
        <p className="eyebrow">{gameType === 'SENTENCE_COMPLETION' ? 'השלימו את המשפט' : 'מה הפירוש של המילה?'}</p>
        {gameType === 'BASKETBALL' && <div className="basketball-hoop" aria-hidden="true"><span /></div>}
        {gameType === 'SENTENCE_COMPLETION'
          ? <h1 className="sentence-question" lang="en" dir="ltr">{question.sentence}</h1>
          : <h1 className="game-word" lang="en" dir="ltr">{question.word}</h1>}
        {gameType === 'TARGET_SHOOTING' && <div className="target-mark" aria-hidden="true">◎</div>}
        <div className="game-options-grid">
          {question.options.map((option, index) => <button key={option.id} className={`game-option${feedback !== null && option.id === question.wordSenseId ? ' option-correct' : ''}`} onClick={() => void answerChoice(question, option)} disabled={isAnswering || feedback !== null}>{option.translation}<span>{String.fromCharCode(1488 + index)}</span></button>)}
        </div>
        {feedback !== null && <div className={`game-feedback ${feedback ? 'correct' : 'incorrect'}`}>{feedback ? <><Check size={17} /> נכון!</> : <><X size={17} /> ננסה את הבאה</>}</div>}
        {error && <div className="inline-alert" role="alert">{error}</div>}
      </section>
    </main>
  );
};
