#!/usr/bin/env node
/**
 * Runs on every Vercel build (before `next build`):
 *  1. applies supabase/schema.sql (idempotent)
 *  2. if the database has no lessons yet and SEED_SQL_GZ_B64 is set, loads the initial data
 * Skips quietly when no database URL is configured, so local builds still work.
 */
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import postgres from 'postgres';

const url = process.env.POSTGRES_URL_NON_POOLING || process.env.POSTGRES_URL;
if (!url) {
  console.log('[migrate] no POSTGRES_URL — skipping');
  process.exit(0);
}

const sql = postgres(url.replace(/\?.*$/, ''), { ssl: 'require', max: 1, onnotice: () => {} });
try {
  await sql.unsafe(readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  await sql.unsafe(readFileSync(new URL('../supabase/import_schedule.sql', import.meta.url), 'utf8'));
  console.log('[migrate] schema applied');

  // One-time data sync (e.g. a backup from the old app), applied once per unique content.
  if (process.env.DATA_SYNC_SQL_GZ_B64) {
    const { createHash } = await import('node:crypto');
    const raw = gunzipSync(Buffer.from(process.env.DATA_SYNC_SQL_GZ_B64, 'base64')).toString('utf8');
    const hash = createHash('sha256').update(raw).digest('hex').slice(0, 32);
    const [{ done }] = await sql`select exists(select 1 from applied_syncs where hash = ${hash}) as done`;
    if (!done) {
      await sql.begin(async (tx) => {
        await tx.unsafe(raw);
        await tx`insert into applied_syncs (hash) values (${hash})`;
      });
      console.log(`[migrate] data sync ${hash} applied`);
    } else {
      console.log(`[migrate] data sync ${hash} already applied`);
    }
  }

  const [{ n }] = await sql`select count(*)::int as n from lessons`;
  if (n === 0 && process.env.SEED_SQL_GZ_B64) {
    const seed = gunzipSync(Buffer.from(process.env.SEED_SQL_GZ_B64, 'base64')).toString('utf8');
    await sql.unsafe(seed);
    const [{ l }] = await sql`select count(*)::int as l from lessons`;
    console.log(`[migrate] seeded initial data (${l} lessons)`);
  } else {
    console.log(`[migrate] ${n} lessons present — no seed needed`);
  }
} catch (e) {
  console.error('[migrate] failed:', e.message);
  process.exit(1);
} finally {
  await sql.end();
}
