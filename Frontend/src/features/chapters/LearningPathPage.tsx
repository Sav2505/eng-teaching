import { useEffect, useState } from 'react';
import { ArrowLeft, Check, LockKeyhole, Route } from 'lucide-react';
import { api } from '../../services/api';
import type { ChapterLevel } from '../app/types';

interface LearningPathPageProps {
  onOpenChapter: (chapterId: string) => void;
}

export const LearningPathPage = ({ onOpenChapter }: LearningPathPageProps) => {
  const [levels, setLevels] = useState<ChapterLevel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api.get<{ levels: ChapterLevel[] }>('/chapters')
      .then((response) => { if (mounted) setLevels(response.data.levels); })
      .catch(() => { if (mounted) setError('לא הצלחנו לטעון את המסלול.'); })
      .finally(() => { if (mounted) setIsLoading(false); });
    return () => { mounted = false; };
  }, []);

  const orderedChapters = levels.flatMap((level) => level.chapters);
  const firstIncompleteIndex = orderedChapters.findIndex((chapter) => !chapter.userProgress[0]?.completedAt);
  const lastUnlockedIndex = firstIncompleteIndex < 0 ? orderedChapters.length - 1 : firstIncompleteIndex;
  const chapterIndices = new Map(orderedChapters.map((chapter, index) => [chapter.id, index]));

  return (
    <div className="page-content path-page">
      <div className="page-heading"><div><p className="eyebrow">המסע שלך באנגלית</p><h1>מסלול למידה</h1><p className="page-subtitle">מתקדמים פרק אחר פרק, וחוזרים למילים בזמן הנכון.</p></div><span className="heading-symbol"><Route size={23} /></span></div>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      {isLoading ? <div className="skeleton skeleton-list" /> : levels.length === 0 || levels.every((level) => level.chapters.length === 0) ? (
        <section className="empty-state"><span className="empty-icon"><Route size={25} /></span><h2>המסלול עדיין ריק</h2><p>פרקים יופיעו כאן אחרי שמנהל/ת התוכן יעלה ויפרסם אותם.</p></section>
      ) : (
        <div className="learning-levels">
          {levels.filter((level) => level.chapters.length > 0).map((level, levelIndex) => (
            <section className="level-section" key={level.id}>
              <div className="level-heading"><span className="level-index">{String(levelIndex + 1).padStart(2, '0')}</span><div><p className="eyebrow">רמה {levelIndex + 1}</p><h2>{level.name}</h2></div><span className="level-line" /></div>
              <div className="chapter-list">
                {level.chapters.map((chapter) => {
                  const progress = chapter.userProgress[0];
                  const isComplete = Boolean(progress?.completedAt);
                  const isAvailable = (chapterIndices.get(chapter.id) ?? Number.MAX_SAFE_INTEGER) <= lastUnlockedIndex;
                  const percent = chapter._count.words > 0 ? Math.min(100, Math.round(((progress?.newWordsSeen ?? 0) / chapter._count.words) * 100)) : 0;
                  return (
                    <article className={`chapter-row${isComplete ? ' chapter-complete' : ''}${!isAvailable ? ' chapter-locked' : ''}`} key={chapter.id}>
                      <span className="chapter-status">{isComplete ? <Check size={18} /> : !isAvailable ? <LockKeyhole size={17} /> : <span>{chapter.number}</span>}</span>
                      <div className="chapter-row-main"><span className="chapter-number">פרק {chapter.number}</span><h3>{chapter.name}</h3><span className="chapter-meta">{chapter._count.words} מילים</span></div>
                      <div className="chapter-row-progress"><div className="thin-progress"><span style={{ width: `${isComplete ? 100 : percent}%` }} /></div><small>{isComplete ? 'הושלם' : `${percent}%`}</small></div>
                      <button className="icon-button chapter-open" disabled={!isAvailable} onClick={() => onOpenChapter(chapter.id)} aria-label={`פתיחת ${chapter.name}`} title={isAvailable ? 'פתיחת פרק' : 'הפרק ייפתח בהמשך'}><ArrowLeft size={18} /></button>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
