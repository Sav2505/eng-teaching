import 'dotenv/config';

const port = Number(process.env.PORT ?? 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port.');
}

const configuredFrontendOrigin = process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173';
let frontendOrigin: string;
try {
  frontendOrigin = new URL(configuredFrontendOrigin).origin;
} catch {
  throw new Error('FRONTEND_ORIGIN must be a valid URL.');
}

export const environment = {
  port,
  frontendOrigin,
  cookieSecure: process.env.NODE_ENV === 'production' || process.env.COOKIE_SECURE === 'true',
  nodeEnv: process.env.NODE_ENV ?? 'development',
};
