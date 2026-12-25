import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type ErrorRequestHandler, type RequestHandler } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { environment } from './config/environment';
import { adminRouter } from './routes/admin';
import { authRouter } from './routes/auth';
import { chaptersRouter } from './routes/chapters';
import { learningRouter } from './routes/learning';
import { progressRouter } from './routes/progress';
import { vocabularyRouter } from './routes/vocabulary';
import { gamesRouter } from './routes/games';
import { profileRouter } from './routes/profile';
import { requireTrustedOrigin } from './middleware/requireTrustedOrigin';
import { ChapterImportError } from './content/chapterImportService';
import { LearningRequestError } from './learning/answerService';

export const app = express();

app.use(helmet() as unknown as RequestHandler);
app.use(cors({ origin: environment.frontendOrigin, credentials: true }));
app.use(requireTrustedOrigin);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' });
});
app.use('/api/auth', authRouter);
app.use('/api/admin', adminRouter);
app.use('/api/chapters', chaptersRouter);
app.use('/api/learning', learningRouter);
app.use('/api/vocabulary', vocabularyRouter);
app.use('/api/progress', progressRouter);
app.use('/api/games', gamesRouter);
app.use('/api/profile', profileRouter);

app.use((_request, response) => {
  response.status(404).json({ error: 'Not found.' });
});

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ChapterImportError) {
    response.status(error.statusCode).json({ error: error.message });
    return;
  }
  if (error instanceof LearningRequestError) {
    response.status(error.statusCode).json({ error: error.message });
    return;
  }
  if (error instanceof multer.MulterError) {
    const statusCode = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    response.status(statusCode).json({ error: error.message });
    return;
  }
  console.error('Unhandled request error:', error);
  response.status(500).json({ error: 'An unexpected error occurred.' });
};
app.use(errorHandler);
