import { useEffect, useState } from 'react';
import { BookMarked, Search, SlidersHorizontal } from 'lucide-react';
import { api } from '../../services/api';
import type { WordStatus } from '../app/types';

interface VocabularyItem {
  wordSenseId: string;
  selfAssessment: WordStatus | null;
  mastery: number;
  nextReviewAt: string | null;
  wordSense: { word: { lemma: string }; translation: string; partOfSpeech: string; exampleSentence: string };
}

const filters: Array<{ value: string; label: string }> = [
  { value: '', label: 'הכול' },
  { value: 'UNKNOWN', label: 'לחזרה' },
  { value: 'MEDIUM', label: 'חלקית' },
  { value: 'KNOWN', label: 'יודע/ת' },
];

const statusText: Record<string, string> = { UNKNOWN: 'לחזרה', MEDIUM: 'חלקית', KNOWN: 'יודע/ת' };

export const VocabularyPage = () => {
  const [words, setWords] = useState<VocabularyItem[]>([]);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    const timer = window.setTimeout(() => {
      setIsLoading(true);
      api.get<{ words: VocabularyItem[] }>('/vocabulary', { params: { search: search || undefined, status: status || undefined } })
        .then((response) => { if (mounted) setWords(response.data.words); })
        .catch(() => { if (mounted) setError('לא הצלחנו לטעון את אוצר המילים.'); })
        .finally(() => { if (mounted) setIsLoading(false); });
    }, 180);
    return () => { mounted = false; window.clearTimeout(timer); };
  }, [search, status]);

  const updateStatus = async (item: VocabularyItem, nextStatus: WordStatus) => {
    setError('');
    try {
      const response = await api.patch(`/vocabulary/${item.wordSenseId}/progress`, { selfAssessment: nextStatus });
      setWords((current) => current.map((word) => word.wordSenseId === item.wordSenseId ? { ...word, selfAssessment: response.data.progress.selfAssessment } : word));
    } catch {
      setError('לא הצלחנו לשמור את הסימון.');
    }
  };

  return (
    <div className="page-content vocabulary-page">
      <div className="page-heading"><div><p className="eyebrow">המילים שפגשת בדרך</p><h1>אוצר המילים שלי</h1><p className="page-subtitle">חיפוש, סינון ועדכון ההיכרות שלך עם כל מילה.</p></div><span className="heading-symbol"><BookMarked size={23} /></span></div>
      <div className="vocabulary-toolbar"><label className="search-field"><Search size={18} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="חיפוש באנגלית או בעברית" /></label><div className="filter-label"><SlidersHorizontal size={16} /><span>סינון</span></div><div className="filter-tabs" role="group" aria-label="סינון לפי היכרות">{filters.map((filter) => <button key={filter.value} className={status === filter.value ? 'selected' : ''} onClick={() => setStatus(filter.value)}>{filter.label}</button>)}</div></div>
      {error && <div className="inline-alert" role="alert">{error}</div>}
      {isLoading ? <div className="skeleton skeleton-list" /> : words.length === 0 ? <section className="empty-state"><span className="empty-icon"><BookMarked size={25} /></span><h2>{search || status ? 'לא נמצאו מילים מתאימות' : 'אוצר המילים עדיין ריק'}</h2><p>{search || status ? 'נסו לשנות את החיפוש או את הסינון.' : 'מילים יתווספו כאן מתוך פרקים שתלמדו.'}</p></section> : (
        <div className="vocabulary-list">
          {words.map((item) => (
            <article className="vocabulary-row" key={item.wordSenseId}>
              <div className="vocabulary-word"><strong lang="en" dir="ltr">{item.wordSense.word.lemma}</strong><span>{item.wordSense.partOfSpeech}</span></div>
              <div className="vocabulary-meaning"><strong>{item.wordSense.translation}</strong><small lang="en" dir="ltr">{item.wordSense.exampleSentence}</small></div>
              <div className={`word-status status-${item.selfAssessment?.toLowerCase() ?? 'none'}`}>{item.selfAssessment ? statusText[item.selfAssessment] : 'טרם סומן'}</div>
              <div className="word-status-actions">{(['UNKNOWN', 'MEDIUM', 'KNOWN'] as WordStatus[]).map((value) => <button key={value} className={`status-dot status-dot-${value.toLowerCase()}${item.selfAssessment === value ? ' active' : ''}`} onClick={() => void updateStatus(item, value)} aria-label={`סימון ${item.wordSense.word.lemma}: ${statusText[value]}`} title={statusText[value]} />)}</div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
