import 'dotenv/config';
import { createClient } from '@libsql/client';
import fs from 'node:fs/promises';
import path from 'node:path';

const databaseUrl = process.env.TURSO_URL;
const authToken = process.env.TURSO_TOKEN;

async function applyMigrations() {
  if (!databaseUrl || !authToken) {
    throw new Error('TURSO_URL and TURSO_TOKEN must be configured in Backend/.env.');
  }

  const client = createClient({ url: databaseUrl, authToken });
  try {
    await client.execute(`
      CREATE TABLE IF NOT EXISTS "_app_migrations" (
        "name" TEXT PRIMARY KEY NOT NULL,
        "applied_at" TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      )
    `);

    const migrationsDirectory = path.resolve(__dirname, '../prisma/migrations');
    const entries = (await fs.readdir(migrationsDirectory, { withFileTypes: true }))
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();

    for (const migrationName of entries) {
      const migrationPath = path.join(migrationsDirectory, migrationName, 'migration.sql');
      let sql: string;
      try {
        sql = await fs.readFile(migrationPath, 'utf8');
      } catch {
        continue;
      }

      const applied = await client.execute({
        sql: 'SELECT "name" FROM "_app_migrations" WHERE "name" = ?',
        args: [migrationName],
      });
      if (applied.rows.length > 0) {
        console.log(`Already applied: ${migrationName}`);
        continue;
      }

      await client.executeMultiple(sql);
      await client.execute({
        sql: 'INSERT INTO "_app_migrations" ("name") VALUES (?)',
        args: [migrationName],
      });
      console.log(`Applied: ${migrationName}`);
    }
  } finally {
    client.close();
  }
}

applyMigrations().catch(() => {
  console.error('Turso migration failed. Check TURSO_URL/TURSO_TOKEN and the migration SQL. No credentials were printed.');
  process.exitCode = 1;
});
