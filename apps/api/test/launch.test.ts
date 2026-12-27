/**
 * @file  apps/api/test/launch.test.ts
 * @area  Tests
 * @what  Launch gate: invite-only sign-in refuses unlisted emails on every route before an account exists; "I'm interested" counts, emails need consent, the owner-only CSV.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import pg from 'pg';
import { testDbAvailable, makeUser } from '@pnl-lens/db/testing';
import { testApp, as, ORIGIN, type TestApp } from './helpers.js';
import { signinConfig } from '../src/config.js';

const ok = await testDbAvailable();

describe('SIGNIN_MODE parsing', () => {
  it('defaults to open, lower-cases the allow-list, refuses other modes', () => {
    expect(signinConfig({})).toEqual({ mode: 'open', allow: [] });
    expect(signinConfig({ SIGNIN_MODE: 'invite', SIGNIN_ALLOWLIST: ' Owner@PnLLens.com, ,tester@x.in ' })).toEqual({ mode: 'invite', allow: ['owner@pnllens.com', 'tester@x.in'] });
    expect(() => signinConfig({ SIGNIN_MODE: 'closed' })).toThrow(/SIGNIN_MODE/);
  });
});

describe.skipIf(!ok)('launch gate and interest', () => {
  let x: TestApp;
  beforeAll(async () => { x = await testApp('t_api_launch', { signin: { mode: 'invite', allow: ['invited@t.local'] } }); });
  afterAll(async () => { await x?.close(); });
  const post = (url: string, body: object, headers: Record<string, string> = { origin: ORIGIN }) => x.app.inject({ method: 'POST', url, headers, payload: body });
  const users = async (email: string) => (await x.t.admin.query('select id from users where email = $1', [email])).rowCount;

  it('invite mode: an unlisted email is refused on every sign-in route, and no account or code is created', async () => {
    const email = 'stranger@t.local', closed = { error: 'signin_closed', message: expect.stringMatching(/Sign-in opens soon/) };
    for (const [url, body] of [['/api/v1/auth/start', { email }], ['/api/v1/auth/otp/request', { email }], ['/api/v1/auth/password/forgot', { email }],
      ['/api/v1/auth/password/login', { email, password: 'Whatever@123' }], ['/api/v1/auth/otp/verify', { email, code: '123456' }]] as const) {
      const r = await post(url, body);
      expect(r.statusCode, url).toBe(403);
      expect(r.json(), url).toEqual(closed);
    }
    expect(await users(email)).toBe(0);
    expect(x.mail).toHaveLength(0);
    expect((await x.app.inject({ method: 'GET', url: '/api/v1/auth/providers' })).json()).toMatchObject({ signin: 'invite' });
  });

  it('invite mode: a listed email (any case) and an existing owner can sign in', async () => {
    const r = await post('/api/v1/auth/start', { email: 'Invited@T.local' });
    expect(r.statusCode).toBe(200);
    expect(r.json()).toMatchObject({ method: 'code', sent: true });
    const code = x.mail.at(-1)!.subject.slice(0, 6);
    expect((await post('/api/v1/auth/otp/verify', { email: 'invited@t.local', code })).statusCode).toBe(200);

    await makeUser(x.t, { role: 'owner', email: 'boss@t.local' });
    expect((await post('/api/v1/auth/start', { email: 'boss@t.local' })).statusCode).toBe(200);
  });

  it('interest: taps are counted per kind (payments per plan); an email needs consent and is kept once per kind', async () => {
    expect((await post('/api/v1/interest', { kind: 'login', region: 'IN' })).statusCode).toBe(200);
    expect((await post('/api/v1/interest', { kind: 'payments', plan: 'progress', region: 'GLOBAL' })).statusCode).toBe(200);
    expect((await post('/api/v1/interest', { kind: 'login', email: 'fan@t.local' })).json()).toMatchObject({ error: 'consent_required' });
    expect((await post('/api/v1/interest', { kind: 'login', email: 'not-an-email', consent: true })).json()).toMatchObject({ error: 'invalid_email' });
    expect((await post('/api/v1/interest', { kind: 'lunch' })).statusCode).toBe(400);
    expect((await post('/api/v1/interest', { kind: 'payments', plan: 'platinum' })).statusCode).toBe(400);
    expect((await post('/api/v1/interest', { kind: 'login', email: 'Fan@t.local', consent: true })).statusCode).toBe(200);
    expect((await post('/api/v1/interest', { kind: 'login', email: 'fan@t.local', consent: true })).statusCode).toBe(200);
    expect((await post('/api/v1/interest', { kind: 'login' }, { origin: 'https://evil.example' })).statusCode).toBe(403);

    const { rows } = await x.t.admin.query(`select kind, plan_id, region, email, consent_at is not null as consent, ip_hash is not null as hashed from interest order by id`);
    expect(rows).toEqual([
      { kind: 'login', plan_id: null, region: 'IN', email: null, consent: false, hashed: true },
      { kind: 'payments', plan_id: 'progress', region: 'GLOBAL', email: null, consent: false, hashed: true },
      { kind: 'login', plan_id: null, region: null, email: 'fan@t.local', consent: true, hashed: true },
    ]);
    // the app role may read, never write directly
    const app = new pg.Client({ connectionString: x.t.appUrl }); await app.connect();
    try {
      await expect(app.query(`insert into interest (kind) values ('login')`)).rejects.toThrow(/permission denied/);
      expect((await app.query('select count(*)::int as n from interest')).rows[0].n).toBe(3);
    } finally { await app.end(); }
  });

  it('admin Product tab counts interest; only the owner downloads the emails (audited)', async () => {
    const owner = await makeUser(x.t, { role: 'owner' }), admin = await makeUser(x.t, { role: 'admin' });
    const m = await x.app.inject({ method: 'GET', url: '/api/v1/admin/metrics?tab=product', headers: await as(owner) });
    expect(m.json().interest).toEqual([
      { kind: 'login', plan: '', taps: 2, visitors: 1, emails: 1 },
      { kind: 'payments', plan: 'progress', taps: 1, visitors: 1, emails: 0 },
    ]);
    expect((await x.app.inject({ method: 'GET', url: '/api/v1/admin/interest/emails.csv', headers: await as(admin) })).statusCode).toBe(403);
    expect((await x.app.inject({ method: 'GET', url: '/api/v1/admin/interest/emails.csv' })).statusCode).toBe(401);
    const csv = await x.app.inject({ method: 'GET', url: '/api/v1/admin/interest/emails.csv', headers: await as(owner) });
    expect(csv.statusCode).toBe(200);
    expect(csv.headers['content-type']).toMatch(/text\/csv/);
    expect(csv.body.split('\r\n')[0]).toBe('email,interested_in,plan,region,consent_at');
    expect(csv.body).toContain('"fan@t.local","login","",""');
    expect((await x.t.admin.query(`select count(*)::int as n from audit_log where action = 'interest_export' and user_id = $1`, [owner])).rows[0].n).toBe(1);
  });

  it('deleting an account removes interest rows with its email', async () => {
    const u = await makeUser(x.t, { email: 'fan@t.local' });
    await x.t.admin.query(`update users set status = 'deleted' where id = $1`, [u]);
    expect((await x.t.admin.query(`select count(*)::int as n from interest where email = 'fan@t.local'`)).rows[0].n).toBe(0);
  });
});
