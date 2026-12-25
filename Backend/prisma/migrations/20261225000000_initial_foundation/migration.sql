-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "WordSelfAssessment" AS ENUM ('KNOWN', 'MEDIUM', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "ChapterStatus" AS ENUM ('DRAFT', 'PUBLISHED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "LearningSessionStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "GameType" AS ENUM ('MEMORY', 'TARGET_SHOOTING', 'BASKETBALL', 'SENTENCE_COMPLETION');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "passwordHash" VARCHAR(255) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "dailyGoalMinutes" INTEGER NOT NULL DEFAULT 10,
    "preferredStudyMode" VARCHAR(20) NOT NULL DEFAULT 'MIXED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auth_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_invitations" (
    "id" UUID NOT NULL,
    "email" VARCHAR(320) NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "tokenHash" VARCHAR(64) NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "acceptedAt" TIMESTAMP(3),
    "createdById" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_invitations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "levels" (
    "id" UUID NOT NULL,
    "code" VARCHAR(80) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "levels_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chapters" (
    "id" UUID NOT NULL,
    "stableKey" VARCHAR(180) NOT NULL,
    "levelId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" VARCHAR(1000) NOT NULL,
    "difficulty" INTEGER,
    "sortOrder" INTEGER NOT NULL,
    "status" "ChapterStatus" NOT NULL DEFAULT 'DRAFT',
    "isEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sourceHash" VARCHAR(64),
    "contentVersion" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "chapters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "words" (
    "id" UUID NOT NULL,
    "language" VARCHAR(10) NOT NULL DEFAULT 'en',
    "lemma" VARCHAR(100) NOT NULL,
    "normalizedLemma" VARCHAR(120) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "words_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "word_senses" (
    "id" UUID NOT NULL,
    "wordId" UUID NOT NULL,
    "senseKey" VARCHAR(180) NOT NULL,
    "translation" VARCHAR(240) NOT NULL,
    "partOfSpeech" VARCHAR(40) NOT NULL,
    "exampleSentence" VARCHAR(300) NOT NULL,
    "exampleTranslation" VARCHAR(400) NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "synonyms" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "pronunciation" VARCHAR(100),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "word_senses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chapter_words" (
    "chapterId" UUID NOT NULL,
    "wordSenseId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "isNew" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "chapter_words_pkey" PRIMARY KEY ("chapterId","wordSenseId")
);

-- CreateTable
CREATE TABLE "sentences" (
    "id" UUID NOT NULL,
    "chapterId" UUID NOT NULL,
    "text" VARCHAR(500) NOT NULL,
    "translation" VARCHAR(600) NOT NULL,
    "difficulty" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sentences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sentence_words" (
    "sentenceId" UUID NOT NULL,
    "wordSenseId" UUID NOT NULL,
    "isMissing" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "sentence_words_pkey" PRIMARY KEY ("sentenceId","wordSenseId")
);

-- CreateTable
CREATE TABLE "phrases" (
    "id" UUID NOT NULL,
    "language" VARCHAR(10) NOT NULL DEFAULT 'en-he',
    "text" VARCHAR(160) NOT NULL,
    "normalizedText" VARCHAR(180) NOT NULL,
    "translation" VARCHAR(240) NOT NULL,
    "example" VARCHAR(400) NOT NULL,
    "exampleTranslation" VARCHAR(500) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "phrases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "chapter_phrases" (
    "chapterId" UUID NOT NULL,
    "phraseId" UUID NOT NULL,
    "sortOrder" INTEGER NOT NULL,

    CONSTRAINT "chapter_phrases_pkey" PRIMARY KEY ("chapterId","phraseId")
);

-- CreateTable
CREATE TABLE "user_word_progress" (
    "userId" UUID NOT NULL,
    "wordSenseId" UUID NOT NULL,
    "selfAssessment" "WordSelfAssessment",
    "correctCount" INTEGER NOT NULL DEFAULT 0,
    "incorrectCount" INTEGER NOT NULL DEFAULT 0,
    "attemptCount" INTEGER NOT NULL DEFAULT 0,
    "sessionCount" INTEGER NOT NULL DEFAULT 0,
    "lastPracticedAt" TIMESTAMP(3),
    "lastCorrectAt" TIMESTAMP(3),
    "successStreak" INTEGER NOT NULL DEFAULT 0,
    "successfulExerciseTypes" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "confidence" INTEGER,
    "nextReviewAt" TIMESTAMP(3),
    "mastery" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_word_progress_pkey" PRIMARY KEY ("userId","wordSenseId")
);

-- CreateTable
CREATE TABLE "user_chapter_progress" (
    "userId" UUID NOT NULL,
    "chapterId" UUID NOT NULL,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "newWordsSeen" INTEGER NOT NULL DEFAULT 0,
    "practiceCorrect" INTEGER NOT NULL DEFAULT 0,
    "practiceIncorrect" INTEGER NOT NULL DEFAULT 0,
    "mastery" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_chapter_progress_pkey" PRIMARY KEY ("userId","chapterId")
);

-- CreateTable
CREATE TABLE "user_session_progress" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "chapterId" UUID NOT NULL,
    "sessionNo" INTEGER NOT NULL,
    "mode" VARCHAR(30) NOT NULL,
    "status" "LearningSessionStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "checkpoint" JSONB,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "user_session_progress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "learningSessionId" UUID,
    "gameType" "GameType" NOT NULL,
    "score" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "game_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "game_answers" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "gameSessionId" UUID NOT NULL,
    "wordSenseId" UUID NOT NULL,
    "isCorrect" BOOLEAN NOT NULL,
    "responseTimeMs" INTEGER NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "game_answers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_learning_events" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "wordSenseId" UUID,
    "chapterId" UUID,
    "eventType" VARCHAR(80) NOT NULL,
    "details" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_learning_events_pkey" PRIMARY KEY ("id")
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

-- AddForeignKey
ALTER TABLE "auth_sessions" ADD CONSTRAINT "auth_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_invitations" ADD CONSTRAINT "user_invitations_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chapters" ADD CONSTRAINT "chapters_levelId_fkey" FOREIGN KEY ("levelId") REFERENCES "levels"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "word_senses" ADD CONSTRAINT "word_senses_wordId_fkey" FOREIGN KEY ("wordId") REFERENCES "words"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chapter_words" ADD CONSTRAINT "chapter_words_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chapter_words" ADD CONSTRAINT "chapter_words_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentences" ADD CONSTRAINT "sentences_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_words" ADD CONSTRAINT "sentence_words_sentenceId_fkey" FOREIGN KEY ("sentenceId") REFERENCES "sentences"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sentence_words" ADD CONSTRAINT "sentence_words_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chapter_phrases" ADD CONSTRAINT "chapter_phrases_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "chapter_phrases" ADD CONSTRAINT "chapter_phrases_phraseId_fkey" FOREIGN KEY ("phraseId") REFERENCES "phrases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_word_progress" ADD CONSTRAINT "user_word_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_word_progress" ADD CONSTRAINT "user_word_progress_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_chapter_progress" ADD CONSTRAINT "user_chapter_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_chapter_progress" ADD CONSTRAINT "user_chapter_progress_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_session_progress" ADD CONSTRAINT "user_session_progress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_session_progress" ADD CONSTRAINT "user_session_progress_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_sessions" ADD CONSTRAINT "game_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_sessions" ADD CONSTRAINT "game_sessions_learningSessionId_fkey" FOREIGN KEY ("learningSessionId") REFERENCES "user_session_progress"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_answers" ADD CONSTRAINT "game_answers_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_answers" ADD CONSTRAINT "game_answers_gameSessionId_fkey" FOREIGN KEY ("gameSessionId") REFERENCES "game_sessions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "game_answers" ADD CONSTRAINT "game_answers_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_learning_events" ADD CONSTRAINT "user_learning_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_learning_events" ADD CONSTRAINT "user_learning_events_wordSenseId_fkey" FOREIGN KEY ("wordSenseId") REFERENCES "word_senses"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_learning_events" ADD CONSTRAINT "user_learning_events_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "chapters"("id") ON DELETE SET NULL ON UPDATE CASCADE;
