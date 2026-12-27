/**
 * @file  apps/web/app/(auth)/login/page.tsx
 * @area  Auth
 * @what  Sign-in page: one card (Continue with Google · OR · Continue with email → password, or a code for a new email → set a password). One account per email. While sign-in is invite-only (launch): "Login coming soon" + I'm interested, with an invite link to the form.
 */
import { redirect } from 'next/navigation';
import { getMe, apiServer } from '@/lib/api-client';
import { safeNext } from '@pnl-lens/shared/auth/next';
import LoginForm from '@/components/auth/LoginForm';
import InterestButton from '@/components/launch/InterestButton';

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  google: "Google sign-in didn't complete. Try again, or continue with email.",
  google_disabled: 'Google sign-in is not available right now. Continue with email.',
  closed: 'Sign-in opens soon. This account isn’t on the invite list yet.',
};

export default async function Login(props: { searchParams: Promise<{ error?: string; next?: string; step?: string; email?: string; invite?: string }> }) {
  const sp = await props.searchParams;
  const next = safeNext(sp.next);
  const me = await getMe();
  // signed in: only the required "set a password" step, or a reset started from the dashboard ("Change password")
  let step: 'email' | 'set' | 'forgot' = sp.step === 'forgot' ? 'forgot' : 'email';
  if (me) {
    if (me.needsPassword || (sp.step === 'set' && !me.hasPassword)) step = 'set';   // required, or a Google user adding one
    else if (sp.step !== 'forgot') redirect(next);
  }
  const providers = await apiServer<{ google: boolean; signin?: string }>('/auth/providers');
  // launch: invite-only sign-in — visitors see "Login coming soon"; invited people (owner, testers) open the form with ?invite=1
  if (!me && providers.data?.signin === 'invite' && sp.invite !== '1' && !sp.error && step === 'email') {
    return (
      <div className="panel center-card login-card soon-card">
        <h3>Login coming soon</h3>
        <p className="muted center-sub">We’re opening PnL Lens to traders very soon. Tap below and we’ll count you in; leave your email if you’d like a note when it opens.</p>
        <InterestButton kind="login" primary />
        <p className="tiny muted soon-invite">Have an invite? <a className="link" href={`/login?invite=1${next !== '/dashboard' ? `&next=${encodeURIComponent(next)}` : ''}`}>Sign in</a></p>
      </div>
    );
  }
  const email = typeof sp.email === 'string' && sp.email.length <= 254 ? sp.email : '';
  return (
    <div className="panel center-card login-card">
      <LoginForm google={!!providers.data?.google} next={next} initialStep={step} initialEmail={email}
                 error={sp.error ? ERRORS[sp.error] || ERRORS.google : ''} />
    </div>
  );
}
