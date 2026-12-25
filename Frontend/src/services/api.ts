import axios, { type AxiosAdapter, type AxiosResponse } from 'axios';

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? 'http://localhost:5000/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

let uiPreviewMode = false;
let previewPreferences = { dailyGoalMinutes: 10, preferredStudyMode: 'MIXED' };
const networkAdapter = axios.getAdapter(api.defaults.adapter);

const emptyPreviewAdapter: AxiosAdapter = async (config) => {
  const url = config.url ?? '';
  const method = (config.method ?? 'get').toLowerCase();
  let data: unknown = {};

  if (method === 'get' && url === '/learning/overview') {
    data = { currentChapter: null, totalChapters: 0, completedChapters: 0, wordsLearned: 0, wordsDue: 0, completedSessions: 0, streak: 0, dailyGoalMinutes: previewPreferences.dailyGoalMinutes, todayMinutes: 0 };
  } else if (method === 'get' && url === '/chapters') {
    data = { levels: [] };
  } else if (method === 'get' && url === '/progress/overview') {
    data = { wordsTracked: 0, averageMastery: 0, dueWords: 0, completedChapters: 0, chapterProgress: [], gameAccuracy: 0, gameAnswers: 0 };
  } else if (method === 'get' && (url === '/progress/chapters' || url === '/progress/words' || url === '/vocabulary' || url === '/vocabulary/due' || url === '/admin/chapters' || url === '/admin/levels')) {
    data = url === '/admin/levels' ? { levels: [] } : url === '/admin/chapters' ? { chapters: [] } : { words: [], chapters: [] };
  } else if (method === 'get' && url === '/profile') {
    data = { profile: { id: 'preview-user', email: 'preview@local', name: 'תצוגה מקדימה', role: 'ADMIN', ...previewPreferences } };
  } else if (method === 'patch' && url === '/profile/preferences') {
    const change = config.data ? JSON.parse(config.data as string) as Partial<typeof previewPreferences> : {};
    previewPreferences = { ...previewPreferences, ...change };
    data = { profile: { id: 'preview-user', email: 'preview@local', name: 'תצוגה מקדימה', role: 'ADMIN', ...previewPreferences } };
  } else if (method === 'get' && url.startsWith('/admin/chapters/import/template')) {
    data = new Blob();
  } else if (method === 'post' && url.endsWith('/logout')) {
    data = null;
  }

  return {
    data,
    status: 200,
    statusText: 'OK',
    headers: {},
    config,
  } as AxiosResponse;
};

api.defaults.adapter = (config) => uiPreviewMode ? emptyPreviewAdapter(config) : networkAdapter(config);

export function setUiPreviewMode(enabled: boolean): void {
  uiPreviewMode = enabled;
}

export function isUiPreviewMode(): boolean {
  return uiPreviewMode;
}
