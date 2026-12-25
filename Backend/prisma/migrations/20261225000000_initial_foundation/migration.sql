-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "dailyGoalMinutes" INTEGER NOT NULL DEFAULT 10,
    "preferredStudyMode" TEXT NOT NULL DEFAULT 'MIXED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "auth_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_invitations" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'USER',
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "acceptedAt" DATETIME,
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_invitations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "levels" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "chapters" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "stableKey" TEXT NOT NULL,
    "levelId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "difficulty" INTEGER,
    "sortOrder" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sourceHash" TEXT,
    "contentVersion" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "chapters_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "words" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "language" TEXT NOT NULL DEFAULT 'en',
    "lemma" TEXT NOT NULL,
    "normalizedLemma" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "word_senses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "wordId" TEXT NOT NULL,
    "senseKey" TEXT NOT NULL,
    "translation" TEXT NOT NULL,
    "partOfSpeech" TEXT NOT NULL,
    "exampleSentence" TEXT NOT NULL,
    "exampleTranslation" TEXT NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "synonyms" JSONB NOT NULL DEFAULT [],
    "pronunciation" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "word_senses_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "words" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "chapter_words" (
    "chapterId" TEXT NOT NULL,
    "wordSenseId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "isNew" BOOLEAN NOT NULL DEFAULT true,

    PRIMARY KEY ("chapterId", "wordSenseId"),
    CONSTRAINT "chapter_words_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "chapter_words_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sentences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "chapterId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "translation" TEXT NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "sentences_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "sentence_words" (
    "sentenceId" TEXT NOT NULL,
    "wordSenseId" TEXT NOT NULL,
    "isMissing" BOOLEAN NOT NULL DEFAULT false,

    PRIMARY KEY ("sentenceId", "wordSenseId"),
    CONSTRAINT "sentence_words_sentenceId_fkey" FOREIGN KEY ("sentenceId") REFERENCES "sentences" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "sentence_words_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "phrases" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "language" TEXT NOT NULL DEFAULT 'en-he',
    "text" TEXT NOT NULL,
    "normalizedText" TEXT NOT NULL,
    "translation" TEXT NOT NULL,
    "example" TEXT NOT NULL,
    "exampleTranslation" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "chapter_phrases" (
    "chapterId" TEXT NOT NULL,
    "phraseId" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    PRIMARY KEY ("chapterId", "phraseId"),
    CONSTRAINT "chapter_phrases_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "chapter_phrases_phraseId_fkey" FOREIGN KEY ("phraseId") REFERENCES "phrases" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_word_progress" (
    "userId" TEXT NOT NULL,
    "wordSenseId" TEXT NOT NULL,
    "selfAssessment" TEXT,
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "incorrectCount" INTEGER NOT NULL DEFAULT 0,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "sessionCount" INTEGER NOT NULL DEFAULT 0,
    "lastPracticedAt" DATETIME,
    "lastCorrectAt" DATETIME,
    "successStreak" INTEGER NOT NULL DEFAULT 0,
    "successfulExerciseTypes" JSONB NOT NULL DEFAULT [],
    "confidence" INTEGER,
    "nextReviewAt" DATETIME,
    "mastery" REAL NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,

    PRIMARY KEY ("userId", "wordSenseId"),
    CONSTRAINT "user_word_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_word_progress_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_chapter_progress" (
    "userId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "startedAt" DATETIME,
    "completedAt" DATETIME,
    "newWordsSeen" INTEGER NOT NULL DEFAULT 0,
    "practiceCorrect" INTEGER NOT NULL DEFAULT 0,
    "practiceIncorrect" INTEGER NOT NULL DEFAULT 0,
    "mastery" REAL NOT NULL DEFAULT 0,
    "updatedAt" DATETIME NOT NULL,

    PRIMARY KEY ("userId", "chapterId"),
    CONSTRAINT "user_chapter_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_chapter_progress_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_session_progress" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "sessionNo" INTEGER NOT NULL,
    "mode" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "checkpoint" JSONB,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "user_session_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_session_progress_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "game_sessions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "learningSessionId" TEXT,
    "gameType" TEXT NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" DATETIME,
    CONSTRAINT "game_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "game_sessions_learningSessionId_fkey" FOREIGN KEY ("learningSessionId") REFERENCES "user_session_progress" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "game_answers" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "gameSessionId" TEXT NOT NULL,
    "wordSenseId" TEXT NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "responseTimeMs" INTEGER NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "details" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "game_answers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "game_answers_gameSessionId_fkey" FOREIGN KEY ("gameSessionId") REFERENCES "game_sessions" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "game_answers_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "user_learning_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "wordSenseId" TEXT,
    "chapterId" TEXT,
    "eventType" TEXT NOT NULL,
    "details" JSONB,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "user_learning_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_learning_events_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "user_learning_events_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "auth_sessions_tokenHash_key" ON "auth_sessions"("tokenHash");

-- CreateIndex
CREATE INDEX "auth_sessions_userId_expiresAt_idx" ON "auth_sessions"("userId", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "user_invitations_tokenHash_key" ON "user_invitations"("tokenHash");

-- CreateIndex
CREATE INDEX "user_invitations_email_expiresAt_idx" ON "user_invitations"("email", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "levels_code_key" ON "levels"("code");

-- CreateIndex
CREATE UNIQUE INDEX "levels_sortOrder_key" ON "levels"("sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "chapters_stableKey_key" ON "chapters"("stableKey");

-- CreateIndex
CREATE INDEX "chapters_levelId_sortOrder_idx" ON "chapters"("levelId", "sortOrder");

-- CreateIndex
CREATE INDEX "chapters_status_isEnabled_sortOrder_idx" ON "chapters"("status", "isEnabled", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "chapters_levelId_number_key" ON "chapters"("levelId", "number");

-- CreateIndex
CREATE INDEX "words_language_lemma_idx" ON "words"("language", "lemma");

-- CreateIndex
CREATE UNIQUE INDEX "words_language_normalizedLemma_key" ON "words"("language", "normalizedLemma");

-- CreateIndex
CREATE UNIQUE INDEX "word_senses_senseKey_key" ON "word_senses"("senseKey");

-- CreateIndex
CREATE INDEX "word_senses_wordId_partOfSpeech_idx" ON "word_senses"("wordId", "partOfSpeech");

-- CreateIndex
CREATE INDEX "word_senses_difficulty_idx" ON "word_senses"("difficulty");

-- CreateIndex
CREATE INDEX "chapter_words_wordSenseId_isNew_idx" ON "chapter_words"("wordSenseId", "isNew");

-- CreateIndex
CREATE UNIQUE INDEX "chapter_words_chapterId_sortOrder_key" ON "chapter_words"("chapterId", "sortOrder");

-- CreateIndex
CREATE INDEX "sentences_chapterId_difficulty_idx" ON "sentences"("chapterId", "difficulty");

-- CreateIndex
CREATE INDEX "sentence_words_wordSenseId_idx" ON "sentence_words"("wordSenseId");

-- CreateIndex
CREATE UNIQUE INDEX "phrases_language_normalizedText_key" ON "phrases"("language", "normalizedText");

-- CreateIndex
CREATE UNIQUE INDEX "chapter_phrases_chapterId_sortOrder_key" ON "chapter_phrases"("chapterId", "sortOrder");

-- CreateIndex
CREATE INDEX "user_word_progress_userId_nextReviewAt_idx" ON "user_word_progress"("userId", "nextReviewAt");

-- CreateIndex
CREATE INDEX "user_word_progress_userId_mastery_idx" ON "user_word_progress"("userId", "mastery");

-- CreateIndex
CREATE INDEX "user_chapter_progress_userId_updatedAt_idx" ON "user_chapter_progress"("userId", "updatedAt");

-- CreateIndex
CREATE INDEX "user_session_progress_userId_status_updatedAt_idx" ON "user_session_progress"("userId", "status", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "user_session_progress_userId_chapterId_sessionNo_key" ON "user_session_progress"("userId", "chapterId", "sessionNo");

-- CreateIndex
CREATE INDEX "game_sessions_userId_startedAt_idx" ON "game_sessions"("userId", "startedAt");

-- CreateIndex
CREATE INDEX "game_answers_userId_createdAt_idx" ON "game_answers"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "game_answers_wordSenseId_createdAt_idx" ON "game_answers"("wordSenseId", "createdAt");

-- CreateIndex
CREATE INDEX "user_learning_events_userId_createdAt_idx" ON "user_learning_events"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "user_learning_events_wordSenseId_createdAt_idx" ON "user_learning_events"("wordSenseId", "createdAt");
