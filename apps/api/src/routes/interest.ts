/**
 * @file  apps/api/src/routes/interest.ts
 * @area  Launch
 * @what  POST /interest ("I'm interested" while login/payments are coming soon; optional email with consent) and the owner-only email list GET /admin/interest/emails.csv (audited).
 */
import { z } from 'zod';
import { normaliseEmail } from '@pnl-lens/shared/auth/otp';
import type { App, Deps } from '../app.js';
import { fail, ok, ipHash, ipOf, sessionUser } from '../lib/http.js';

const PLAN_IDS = ['single', 'snapshot', 'progress', 'discipline'] as const;
const BODY = z.object({
  kind: z.enum(['login', 'payments']),
  plan: z.enum(PLAN_IDS).optional(),
  region: z.enum(['IN', 'GLOBAL']).optional(),
  email: z.string().max(254).optional(),
  consent: z.boolean().optional(),
});

/** One CSV cell: quoted, and a leading = + - @ is neutralised so a spreadsheet never runs it as a formula. */
const cell = (v: unknown) => {
  const s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v);
  return `"${(/^[=+\-@]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export async function interestRoutes(app: App, deps: Deps) {
  /** POST { kind, plan?, region?, email?, consent? } from a visitor. An email needs consent: true. */
  app.post('/interest', {
    attachValidation: true, config: { rateLimit: { max: 20, timeWindow: '1 minute' } },
    schema: { tags: ['launch'], summary: 'Record interest in login or payments (coming soon)', body: BODY },
  }, async (req, reply) => {
    const p = BODY.safeParse(req.body);
    if (!p.success) return fail(reply, 400, 'invalid_input', 'Something was missing. Reload the page and try again.');
    const b = p.data;
    let email: string | null = null;
    if (b.email && b.email.trim()) {
      email = normaliseEmail(b.email);
      if (!email) return fail(reply, 400, 'invalid_email', 'Enter a valid email address.');
      if (b.consent !== true) return fail(reply, 400, 'consent_required', 'Tick the box so we may email you.');
    }
    await deps.pool.query('select public.record_interest($1, $2, $3, $4, $5)',
      [b.kind, b.kind === 'payments' ? b.plan ?? null : null, b.region ?? null, email, ipHash(deps.config.ipHashSecret, ipOf(req))]);
    return ok(reply, { ok: true });
  });

  /** GET — the emails people left (owner only; every download is in the audit log). */
  app.get('/admin/interest/emails.csv', { schema: { tags: ['admin'], security: [{ session: [] }], summary: 'Interest emails as CSV (owner only, audited)' } }, async (req, reply) => {
    const u = await sessionUser(req);
    if (!u) return reply.code(401).send({ error: 'unauthorized' });
    const { rows: who } = await deps.pool.query(`select role from public.users where id = $1 and status = 'active'`, [u.id]);
    if (who[0]?.role !== 'owner') return reply.code(403).send({ error: 'forbidden' });
    const { rows } = await deps.pool.query(
      `select email, kind, plan_id, region, consent_at from public.interest where email is not null order by consent_at`);
    await deps.pool.query(`insert into public.audit_log (user_id, action, meta) values ($1, 'interest_export', $2)`, [u.id, JSON.stringify({ rows: rows.length })]);
    const csv = ['email,interested_in,plan,region,consent_at', ...rows.map((r) => [r.email, r.kind, r.plan_id, r.region, r.consent_at].map(cell).join(','))].join('\r\n');
    return reply.header('content-type', 'text/csv; charset=utf-8').header('content-disposition', 'attachment; filename="pnl-lens-interest.csv"')
      .header('cache-control', 'no-store').send(csv + '\r\n');
  });
}
