import { useEffect, useState } from 'react';
import { Check, LogOut, Mail, ShieldCheck, UserRound } from 'lucide-react';
import type { AuthenticatedUser } from '@english-learning/shared/interfaces/auth';
import { api, isUiPreviewMode } from '../../services/api';
import type { SessionMode } from '../app/types';

interface ProfilePageProps {
  user: AuthenticatedUser;
  onLogout: () => void;
}

interface ProfilePreferences {
  dailyGoalMinutes: number;
  preferredStudyMode: SessionMode;
}

const goalOptions = [5, 10, 15, 20, 30, 45, 60];
const modeOptions: Array<{ value: SessionMode; label: string }> = [
  { value: 'CARDS', label: 'כרטיסיות' },
  { value: 'MIXED', label: 'שילוב' },
  { value: 'GAMES', label: 'משחקים' },
];

export const ProfilePage = ({ user, onLogout }: ProfilePageProps) => {
  const [preferences, setPreferences] = useState<ProfilePreferences>({ dailyGoalMinutes: 10, preferredStudyMode: 'MIXED' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    api.get<{ profile: ProfilePreferences }>('/profile')
      .then((response) => { if (mounted) setPreferences(response.data.profile); })
      .catch(() => { if (mounted) setError('לא הצלחנו לטעון את ההעדפות.'); });
    return () => { mounted = false; };
  }, []);

  const updatePreference = async (change: Partial<ProfilePreferences>) => {
    setError('');
    setMessage('');
    try {
      const response = await api.patch<{ profile: ProfilePreferences }>('/profile/preferences', change);
      setPreferences(response.data.profile);
      setMessage(isUiPreviewMode() ? 'השינוי זמני לתצוגה בלבד ואינו נשמר.' : 'ההעדפות נשמרו.');
    } catch {
      setError('לא הצלחנו לשמור את ההעדפה.');
    }
  };

  return (
    <div className="page-content profile-page">
      <div className="page-heading"><div><p className="eyebrow">החשבון שלך</p><h1>פרופיל</h1><p className="page-subtitle">פרטים והעדפות הלמידה האישיות שלך.</p></div><span className="heading-symbol"><UserRound size={23} /></span></div>
      <section className="profile-panel"><div className="profile-avatar"><UserRound size={29} /></div><div className="profile-details"><h2>{user.name}</h2><p><Mail size={16} /> <span dir="ltr">{user.email}</span></p><p><ShieldCheck size={16} /> {user.role === 'ADMIN' ? 'מנהל/ת תוכן' : 'לומד/ת'}</p></div><button className="button button-outline profile-logout" onClick={onLogout}><LogOut size={17} /> התנתקות</button></section>
      <section className="profile-preferences"><p className="eyebrow">העדפות למידה</p><h2>יעד יומי</h2><p className="muted-copy">בחר/י כמה דקות תרצה/י ללמוד ביום.</p><div className="goal-options">{goalOptions.map((minutes) => <button key={minutes} className={preferences.dailyGoalMinutes === minutes ? 'selected' : ''} onClick={() => void updatePreference({ dailyGoalMinutes: minutes })} aria-pressed={preferences.dailyGoalMinutes === minutes}>{minutes}<small>דק׳</small></button>)}</div><h2 className="preferred-mode-title">דרך למידה מועדפת</h2><div className="filter-tabs preference-mode-tabs">{modeOptions.map((mode) => <button key={mode.value} className={preferences.preferredStudyMode === mode.value ? 'selected' : ''} onClick={() => void updatePreference({ preferredStudyMode: mode.value })}>{mode.label}</button>)}</div>{message && <p className="preference-message"><Check size={14} />{message}</p>}{error && <div className="inline-alert">{error}</div>}</section>
    </div>
  );
};
