import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaLibSQL } from '@prisma/adapter-libsql';

process.env.LOCAL_DATABASE_URL ??= 'file:./dev.db';
const url = process.env.TURSO_URL;
const authToken = process.env.TURSO_TOKEN;

if (!url || !authToken) {
	throw new Error('TURSO_URL and TURSO_TOKEN must be configured in Backend/.env.');
}

const adapter = new PrismaLibSQL({ url, authToken });
export const prisma = new PrismaClient({ adapter });
