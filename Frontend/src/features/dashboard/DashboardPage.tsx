import { useEffect, useState } from 'react';
import { ArrowLeft, BookOpenCheck, CalendarClock, Flame, RotateCcw, Sparkles } from 'lucide-react';
import { api } from '../../services/api';
import type { ChapterSummary } from '../app/types';
import type { AuthenticatedUser } from '@english-learning/shared/interfaces/auth';

interface DashboardData {
  currentChapter: ChapterSummary | null;
  totalChapters: number;
  completedChapters: number;
  wordsLearned: number;
  wordsDue: number;
  completedSessions: number;
  streak: number;
  dailyGoalMinutes: number;
  todayMinutes: number;
}

interface DashboardPageProps {
  user: AuthenticatedUser;
  onContinue: (chapterId: string) => void;
  onOpenPath: () => void;
}

export const DashboardPage = ({ user, onContinue, onOpenPath }: DashboardPageProps) => {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    api.get<DashboardData>('/learning/overview')
      .then((response) => { if (mounted) setData(response.data); })
      .catch(() => { if (mounted) setError('לא הצלחנו לטעון את ההתקדמות כרגע.'); })
      .finally(() => { if (mounted) setIsLoading(false); });
    return () => { mounted = false; };
  }, []);

  if (isLoading) return <div className="page-content"><div className="skeleton skeleton-title" /><div className="skeleton skeleton-hero" /><div className="skeleton skeleton-row" /></div>;

  const chapter = data?.currentChapter ?? null;
  const chapterProgress = chapter?.userProgress[0];
  const chapterWordCount = chapter?._count.words ?? 0;
  const chapterPercent = chapterWordCount > 0 ? Math.min(100, Math.round(((chapterProgress?.newWordsSeen ?? 0) / chapterWordCount) * 100)) : 0;

  return (
    <div className="page-content dashboard-page">
      <div className="page-heading dashboard-heading">
        <div><p className="eyebrow">מרחב הלמידה שלך</p><h1>שלום, {user.name}</h1><p className="page-subtitle">ממשיכים לבנות אנגלית, בקצב שלך.</p></div>
        <div className="today-chip"><Sparkles size={16} /><span>{new Intl.DateTimeFormat('he-IL', { weekday: 'long', day: 'numeric', month: 'long' }).format(new Date())}</span></div>
      </div>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="continue-band">
        <div className="continue-copy">
          <p className="eyebrow eyebrow-light">התחנה הבאה שלך</p>
          {chapter ? <><h2>{chapter.name}</h2><p>{chapter.level.name} <span className="dot-separator">·</span> פרק {chapter.number} <span className="dot-separator">·</span> {chapterWordCount} מילים</p></> : <><h2>המסלול שלך מתחיל כאן</h2><p>בחר/י פרק זמין כדי להתחיל ללמוד.</p></>}
          <button className="button button-warm" onClick={() => chapter ? onContinue(chapter.id) : onOpenPath()}>
            {chapter ? 'המשך למידה' : 'לצפייה במסלול'} <ArrowLeft size={17} />
          </button>
        </div>
        <div className="continue-progress" aria-label={`התקדמות בפרק ${chapterPercent}%`}>
          <div className="progress-ring" style={{ '--progress': `${chapterPercent * 3.6}deg` } as React.CSSProperties}><span>{chapterPercent}%</span></div>
          <p>{chapter ? 'התקדמות בפרק' : 'ההתקדמות תופיע כאן'}</p>
        </div>
        <div className="band-decoration" aria-hidden="true"><BookOpenCheck size={110} strokeWidth={0.7} /></div>
      </section>

      <section className="metrics-strip" aria-label="סיכום למידה">
        <article className="metric-item"><span className="metric-icon metric-icon-green"><BookOpenCheck size={19} /></span><div><strong>{data?.wordsLearned ?? 0}</strong><span>מילים שתורגלו</span></div></article>
        <article className="metric-item"><span className="metric-icon metric-icon-amber"><RotateCcw size={19} /></span><div><strong>{data?.wordsDue ?? 0}</strong><span>מילים שמחכות לחזרה</span></div></article>
        <article className="metric-item"><span className="metric-icon metric-icon-coral"><Flame size={19} /></span><div><strong>{data?.streak ?? 0}</strong><span>ימי למידה ברצף</span></div></article>
        <article className="metric-item"><span className="metric-icon metric-icon-blue"><CalendarClock size={19} /></span><div><strong>{data?.completedSessions ?? 0}</strong><span>מפגשים שהושלמו</span></div></article>
      </section>

      <div className="dashboard-lower-grid">
        <section className="section-panel path-summary">
          <div className="section-heading"><div><p className="eyebrow">המסלול שלי</p><h2>התקדמות בפרקים</h2></div><button className="text-button" onClick={onOpenPath}>לכל הפרקים <ArrowLeft size={15} /></button></div>
          <div className="chapter-progress-summary">
            <div className="summary-number">{data?.completedChapters ?? 0}<span> / {data?.totalChapters ?? 0}</span></div>
            <div className="summary-progress-track"><span style={{ width: `${data && data.totalChapters > 0 ? (data.completedChapters / data.totalChapters) * 100 : 0}%` }} /></div>
            <p>פרקים שהושלמו</p>
          </div>
        </section>
        <section className="section-panel daily-focus">
          <div className="section-heading"><div><p className="eyebrow">מיקוד יומי</p><h2>הצעד הבא</h2></div><span className="focus-mark"><Sparkles size={17} /></span></div>
          <p>{(data?.wordsDue ?? 0) > 0 ? `יש לך ${data?.wordsDue} מילים שמוכנות לחזרה.` : 'מילים לחזרה יופיעו כאן כשהלמידה תתקדם.'}</p>
          <div className="daily-goal-row"><span>יעד יומי</span><strong>{data?.todayMinutes ?? 0} / {data?.dailyGoalMinutes ?? 10} דקות</strong></div>
          <div className="thin-progress daily-goal-track"><span style={{ width: `${Math.min(100, Math.round((data?.todayMinutes ?? 0) / Math.max(data?.dailyGoalMinutes ?? 10, 1) * 100))}%` }} /></div>
          <button className="text-button" onClick={() => onContinue(chapter?.id ?? '')} disabled={!chapter}>למפגש הלמידה <ArrowLeft size={15} /></button>
        </section>
      </div>
    </div>
  );
};
