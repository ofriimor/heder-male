import 'server-only';
import { readFileSync } from 'fs';
import path from 'path';
import type { World } from './data';
import type { Staffer } from './auth';

/**
 * Local-only demo mode for visual QA: DEMO_DATA=1 on a machine that is not Vercel.
 * Reads private/demo.json (git-ignored, generated from the Excel file). Never active in production.
 */
export const isDemo = () => process.env.DEMO_DATA === '1' && !process.env.VERCEL;

let cached: World | null = null;
export function demoWorld(): World {
  if (!cached) cached = JSON.parse(readFileSync(path.join(process.cwd(), 'private/demo.json'), 'utf8')) as World;
  return cached;
}

export function demoStaffer(): Staffer {
  const w = demoWorld();
  const name = process.env.DEMO_AS ?? 'עדי אגזני';
  const s = w.staff.find((x) => x.name === name);
  return {
    id: 'demo-user',
    email: 'demo@example.com',
    name: s?.name ?? 'דמו',
    role: (process.env.DEMO_ROLE as Staffer['role']) ?? 'manager',
    staffId: s?.id ?? null,
    mustChangePassword: false,
  };
}
