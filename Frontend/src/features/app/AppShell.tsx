import {
  BookOpen,
  ChartNoAxesColumnIncreasing,
  ChevronLeft,
  Eye,
  House,
  LibraryBig,
  LogOut,
  Route,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import type { ReactNode } from 'react';
import type { AuthenticatedUser } from '@english-learning/shared/interfaces/auth';
import type { AppView } from './types';

interface AppShellProps {
  user: AuthenticatedUser;
  activeView: AppView;
  focused?: boolean;
  previewMode?: boolean;
  onNavigate: (view: AppView) => void;
  onLogout: () => void;
  children: ReactNode;
}

const navigation: Array<{ view: AppView; label: string; icon: typeof House }> = [
  { view: 'dashboard', label: 'ראשי', icon: House },
  { view: 'path', label: 'מסלול למידה', icon: Route },
  { view: 'vocabulary', label: 'אוצר מילים', icon: LibraryBig },
  { view: 'progress', label: 'ההתקדמות שלי', icon: ChartNoAxesColumnIncreasing },
  { view: 'profile', label: 'פרופיל', icon: UserRound },
];

export const AppShell = ({ user, activeView, focused = false, previewMode = false, onNavigate, onLogout, children }: AppShellProps) => (
  <div className={`app-shell${focused ? ' app-shell-focused' : ''}`} dir="rtl">
    {!focused && (
      <aside className="app-sidebar">
        <button className="brand-lockup" onClick={() => onNavigate('dashboard')} aria-label="לעמוד הראשי">
          <span className="brand-mark"><BookOpen size={22} /></span>
          <span className="brand-name">English <small>Learning</small></span>
        </button>
        <p className="nav-caption">הלמידה שלי</p>
        <nav className="primary-nav" aria-label="ניווט ראשי">
          {navigation.map(({ view, label, icon: Icon }) => (
            <button key={view} className={`nav-link${activeView === view ? ' active' : ''}`} onClick={() => onNavigate(view)}>
              <Icon size={19} strokeWidth={1.8} />
              <span>{label}</span>
              {activeView === view && <ChevronLeft size={16} className="nav-active-arrow" />}
            </button>
          ))}
        </nav>
        {user.role === 'ADMIN' && (
          <>
            <p className="nav-caption nav-caption-admin">ניהול</p>
            <button className={`nav-link${activeView === 'admin' ? ' active' : ''}`} onClick={() => onNavigate('admin')}>
              <ShieldCheck size={19} strokeWidth={1.8} /><span>ניהול תוכן</span>
              {activeView === 'admin' && <ChevronLeft size={16} className="nav-active-arrow" />}
            </button>
          </>
        )}
        <div className="sidebar-spacer" />
        <div className="sidebar-user">
          <span className="user-avatar"><UserRound size={18} /></span>
          <span className="user-identity"><strong>{user.name}</strong><small>{user.email}</small></span>
          <button className="icon-button logout-button" title="התנתקות" aria-label="התנתקות" onClick={onLogout}><LogOut size={17} /></button>
        </div>
      </aside>
    )}
    <main className="app-main">
      {!focused && (
        <header className="mobile-header">
          <button className="brand-lockup" onClick={() => onNavigate('dashboard')} aria-label="לעמוד הראשי">
            <span className="brand-mark"><BookOpen size={20} /></span><span className="brand-name">English <small>Learning</small></span>
          </button>
          <div className="mobile-header-actions">
            {user.role === 'ADMIN' && <button className={`icon-button${activeView === 'admin' ? ' active' : ''}`} title="ניהול תוכן" aria-label="ניהול תוכן" onClick={() => onNavigate('admin')}><ShieldCheck size={18} /></button>}
            <button className="icon-button" title="התנתקות" aria-label="התנתקות" onClick={onLogout}><LogOut size={18} /></button>
          </div>
        </header>
      )}
      {previewMode && <div className="preview-mode-banner" role="status"><Eye size={16} /><span>תצוגת ממשק בלבד · אין חיבור לשרת או שמירת נתונים</span><button onClick={onLogout}>יציאה מתצוגה</button></div>}
      {children}
    </main>
    {!focused && (
      <nav className="mobile-nav" aria-label="ניווט ראשי">
        {navigation.slice(0, 5).map(({ view, label, icon: Icon }) => (
          <button key={view} className={`mobile-nav-link${activeView === view ? ' active' : ''}`} onClick={() => onNavigate(view)}>
            <Icon size={19} /><span>{label}</span>
          </button>
        ))}
      </nav>
    )}
  </div>
);
