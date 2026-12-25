export type AppView = 'dashboard' | 'path' | 'vocabulary' | 'progress' | 'profile' | 'admin' | 'chapter' | 'session' | 'games' | 'game';
export type SessionMode = 'CARDS' | 'GAMES' | 'MIXED';
export type GameType = 'MEMORY' | 'TARGET_SHOOTING' | 'BASKETBALL' | 'SENTENCE_COMPLETION';
export type WordStatus = 'KNOWN' | 'MEDIUM' | 'UNKNOWN';

export interface ChapterSummary {
  id: string;
  number: number;
  name: string;
  description: string;
  difficulty: number | null;
  status?: string;
  level: { id: string; code: string; name: string; sortOrder?: number };
  _count: { words: number; sentences?: number; phrases?: number };
  userProgress: Array<{ startedAt: string | null; completedAt: string | null; newWordsSeen: number; mastery: number }>;
  isEnabled?: boolean;
}

export interface ChapterLevel {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  chapters: ChapterSummary[];
}

export interface SessionWord {
  id: string;
  word: string;
  translation: string;
  partOfSpeech: string;
  exampleSentence: string;
  exampleTranslation: string;
  pronunciation: string | null;
  difficulty: number;
}

export interface ApiError {
  error: string;
}
