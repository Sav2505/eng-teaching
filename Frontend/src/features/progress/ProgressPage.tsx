import { useEffect, useState } from 'react';
import { Activity, Award, ChartNoAxesColumnIncreasing, RotateCcw, Target } from 'lucide-react';
import { api } from '../../services/api';

interface ProgressOverview {
  wordsTracked: number;
  averageMastery: number;
  dueWords: number;
  completedChapters: number;
  gameAccuracy: number;
  gameAnswers: number;
}
interface ChapterProgressItem {
  chapterId: string;
  newWordsSeen: number;
  mastery: number;
  completedAt: string | null;
  chapter: { name: string; number: number; level: { name: string }; _count: { words: number } };
}

export const ProgressPage = () => {
  const [overview, setOverview] = useState<ProgressOverview | null>(null);
  const [chapters, setChapters] = useState<ChapterProgressItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    Promise.all([
      api.get<ProgressOverview>('/progress/overview'),
      api.get<{ chapters: ChapterProgressItem[] }>('/progress/chapters'),
    ]).then(([overviewResponse, chaptersResponse]) => {
      if (!mounted) return;
      setOverview(overviewResponse.data);
      setChapters(chaptersResponse.data.chapters);
    }).catch(() => { if (mounted) setError('לא הצלחנו לטעון את נתוני ההתקדמות.'); })
      .finally(() => { if (mounted) setIsLoading(false); });
    return () => { mounted = false; };
  }, []);

  if (isLoading) return <div className="page-content"><div className="skeleton skeleton-title" /><div className="skeleton skeleton-row" /></div>;

  return (
    <div className="page-content progress-page">
      <div className="page-heading"><div><p className="eyebrow">הדרך שלך באנגלית</p><h1>ההתקדמות שלי</h1><p className="page-subtitle">התקדמות עקבית חשובה יותר משלמות.</p></div><span className="heading-symbol"><ChartNoAxesColumnIncreasing size={23} /></span></div>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      <section className="progress-metrics">
        <article className="progress-metric"><span className="metric-icon metric-icon-green"><Award size={19} /></span><strong>{overview?.wordsTracked ?? 0}</strong><span>מילים שתורגלו</span></article>
        <article className="progress-metric"><span className="metric-icon metric-icon-blue"><Target size={19} /></span><strong>{Math.round((overview?.averageMastery ?? 0) * 100)}%</strong><span>שליטה ממוצעת</span></article>
        <article className="progress-metric"><span className="metric-icon metric-icon-amber"><RotateCcw size={19} /></span><strong>{overview?.dueWords ?? 0}</strong><span>ממתינות לחזרה</span></article>
        <article className="progress-metric"><span className="metric-icon metric-icon-coral"><Activity size={19} /></span><strong>{overview?.gameAnswers ? `${Math.round(overview.gameAccuracy * 100)}%` : '—'}</strong><span>דיוק במשחקים</span></article>
      </section>
      <section className="section-panel progress-chapters-panel"><div className="section-heading"><div><p className="eyebrow">מסלול הלמידה</p><h2>התקדמות לפי פרק</h2></div></div>
        {chapters.length === 0 ? <p className="muted-copy">התקדמות בפרקים תופיע אחרי שתתחילו ללמוד.</p> : <div className="progress-chapter-list">{chapters.map((item) => {
          const percent = item.chapter._count.words ? Math.min(100, Math.round(item.newWordsSeen / item.chapter._count.words * 100)) : 0;
          return <div className="progress-chapter-row" key={item.chapterId}><div className="progress-chapter-title"><strong>{item.chapter.name}</strong><small>{item.chapter.level.name} · פרק {item.chapter.number}</small></div><div className="progress-chapter-track"><span style={{ width: `${item.completedAt ? 100 : percent}%` }} /></div><strong className="progress-percent">{item.completedAt ? '100%' : `${percent}%`}</strong></div>;
        })}</div>}
      </section>
    </div>
  );
};
