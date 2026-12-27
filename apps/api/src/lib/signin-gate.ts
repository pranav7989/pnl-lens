/**
 * @file  apps/api/src/lib/signin-gate.ts
 * @area  Auth
 * @what  Launch gate (SIGNIN_MODE=invite): only SIGNIN_ALLOWLIST emails and existing owner/admin accounts may sign in; everyone else sees "Login coming soon".
 */
import type { Pool } from 'pg';
import type { SigninConfig } from '../config.js';

export const SIGNIN_CLOSED_MESSAGE = 'Sign-in opens soon. Tap “I’m interested” and we’ll let you know.';

/** True when this (normalised) email may sign in. Checked before any user row is created. */
export async function signinAllowed(pool: Pool, cfg: SigninConfig | undefined, email: string): Promise<boolean> {
  if (!cfg || cfg.mode === 'open') return true;
  if (cfg.allow.includes(email.toLowerCase())) return true;
  const { rows } = await pool.query(`select 1 from public.users where email = $1 and role in ('owner', 'admin') and status = 'active'`, [email]);
  return rows.length > 0;
}
