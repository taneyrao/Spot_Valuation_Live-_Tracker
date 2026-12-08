import { useState, type FormEvent } from 'react';
import { ArrowLeft, Mail, ShieldCheck } from 'lucide-react';
import { CopyrightFooter } from '../components/CopyrightFooter';

const EMAIL_LINK_UNAVAILABLE_KEY = 'svt_email_link_unavailable';

interface AdminSignInPageProps {
  onGoogleSignIn: () => Promise<void>;
  onSendEmailLink: (email: string) => Promise<void>;
  needsEmailConfirmation: boolean;
  onCompleteEmailLink: (email: string) => Promise<void>;
  onCancelEmailLink: () => void;
  onBackToStandardLogin: () => void;
  notice: string | null;
}

export function AdminSignInPage({
  onGoogleSignIn,
  onSendEmailLink,
  needsEmailConfirmation,
  onCompleteEmailLink,
  onCancelEmailLink,
  onBackToStandardLogin,
  notice,
}: AdminSignInPageProps) {
  const [email, setEmail] = useState<string>('');
  const [linkSentTo, setLinkSentTo] = useState<string | null>(null);
  const [busyGoogle, setBusyGoogle] = useState<boolean>(false);
  const [busyEmail, setBusyEmail] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [infoNotice, setInfoNotice] = useState<string | null>(null);
  const [emailLinkUnavailable, setEmailLinkUnavailable] = useState<boolean>(
    () => {
      try {
        return window.sessionStorage.getItem(EMAIL_LINK_UNAVAILABLE_KEY) === '1';
      } catch {
        return false;
      }
    },
  );

  const handleGoogle = async () => {
    setError(null);
    setInfoNotice(null);
    setBusyGoogle(true);
    try {
      await onGoogleSignIn();
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (code === 'auth/popup-closed-by-user') {
        setError(null);
      } else if (code === 'auth/popup-blocked') {
        setError(
          'Pop-up was blocked by your browser. Please allow pop-ups for this site and try again.',
        );
      } else if (code === 'auth/unauthorized-domain') {
        setError(
          'This domain is not yet authorized for Google sign-in in Firebase Authentication.',
        );
      } else {
        setError(
          err instanceof Error ? err.message : 'Unable to sign in with Google.',
        );
      }
    } finally {
      setBusyGoogle(false);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    setError(null);
    setInfoNotice(null);
    setBusyEmail(true);
    try {
      if (needsEmailConfirmation) {
        await onCompleteEmailLink(trimmed);
      } else {
        await onSendEmailLink(trimmed);
        setLinkSentTo(trimmed);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code ?? '';
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation'
      ) {
        setEmailLinkUnavailable(true);
        try {
          window.sessionStorage.setItem(EMAIL_LINK_UNAVAILABLE_KEY, '1');
        } catch {
          // Ignore storage error
        }
        setError(null);
        setInfoNotice(
          'Email-link sign-in is not enabled on this project. Please use Continue with Google above.',
        );
      } else {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to send sign-in link. Check the email address and try again.',
        );
      }
    } finally {
      setBusyEmail(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-6 py-12">
      <div className="w-full max-w-md overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
        <div className="bg-[#1B365D] px-8 py-5 text-white">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-200">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Administrator Portal</span>
          </div>
          <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-white">
            Spot Valuation Centre — Admin Login
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-slate-200">
            St. Vincent Pallotti College of Engineering &amp; Technology, Nagpur
          </p>
        </div>

        <div className="p-8">
          <p className="text-sm leading-relaxed text-slate-600">
            Sign in with your designated administrator Google account to open the
            Admin Valuation Dashboard, manage operators, and run sheet actions.
          </p>

          {(notice || error) && (
            <div
              role="alert"
              className="mt-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {error ?? notice}
            </div>
          )}

          {infoNotice && !error && (
            <div
              role="status"
              className="mt-5 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700"
            >
              {infoNotice}
            </div>
          )}

          {needsEmailConfirmation ? (
            <form
              onSubmit={(e) => void handleEmailSubmit(e)}
              className="mt-6 space-y-4"
            >
              <p className="text-sm text-slate-700">
                Confirm the administrator email address where you received the
                sign-in link.
              </p>
              <div>
                <label
                  htmlFor="admin-confirm-signin-email"
                  className="block text-xs font-medium text-slate-700"
                >
                  Administrator email
                </label>
                <input
                  id="admin-confirm-signin-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="spotvaluationcentre@stvincentngp.edu.in"
                  className="mt-1.5 block min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={busyEmail}
                  className="min-h-[44px] flex-1 rounded-md bg-[#1B365D] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#152a4a] disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {busyEmail ? 'Completing sign-in…' : 'Complete sign-in'}
                </button>
                <button
                  type="button"
                  onClick={onCancelEmailLink}
                  className="min-h-[44px] rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  Back
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => void handleGoogle()}
                  disabled={busyGoogle || busyEmail}
                  className="flex min-h-[44px] w-full items-center justify-center gap-3 rounded-md bg-[#1B365D] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#152a4a] disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B365D] whitespace-nowrap"
                >
                  <svg
                    className="h-4 w-4 shrink-0"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                    />
                  </svg>
                  <span>
                    {busyGoogle
                      ? 'Signing in…'
                      : 'Continue with Google (Admin)'}
                  </span>
                </button>
              </div>

              {!emailLinkUnavailable && (
                <>
                  <div className="my-6 flex items-center gap-3">
                    <div className="h-px flex-1 bg-slate-200" />
                    <span className="text-xs font-medium text-slate-400">or</span>
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>

                  {linkSentTo ? (
                    <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                      <p className="font-medium">Sign-in link sent</p>
                      <p className="mt-1 text-emerald-800">
                        Check <span className="font-mono">{linkSentTo}</span>{' '}
                        and open the link to sign in.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setLinkSentTo(null);
                          setError(null);
                        }}
                        className="mt-3 text-xs font-medium text-emerald-900 underline underline-offset-4 hover:text-emerald-700"
                      >
                        Use a different email address
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => void handleEmailSubmit(e)}
                      className="space-y-3"
                    >
                      <div>
                        <label
                          htmlFor="admin-signin-email"
                          className="block text-xs font-medium text-slate-700"
                        >
                          Administrator email
                        </label>
                        <input
                          id="admin-signin-email"
                          type="email"
                          required
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="spotvaluationcentre@stvincentngp.edu.in"
                          className="mt-1.5 block min-h-[44px] w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1B365D] focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={busyGoogle || busyEmail}
                        className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-50 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1B365D] whitespace-nowrap"
                      >
                        <Mail
                          className="h-4 w-4 text-slate-500"
                          aria-hidden="true"
                        />
                        <span>
                          {busyEmail
                            ? 'Sending link…'
                            : 'Email me a sign-in link'}
                        </span>
                      </button>
                    </form>
                  )}
                </>
              )}
            </>
          )}

          <div className="mt-6 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onBackToStandardLogin}
              className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Back to standard sign-in</span>
            </button>
          </div>
        </div>
      </div>
      <CopyrightFooter className="mt-6 w-full max-w-md border-t-0 py-2" />
    </div>
  );
}
