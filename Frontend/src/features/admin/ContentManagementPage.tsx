import { useEffect, useState, type FormEvent } from 'react';
import { Check, Clipboard, Download, Layers3, Plus, Power, RefreshCw, ShieldCheck, Upload, UsersRound } from 'lucide-react';
import { api, isUiPreviewMode } from '../../services/api';

interface ImportIssue { sheet: string; row?: number; field?: string; message: string }
interface PreviewResult {
  valid: boolean;
  errors: ImportIssue[];
  warnings: ImportIssue[];
  chapter: { chapterInfo: { Chapter_Number: number; Chapter_Name: string; Level: string; New_Words_Count: number } };
  canonicalLevel?: string;
  workbookFingerprint: string;
  unchanged: boolean;
  replaceConfirmationRequired: boolean;
  warningConfirmationRequired: boolean;
  counts: { words: number; sentences: number; phrases: number };
}
interface AdminChapter {
  id: string;
  number: number;
  name: string;
  status: string;
  isEnabled: boolean;
  level: { name: string };
  _count: { words: number; sentences: number; phrases: number };
}
interface AdminLevel { id: string; code: string; name: string; sortOrder: number; isActive: boolean }

export const ContentManagementPage = () => {
  const previewMode = isUiPreviewMode();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [chapters, setChapters] = useState<AdminChapter[]>([]);
  const [levels, setLevels] = useState<AdminLevel[]>([]);
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [confirmWarnings, setConfirmWarnings] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [levelName, setLevelName] = useState('');
  const [levelCode, setLevelCode] = useState('');
  const [levelSortOrder, setLevelSortOrder] = useState('');
  const [invitationUrl, setInvitationUrl] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadChapters = async () => {
    try {
      const response = await api.get<{ chapters: AdminChapter[] }>('/admin/chapters');
      setChapters(response.data.chapters);
    } catch { setError('לא הצלחנו לטעון את רשימת הפרקים.'); }
  };

  const loadLevels = async () => {
    try {
      const response = await api.get<{ levels: AdminLevel[] }>('/admin/levels');
      setLevels(response.data.levels);
    } catch { setError('לא הצלחנו לטעון את הרמות.'); }
  };

  useEffect(() => { void Promise.all([loadChapters(), loadLevels()]); }, []);

  const createLevel = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    try {
      await api.post('/admin/levels', { name: levelName, code: levelCode, sortOrder: Number(levelSortOrder || Math.max(0, ...levels.map((level) => level.sortOrder)) + 1) });
      setLevelName('');
      setLevelCode('');
      setLevelSortOrder('');
      setMessage('הרמה נוספה למסלול.');
      await loadLevels();
    } catch (requestError) {
      const detail = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(detail ?? 'לא הצלחנו להוסיף את הרמה.');
    }
  };

  const toggleLevel = async (level: AdminLevel) => {
    try {
      const response = await api.patch<{ level: AdminLevel }>(`/admin/levels/${level.id}`, { isActive: !level.isActive });
      setLevels((current) => current.map((item) => item.id === level.id ? response.data.level : item));
    } catch { setError('לא הצלחנו לעדכן את הרמה.'); }
  };

  const toggleChapter = async (chapter: AdminChapter) => {
    try {
      const response = await api.patch<{ chapter: AdminChapter }>(`/admin/chapters/${chapter.id}`, { isEnabled: !chapter.isEnabled });
      setChapters((current) => current.map((item) => item.id === chapter.id ? { ...item, ...response.data.chapter } : item));
    } catch { setError('לא הצלחנו לעדכן את הפרק.'); }
  };

  const preparePreview = async () => {
    if (!file) return;
    setError('');
    setMessage('');
    setIsPreviewing(true);
    setReplaceExisting(false);
    setConfirmWarnings(false);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const response = await api.post<PreviewResult>('/admin/chapters/import/preview', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setPreview(response.data);
    } catch (requestError) {
      const detail = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(detail ?? 'בדיקת הקובץ נכשלה.');
      setPreview(null);
    } finally { setIsPreviewing(false); }
  };

  const publish = async () => {
    if (!file || !preview) return;
    setError('');
    setMessage('');
    setIsPublishing(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('workbookFingerprint', preview.workbookFingerprint);
    formData.append('replaceExisting', String(replaceExisting));
    formData.append('confirmWarnings', String(confirmWarnings));
    try {
      const response = await api.post('/admin/chapters/import/publish', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
      setMessage(response.data.unchanged ? 'הפרק כבר פורסם ללא שינויים.' : 'הפרק נשמר ופורסם בהצלחה.');
      setPreview(null);
      setFile(null);
      await loadChapters();
    } catch (requestError) {
      const detail = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(detail ?? 'פרסום הפרק נכשל.');
    } finally { setIsPublishing(false); }
  };

  const createInvitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    setInvitationUrl('');
    try {
      const response = await api.post('/admin/invitations', { email: inviteEmail, role: 'USER' });
      setInvitationUrl(response.data.invitationUrl);
      setInviteEmail('');
      setMessage('ההזמנה נוצרה. קישור ההצטרפות מוצג כאן פעם אחת.');
    } catch (requestError) {
      const detail = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(detail ?? 'לא הצלחנו ליצור הזמנה.');
    }
  };

  const downloadTemplate = async () => {
    setError('');
    try {
      const response = await api.get('/admin/chapters/import/template', { responseType: 'blob' });
      const objectUrl = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = 'English_Chapter_Template.xlsx';
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
    } catch { setError('לא הצלחנו להוריד את התבנית.'); }
  };

  return (
    <div className="page-content admin-content-page">
      <div className="page-heading"><div><p className="eyebrow">מרחב מנהל</p><h1>ניהול תוכן</h1><p className="page-subtitle">מעלים פרק, בודקים את הנתונים ומפרסמים למסלול הלמידה.</p></div><span className="heading-symbol"><ShieldCheck size={23} /></span></div>
      {previewMode && <div className="preview-only-note">אפשר לעיין במסך, אבל העלאה, פרסום וניהול דורשים חיבור לשרת.</div>}
      {message && <div className="success-alert" role="status"><Check size={17} />{message}</div>}
      {error && <div className="inline-alert" role="alert">{error}</div>}

      <section className="admin-section import-section">
        <div className="section-heading"><div><p className="eyebrow">ייבוא פרק</p><h2>קובץ תוכן</h2></div><button className="button button-outline" onClick={downloadTemplate} disabled={previewMode}><Download size={16} /> הורדת תבנית</button></div>
        <div className="upload-row"><label className={`file-picker${previewMode ? ' disabled' : ''}`}><Upload size={19} /><span>{file?.name ?? 'בחירת קובץ Excel'}</span><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={previewMode} onChange={(event) => { setFile(event.target.files?.[0] ?? null); setPreview(null); }} /></label><button className="button button-primary" onClick={preparePreview} disabled={previewMode || !file || isPreviewing}>{isPreviewing ? 'בודקים…' : 'בדיקת קובץ'} <RefreshCw size={16} /></button></div>
        <p className="muted-copy">נדרשת תבנית הפרק הרשמית. הפרסום לא יתבצע לפני בדיקת הנתונים ואישור מפורש.</p>

        {preview && <div className="import-preview">
          <div className="preview-heading"><div><p className="eyebrow">תצוגה מקדימה</p><h3>{preview.chapter.chapterInfo.Chapter_Name}</h3><span>{preview.canonicalLevel ?? preview.chapter.chapterInfo.Level} · פרק {preview.chapter.chapterInfo.Chapter_Number}</span></div><span className={`preview-state${preview.valid ? ' valid' : ' invalid'}`}>{preview.valid ? 'מוכן לפרסום' : 'נדרשים תיקונים'}</span></div>
          <div className="preview-counts"><span><strong>{preview.counts.words}</strong> מילים</span><span><strong>{preview.counts.sentences}</strong> משפטים</span><span><strong>{preview.counts.phrases}</strong> ביטויים</span></div>
          {preview.errors.length > 0 && <IssueList title="שגיאות שחוסמות פרסום" issues={preview.errors} type="error" />}
          {preview.warnings.length > 0 && <IssueList title="נדרשת בדיקת מנהל" issues={preview.warnings} type="warning" />}
          {preview.replaceConfirmationRequired && <label className="confirmation-check"><input type="checkbox" checked={replaceExisting} onChange={(event) => setReplaceExisting(event.target.checked)} /><span>אני מאשר/ת החלפת תוכן הפרק הקיים. ההתקדמות האישית של המשתמשים תישמר.</span></label>}
          {preview.warningConfirmationRequired && <label className="confirmation-check"><input type="checkbox" checked={confirmWarnings} onChange={(event) => setConfirmWarnings(event.target.checked)} /><span>בדקתי את האזהרות ומאשר/ת להמשיך בפרסום.</span></label>}
          <button className="button button-primary publish-button" onClick={publish} disabled={previewMode || !preview.valid || isPublishing || (preview.replaceConfirmationRequired && !replaceExisting) || (preview.warningConfirmationRequired && !confirmWarnings)}>{isPublishing ? 'מפרסמים…' : 'אישור ופרסום'} <Check size={17} /></button>
        </div>}
      </section>

      <section className="admin-section level-admin-list"><div className="section-heading"><div><p className="eyebrow">מסלול דינמי</p><h2>רמות לימוד</h2></div><Layers3 size={21} /></div>
        {levels.map((level) => <div key={level.id} className="admin-level-row"><div><strong>{level.name}</strong><small dir="ltr">{level.code} · סדר {level.sortOrder}</small></div><span className={`status-pill${level.isActive ? ' status-published' : ''}`}>{level.isActive ? 'פעילה' : 'מושבתת'}</span><button className="text-button" disabled={previewMode} onClick={() => void toggleLevel(level)}>{level.isActive ? 'השבתה' : 'הפעלה'}</button></div>)}
        <form className="level-create-form" onSubmit={createLevel}><label>שם הרמה<input value={levelName} onChange={(event) => setLevelName(event.target.value)} minLength={2} maxLength={100} required disabled={previewMode} /></label><label>קוד באנגלית<input value={levelCode} onChange={(event) => setLevelCode(event.target.value)} dir="ltr" placeholder="upper-advanced" disabled={previewMode} /></label><label>סדר<input type="number" min="1" value={levelSortOrder || Math.max(0, ...levels.map((level) => level.sortOrder)) + 1} onChange={(event) => setLevelSortOrder(event.target.value)} required disabled={previewMode} /></label><button className="button button-outline" type="submit" disabled={previewMode}><Plus size={16} /> הוספת רמה</button></form>
      </section>

      <section className="admin-section chapter-admin-list"><div className="section-heading"><div><p className="eyebrow">תוכן במערכת</p><h2>פרקים</h2></div><button className="icon-button" onClick={() => void loadChapters()} aria-label="רענון פרקים"><RefreshCw size={17} /></button></div>
        {chapters.length === 0 ? <p className="muted-copy">עדיין לא פורסמו פרקים.</p> : <div className="admin-chapter-rows">{chapters.map((chapter) => <div key={chapter.id} className="admin-chapter-row"><div><strong>{chapter.name}</strong><small>{chapter.level.name} · פרק {chapter.number}</small></div><span>{chapter._count.words} מילים</span><span className={`status-pill status-${chapter.status.toLowerCase()}`}>{chapter.status === 'PUBLISHED' ? 'פורסם' : chapter.status === 'DRAFT' ? 'טיוטה' : 'ארכיון'}</span><button className="icon-button" disabled={previewMode} onClick={() => void toggleChapter(chapter)} title={chapter.isEnabled ? 'השבתת פרק' : 'הפעלת פרק'} aria-label={chapter.isEnabled ? 'השבתת פרק' : 'הפעלת פרק'}><Power size={16} /></button></div>)}</div>}
      </section>

      <section className="admin-section invitation-section"><div className="section-heading"><div><p className="eyebrow">ניהול משתמשים</p><h2>הזמנת לומד/ת</h2></div><UsersRound size={21} /></div><form className="invite-form" onSubmit={createInvitation}><label htmlFor="invite-email">כתובת אימייל</label><div><input id="invite-email" type="email" value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} dir="ltr" required disabled={previewMode} /><button className="button button-outline" type="submit" disabled={previewMode}><Plus size={16} /> יצירת הזמנה</button></div></form>{invitationUrl && <div className="invitation-link"><a href={invitationUrl} dir="ltr">{invitationUrl}</a><button className="icon-button" onClick={() => void navigator.clipboard.writeText(invitationUrl)} aria-label="העתקת קישור"><Clipboard size={17} /></button></div>}</section>
    </div>
  );
};

const IssueList = ({ title, issues, type }: { title: string; issues: ImportIssue[]; type: 'error' | 'warning' }) => (
  <div className={`issue-list issue-${type}`}><strong>{title} · {issues.length}</strong><ul>{issues.map((issue, index) => <li key={`${issue.sheet}-${issue.row}-${index}`}><b>{issue.sheet}{issue.row ? `, שורה ${issue.row}` : ''}{issue.field ? `, ${issue.field}` : ''}:</b> {issue.message}</li>)}</ul></div>
);
