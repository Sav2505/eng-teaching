import { useState, type FormEvent } from 'react';
import { ArrowLeft, BookOpen, ShieldCheck } from 'lucide-react';
import type { AuthenticatedUser } from '@english-learning/shared/interfaces/auth';
import { api } from '../../services/api';

interface AuthPageProps {
  onAuthenticated: (user: AuthenticatedUser) => void;
}

export const AuthPage = ({ onAuthenticated }: AuthPageProps) => {
  const invitationToken = new URLSearchParams(window.location.search).get('token');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setIsSubmitting(true);
    try {
      const response = invitationToken
        ? await api.post('/auth/accept-invitation', { token: invitationToken, name, password })
        : await api.post('/auth/login', { email, password });
      onAuthenticated(response.data.user as AuthenticatedUser);
      if (invitationToken) window.history.replaceState({}, '', window.location.pathname);
    } catch (requestError) {
      const message = (requestError as { response?: { data?: { error?: string } } }).response?.data?.error;
      setError(message ?? 'לא הצלחנו להתחבר לשרת. בדוק שהשרת ומסד הנתונים פועלים.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-brand-panel">
        <div className="auth-brand-mark"><BookOpen size={24} strokeWidth={2.2} /></div>
        <p className="eyebrow">ENGLISH LEARNING</p>
        <h1>אנגלית, צעד<br />אחד בכל פעם.</h1>
        <p className="auth-brand-copy">מסלול אישי, מילים שחוזרות בזמן הנכון, ותרגול שמתקדם איתך.</p>
        <div className="auth-brand-foot"><ShieldCheck size={17} /> הלמידה וההתקדמות נשמרות בחשבון שלך</div>
      </section>
      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <div className="auth-mobile-mark"><BookOpen size={22} /> English Learning</div>
          <p className="eyebrow">{invitationToken ? 'הצטרפות ללמידה' : 'ברוכים השבים'}</p>
          <h2>{invitationToken ? 'יצירת החשבון שלך' : 'כניסה לחשבון'}</h2>
          <p className="auth-subtitle">{invitationToken ? 'ההזמנה שלך מוכנה. קבע/י שם וסיסמה כדי להתחיל.' : 'התחבר/י כדי להמשיך מהמקום שבו עצרת.'}</p>
          <form onSubmit={handleSubmit} className="auth-form">
            {invitationToken ? (
              <>
                <label htmlFor="account-name">שם</label>
                <input id="account-name" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} required />
              </>
            ) : (
              <>
                <label htmlFor="account-email">כתובת אימייל</label>
                <input id="account-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" required />
              </>
            )}
            <label htmlFor="account-password">סיסמה</label>
            <input id="account-password" type="password" autoComplete={invitationToken ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={invitationToken ? 12 : 1} maxLength={256} required />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button type="submit" className="button button-primary auth-submit" disabled={isSubmitting}>
              {isSubmitting ? 'מתחברים…' : invitationToken ? 'יצירת חשבון' : 'כניסה'}
              <ArrowLeft size={17} />
            </button>
          </form>
          {!invitationToken && <p className="auth-invite-note">הגישה לאפליקציה ניתנת באמצעות הזמנה בלבד.</p>}
        </div>
      </section>
    </main>
  );
};
