import type { RequestHandler } from 'express';
import { environment } from '../config/environment';

export const requireTrustedOrigin: RequestHandler = (request, response, next) => {
  const origin = request.get('origin');
  if (origin && origin !== environment.frontendOrigin) {
    response.status(403).json({ error: 'Request origin is not allowed.' });
    return;
  }
  next();
};
