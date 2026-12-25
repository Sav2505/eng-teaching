import { useEffect, useState } from 'react';
import { ArrowRight, BookOpen, CheckCircle2, Gamepad2, Play, RotateCcw, Volume2 } from 'lucide-react';
import { api } from '../../services/api';
import type { SessionMode } from '../app/types';

interface ChapterDetailsPageProps {
  chapterId: string;
  onBack: () => void;
  onStartSession: (sessionId: string, mode: SessionMode) => void;
  onResumeGame: (gameSessionId: string, gameType: 'MEMORY' | 'TARGET_SHOOTING' | 'BASKETBALL' | 'SENTENCE_COMPLETION') => void;
}

interface ChapterDetails {
  id: string;
  number: number;
  name: string;
  description: string;
  difficulty: number | null;
  level: { name: string };
  words: Array<{ wordSense: { id: string; word: { lemma: string }; translation: string } }>;
  sentences: Array<{ id: string }>;
  phrases: Array<{ phrase: { id: string } }>;
  userProgress: Array<{ newWordsSeen: number; completedAt: string | null; mastery: number }>;
}

interface SessionSummary {
  id: string;
  status: string;
  sessionNo: number;
  mode: string;
  games: Array<{ id: string; gameType: 'MEMORY' | 'TARGET_SHOOTING' | 'BASKETBALL' | 'SENTENCE_COMPLETION'; score: number }>;
}

interface ProfilePreferences {
  preferredStudyMode: SessionMode;
}

const modes: Array<{ value: SessionMode; label: string; icon: typeof BookOpen; description: string }> = [
  { value: 'CARDS', label: 'לימוד מילים', icon: BookOpen, description: 'כרטיסיות, דוגמאות וסימון היכרות' },
  { value: 'MIXED', label: 'שילוב', icon: RotateCcw, description: 'לימוד קצר ואז תרגול במשחק' },
  { value: 'GAMES', label: 'משחקים בלבד', icon: Gamepad2, description: 'מתחילים ישר בתרגול' },
];

export const ChapterDetailsPage = ({ chapterId, onBack, onStartSession, onResumeGame }: ChapterDetailsPageProps) => {
  const [chapter, setChapter] = useState<ChapterDetails | null>(null);
  const [activeSession, setActiveSession] = useState<SessionSummary | null>(null);
  const [mode, setMode] = useState<SessionMode>('MIXED');
  const [isLoading, setIsLoading] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get<{ chapter: ChapterDetails }>(`/chapters/${chapterId}`),
      api.get<{ sessions: SessionSummary[] }>(`/chapters/${chapterId}/sessions`),
      api.get<{ profile: ProfilePreferences }>('/profile'),
    ]).then(([chapterResponse, sessionsResponse, profileResponse]) => {
      if (!mounted) return;
      setChapter(chapterResponse.data.chapter);
      setActiveSession(sessionsResponse.data.sessions.find((session) => session.status === 'IN_PROGRESS') ?? null);
      setMode(profileResponse.data.profile.preferredStudyMode);
    }).catch(() => { if (mounted) setError('לא הצלחנו לטעון את פרטי הפרק.'); })
      .finally(() => { if (mounted) setIsLoading(false); });
    return () => { mounted = false; };
  }, [chapterId]);

  const start = async () => {
    if (!chapter) return;
    setError('');
    setIsStarting(true);
    try {
      const response = await api.post('/learning/sessions', { chapterId, mode });
      onStartSession(response.data.session.id, mode);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? 'לא הצלחנו להתחיל מפגש.');
    } finally {
      setIsStarting(false);
    }
  };

  const resume = () => activeSession && onStartSession(activeSession.id, activeSession.mode as SessionMode);

  if (isLoading) return <div className="page-content"><div className="skeleton skeleton-title" /><div className="skeleton skeleton-hero" /></div>;
  if (!chapter) return <div className="page-content"><button className="text-button" onClick={onBack}><ArrowRight size={16} /> חזרה למסלול</button><div className="inline-alert">{error || 'הפרק לא נמצא.'}</div></div>;

  const progress = chapter.userProgress[0];
  const percent = chapter.words.length > 0 ? Math.min(100, Math.round(((progress?.newWordsSeen ?? 0) / chapter.words.length) * 100)) : 0;
  return (
    <div className="page-content chapter-details-page">
      <button className="back-link" onClick={onBack}><ArrowRight size={16} /> חזרה למסלול</button>
      <section className="chapter-detail-hero">
        <div><p className="eyebrow eyebrow-light">{chapter.level.name} <span className="dot-separator">·</span> פרק {chapter.number}</p><h1>{chapter.name}</h1><p>{chapter.description}</p></div>
        <div className="chapter-detail-count"><strong>{chapter.words.length}</strong><span>מילים חדשות</span></div>
      </section>
      <div className="chapter-facts">
        <div><BookOpen size={18} /><span>{chapter.words.length} מילים</span></div>
        <div><Volume2 size={18} /><span>{chapter.sentences.length} משפטים</span></div>
        <div><Gamepad2 size={18} /><span>{chapter.phrases.length} ביטויים</span></div>
        <div><CheckCircle2 size={18} /><span>{percent}% היכרות</span></div>
      </div>
      {activeSession && <button className="resume-session" onClick={resume}><span><RotateCcw size={19} /></span><div><strong>יש לך מפגש פתוח</strong><small>מפגש {activeSession.sessionNo} · ממשיכים מהמקום האחרון</small></div><Play size={18} /></button>}
      {activeSession?.games[0] && <button className="resume-session resume-game" onClick={() => onResumeGame(activeSession.games[0].id, activeSession.games[0].gameType)}><span><Gamepad2 size={19} /></span><div><strong>יש לך משחק פתוח</strong><small>הניקוד נשמר · ממשיכים באותו משחק</small></div><Play size={18} /></button>}
      <section className="mode-section">
        <div className="section-heading"><div><p className="eyebrow">איך נלמד היום?</p><h2>בחר/י צורת למידה</h2></div></div>
        <div className="mode-options">
          {modes.map(({ value, label, icon: Icon, description }) => (
            <button key={value} className={`mode-option${mode === value ? ' selected' : ''}`} onClick={() => setMode(value)} aria-pressed={mode === value}>
              <span className="mode-icon"><Icon size={20} /></span><span className="mode-text"><strong>{label}</strong><small>{description}</small></span><span className="radio-indicator" />
            </button>
          ))}
        </div>
        {error && <div className="inline-alert" role="alert">{error}</div>}
        <button className="button button-primary start-session-button" onClick={start} disabled={isStarting || chapter.words.length === 0}>
          {isStarting ? 'מכינים את המפגש…' : 'התחלת מפגש'} <Play size={17} />
        </button>
      </section>
    </div>
  );
};
