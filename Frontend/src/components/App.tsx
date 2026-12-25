import './App.css';
import { useEffect, useState } from 'react';
import type { AuthenticatedUser } from '@english-learning/shared/interfaces/auth';
import { api, isUiPreviewMode, setUiPreviewMode } from '../services/api';
import { AppShell } from '../features/app/AppShell';
import { UnavailablePage } from '../features/app/UnavailablePage';
import type { AppView } from '../features/app/types';
import { AuthPage } from '../features/auth/AuthPage';
import { DashboardPage } from '../features/dashboard/DashboardPage';
import { LearningPathPage } from '../features/chapters/LearningPathPage';
import { ChapterDetailsPage } from '../features/chapters/ChapterDetailsPage';
import { LearningSessionPage } from '../features/learning/LearningSessionPage';
import { GameSelectionPage } from '../features/games/GameSelectionPage';
import { GamePage } from '../features/games/GamePage';
import { VocabularyPage } from '../features/vocabulary/VocabularyPage';
import { ProgressPage } from '../features/progress/ProgressPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { ContentManagementPage } from '../features/admin/ContentManagementPage';
import type { GameType, SessionMode } from '../features/app/types';

const previewUser: AuthenticatedUser = {
  id: 'preview-user',
  email: 'preview@local',
  name: 'תצוגה מקדימה',
  role: 'ADMIN',
};

export const App = () => {
  const [user, setUser] = useState<AuthenticatedUser | null>(null);
  const [authState, setAuthState] = useState<'checking' | 'signed-out' | 'signed-in' | 'unavailable'>('checking');
  const [view, setView] = useState<AppView>('dashboard');
  const [chapterId, setChapterId] = useState('');
  const [learningSessionId, setLearningSessionId] = useState('');
  const [sessionMode, setSessionMode] = useState<SessionMode>('CARDS');
  const [gameSessionId, setGameSessionId] = useState('');
  const [gameType, setGameType] = useState<GameType>('MEMORY');

  const checkSession = async () => {
    try {
      const response = await api.get<{ user: AuthenticatedUser }>('/auth/me');
      setUser(response.data.user);
      setAuthState('signed-in');
    } catch (error) {
      const status = (error as { response?: { status?: number } }).response?.status;
      if (import.meta.env.DEV && status !== 401) {
        setUiPreviewMode(true);
        setUser(previewUser);
        setAuthState('signed-in');
        return;
      }
      setAuthState(status === 401 ? 'signed-out' : 'unavailable');
    }
  };

  useEffect(() => {
    void checkSession();
  }, []);

  const logout = async () => {
    const wasPreview = isUiPreviewMode();
    if (!wasPreview) {
      try { await api.post('/auth/logout'); } catch { /* The local session is cleared regardless. */ }
    }
    setUiPreviewMode(false);
    setUser(null);
    setAuthState(wasPreview ? 'unavailable' : 'signed-out');
  };

  const enterPreview = () => {
    setUiPreviewMode(true);
    setUser(previewUser);
    setAuthState('signed-in');
  };

  if (authState === 'checking') {
    return <main className="loading-screen" dir="rtl"><span className="loading-mark" /><p>בודקים את החיבור לחשבון…</p></main>;
  }
  if (authState === 'unavailable') return <UnavailablePage onRetry={checkSession} onPreview={enterPreview} />;
  if (authState === 'signed-out' || !user) return <AuthPage onAuthenticated={(authenticatedUser) => { setUser(authenticatedUser); setAuthState('signed-in'); }} />;

  const startSession = (sessionId: string, mode: SessionMode) => {
    setLearningSessionId(sessionId);
    setSessionMode(mode);
    setView(mode === 'GAMES' ? 'games' : 'session');
  };
  const startGame = (sessionId: string, type: GameType) => {
    setGameSessionId(sessionId);
    setGameType(type);
    setView('game');
  };
  const finishGame = async () => {
    if (learningSessionId) await api.post(`/learning/sessions/${learningSessionId}/complete`).catch(() => undefined);
    setView('dashboard');
  };
  const activeView: AppView = ['chapter', 'session', 'games', 'game'].includes(view) ? 'path' : view;

  let page;
  if (view === 'dashboard') {
    page = <DashboardPage user={user} onContinue={(id) => { setChapterId(id); setView('chapter'); }} onOpenPath={() => setView('path')} />;
  } else if (view === 'path') {
    page = <LearningPathPage onOpenChapter={(id) => { setChapterId(id); setView('chapter'); }} />;
  } else if (view === 'chapter' && chapterId) {
    page = <ChapterDetailsPage chapterId={chapterId} onBack={() => setView('path')} onStartSession={startSession} onResumeGame={(id, type) => { setGameSessionId(id); setGameType(type); setView('game'); }} />;
  } else if (view === 'session' && learningSessionId) {
    page = <LearningSessionPage sessionId={learningSessionId} mode={sessionMode} onExit={() => setView('chapter')} onChooseGame={() => setView('games')} />;
  } else if (view === 'games' && learningSessionId) {
    page = <GameSelectionPage learningSessionId={learningSessionId} onBack={() => setView(sessionMode === 'MIXED' ? 'session' : 'chapter')} onStartGame={startGame} />;
  } else if (view === 'game' && gameSessionId) {
    page = <GamePage gameSessionId={gameSessionId} gameType={gameType} onExit={() => setView('games')} onFinished={finishGame} />;
  } else if (view === 'vocabulary') {
    page = <VocabularyPage />;
  } else if (view === 'progress') {
    page = <ProgressPage />;
  } else if (view === 'profile') {
    page = <ProfilePage user={user} onLogout={logout} />;
  } else if (view === 'admin' && user.role === 'ADMIN') {
    page = <ContentManagementPage />;
  } else {
    page = <LearningPathPage onOpenChapter={(id) => { setChapterId(id); setView('chapter'); }} />;
  }

  return (
    <AppShell user={user} activeView={activeView} focused={view === 'session' || view === 'game'} previewMode={isUiPreviewMode()} onNavigate={setView} onLogout={logout}>
      {page}
    </AppShell>
  );
};
