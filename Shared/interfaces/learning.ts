export type WordSelfAssessment = 'KNOWN' | 'MEDIUM' | 'UNKNOWN';

export interface WordProgressUpdate {
  selfAssessment?: WordSelfAssessment;
  confidence?: number;
}

export interface GameAnswerResult {
  userId: string;
  gameType: string;
  sessionId: string;
  wordId: string;
  isCorrect: boolean;
  responseTimeMs: number;
  attemptNumber: number;
  createdAt: string;
}
