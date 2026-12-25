import { UserRole } from '@prisma/client';
import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import { createOpaqueToken, hashToken } from '../auth/session';
import { requireAuth, requireRole } from '../auth/middleware';
import { environment } from '../config/environment';
import { ChapterImportError, previewChapterWorkbook, publishChapterWorkbook } from '../content/chapterImportService';
import { prisma } from '../database/prisma';
import { asyncHandler } from '../middleware/asyncHandler';

export const adminRouter = Router();
const chapterWorkbookUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

adminRouter.use(requireAuth, requireRole('ADMIN'));

adminRouter.get('/levels', asyncHandler(async (_request, response) => {
  const levels = await prisma.level.findMany({ orderBy: { sortOrder: 'asc' } });
  response.json({ levels });
}));

adminRouter.post('/levels', asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    response.status(400).json({ error: 'Invalid level data.' });
    return;
  }
  const values = body as Record<string, unknown>;
  const name = typeof values.name === 'string' ? values.name.trim() : '';
  const rawCode = typeof values.code === 'string' ? values.code.trim().toLowerCase() : '';
  const code = rawCode || name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const sortOrder = values.sortOrder;
  if (name.length < 2 || name.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(code) || typeof sortOrder !== 'number' || !Number.isInteger(sortOrder) || sortOrder < 1) {
    response.status(400).json({ error: 'Provide a level name, a unique English code, and a positive order number.' });
    return;
  }
  const duplicate = await prisma.level.findFirst({ where: { OR: [{ code }, { sortOrder }] }, select: { id: true } });
  if (duplicate) {
    response.status(409).json({ error: 'A level already uses this code or order number.' });
    return;
  }
  const level = await prisma.level.create({ data: { name, code, sortOrder, isActive: true } });
  response.status(201).json({ level });
}));

adminRouter.patch('/levels/:id', asyncHandler(async (request, response) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request.params.id)) {
    response.status(400).json({ error: 'Invalid level id.' });
    return;
  }
  const body = request.body as Record<string, unknown>;
  if (typeof body?.isActive !== 'boolean') {
    response.status(400).json({ error: 'isActive must be a boolean.' });
    return;
  }
  const level = await prisma.level.update({ where: { id: request.params.id }, data: { isActive: body.isActive } });
  response.json({ level });
}));

adminRouter.get('/chapters', asyncHandler(async (_request, response) => {
  const chapters = await prisma.chapter.findMany({
    include: {
      level: { select: { id: true, code: true, name: true } },
      _count: { select: { words: true, sentences: true, phrases: true } },
    },
    orderBy: [{ level: { sortOrder: 'asc' } }, { sortOrder: 'asc' }],
  });
  response.json({ chapters });
}));

adminRouter.get('/chapters/import/template', (_request, response, next) => {
  const templatePath = path.resolve(__dirname, '../../../data/content-authoring/English_Chapter_Template.xlsx');
  response.download(templatePath, 'English_Chapter_Template.xlsx', (error) => {
    if (error) next(error);
  });
});

adminRouter.patch('/chapters/:id', asyncHandler(async (request, response) => {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(request.params.id)) {
    response.status(400).json({ error: 'Invalid chapter id.' });
    return;
  }
  const body = request.body as Record<string, unknown>;
  if (typeof body?.isEnabled !== 'boolean') {
    response.status(400).json({ error: 'isEnabled must be a boolean.' });
    return;
  }
  const chapter = await prisma.chapter.update({ where: { id: request.params.id }, data: { isEnabled: body.isEnabled } });
  response.json({ chapter });
}));

adminRouter.post('/chapters/import/preview', chapterWorkbookUpload.single('file'), asyncHandler(async (request, response) => {
  if (!request.file) {
    response.status(400).json({ error: 'Choose an .xlsx chapter file.' });
    return;
  }
  const preview = await previewChapterWorkbook(request.file.buffer);
  response.json({
    ...preview,
    replaceConfirmationRequired: Boolean(preview.existingChapter && !preview.unchanged),
    warningConfirmationRequired: preview.warnings.length > 0,
  });
}));

adminRouter.post('/chapters/import/publish', chapterWorkbookUpload.single('file'), asyncHandler(async (request, response) => {
  if (!request.file) {
    response.status(400).json({ error: 'Choose the same .xlsx file that was previewed.' });
    return;
  }
  const expectedFingerprint = request.body.workbookFingerprint;
  if (typeof expectedFingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(expectedFingerprint)) {
    response.status(400).json({ error: 'A valid preview fingerprint is required.' });
    return;
  }

  const replaceExisting = request.body.replaceExisting === 'true';
  const confirmWarnings = request.body.confirmWarnings === 'true';
  const result = await publishChapterWorkbook(request.file.buffer, expectedFingerprint, replaceExisting, confirmWarnings);
  response.status(result.unchanged ? 200 : 201).json(result);
}));

adminRouter.post('/invitations', asyncHandler(async (request, response) => {
  const body: unknown = request.body;
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    response.status(400).json({ error: 'Invalid request.' });
    return;
  }

  const values = body as Record<string, unknown>;
  const email = typeof values.email === 'string' ? values.email.trim().toLowerCase() : '';
  const role = values.role === UserRole.ADMIN ? UserRole.ADMIN : UserRole.USER;
  if (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    response.status(400).json({ error: 'A valid email is required.' });
    return;
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    response.status(409).json({ error: 'An account already exists for this email.' });
    return;
  }

  const rawToken = createOpaqueToken();
  const invitation = await prisma.userInvitation.create({
    data: {
      email,
      role,
      tokenHash: hashToken(rawToken),
      expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      createdById: request.user!.id,
    },
  });

  const invitationUrl = new URL('/accept-invitation', environment.frontendOrigin);
  invitationUrl.searchParams.set('token', rawToken);
  response.status(201).json({
    id: invitation.id,
    email: invitation.email,
    role: invitation.role,
    expiresAt: invitation.expiresAt,
    invitationUrl: invitationUrl.toString(),
  });
}));
