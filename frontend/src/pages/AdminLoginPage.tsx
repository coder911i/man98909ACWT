import React, { useRef, useState } from 'react';
import { useStore } from '../context/StoreContext';

export const AdminLoginPage: React.FC = () => {
  const { navigate, loginAdmin } = useStore();
  const [step, setStep] = useState<'creds' | '2fa'>('creds');
  const [role, setRole] = useState<'Owner' | 'Support Staff'>('Owner');
  const [email, setEmail] = useState('maniesh@astrologicalsolutions.in');
  const [password, setPassword] = useState('••••••••••••');
  const [digits, setDigits] = useState<string[]>(['4', '8', '2', '9', '1', '7']);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  const isLocked = failedAttempts >= 5;

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) {
      setError('Rate-limit protection triggered after 5 failed attempts. Refresh to reset demo lock.');
      return;
    }
    if (!email.trim() || !password.trim()) {
      setFailedAttempts((f) => f + 1);
      setError('Enter your studio email and password.');
      return;
    }
    setError(null);
    setStep('2fa');
  };

  const handleDigitChange = (idx: number, val: string) => {
    const clean = val.replace(/\D/g, '').slice(-1);
    const next = [...digits];
    next[idx] = clean;
    setDigits(next);
    if (clean && idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleVerify = (e: React.FormEvent) => {
    e.preventDefault();
    if (digits.some((d) => d.length !== 1)) {
      setFailedAttempts((f) => f + 1);
      setError('Please enter all 6 authenticator digits.');
      return;
    }
    setError(null);
    loginAdmin(role);
    navigate('admin-dashboard');
  };

  return (
    <div className="min-h-screen bg-light-surface-container-low text-light-on-surface flex items-center justify-center p-6">
      <div className="w-full max-w-4xl rounded-xl border border-light-outline-variant bg-light-surface overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        <div className="lg:col-span-5 bg-dark-surface text-dark-on-surface p-8 flex flex-col justify-between gap-8">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 self-start text-left"
          >
            <span className="w-9 h-9 rounded-full bg-dark-primary-container flex items-center justify-center text-solar-gold">
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                wb_sunny
              </span>
            </span>
            <span className="font-headline text-title-lg text-dark-on-surface">Astro Logical™</span>
          </button>

          <div className="flex flex-col gap-3">
            <span className="font-label text-label-sm text-solar-gold uppercase">Enterprise Operations</span>
            <h1 className="font-display text-display-md-mobile text-dark-on-surface">Studio Control Centre</h1>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Run products, variants, orders, Shiprocket dispatch, Vaidik Vidhya consultations, coupons, SEO, and
              reports independently without developer assistance.
            </p>
          </div>

          <div className="rounded-lg bg-dark-surface-container-low border border-dark-outline-variant p-4 flex items-center gap-3">
            <span className="material-symbols-outlined text-title-md text-solar-gold" aria-hidden="true">
              verified_user
            </span>
            <div className="flex flex-col">
              <span className="font-label text-label-sm text-dark-on-surface">Muzaffarnagar HQ</span>
              <span className="font-mono text-mono-sm text-dark-on-surface-variant">RBAC + 2FA + Brute-Force Guard</span>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-8 md:p-10 flex flex-col justify-center gap-6">
          {step === 'creds' ? (
            <form onSubmit={handleContinue} className="flex flex-col gap-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-label text-label-sm text-light-primary uppercase">Admin Access</span>
                  <h2 className="font-headline text-headline-md text-light-on-surface mt-1">Sign in to Dashboard</h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('home')}
                  className="font-label text-label-sm text-light-primary hover:underline whitespace-nowrap"
                >
                  Back to Storefront
                </button>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-on-surface">Select Access Role</span>
                <select
                  value={role}
                  onChange={(e) => {
                    const r = e.target.value as 'Owner' | 'Support Staff';
                    setRole(r);
                    setEmail(r === 'Owner' ? 'maniesh@astrologicalsolutions.in' : 'operations@astrologicalsolutions.in');
                  }}
                  className="rounded-md border border-light-outline-variant bg-light-surface px-4 py-2.5 font-body text-body-md"
                >
                  <option value="Owner">Business Owner (Full Access · All 17 Modules)</option>
                  <option value="Support Staff">Support / Operations Staff (No Settings / Backups)</option>
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-on-surface">Studio Email</span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="rounded-md border border-light-outline-variant px-4 py-2.5 font-body text-body-md"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-sm text-light-on-surface">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="rounded-md border border-light-outline-variant px-4 py-2.5 font-body text-body-md"
                />
              </label>
              {error && <p className="font-body text-body-md text-error">{error}</p>}
              <button
                type="submit"
                className="rounded-full bg-light-primary text-light-on-primary py-3 font-label text-label-lg hover:bg-light-secondary transition-colors"
              >
                Continue to 2FA Verification
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerify} className="flex flex-col gap-5">
              <div>
                <span className="font-label text-label-sm text-light-primary uppercase">Two-Factor Security</span>
                <h2 className="font-headline text-headline-md text-light-on-surface mt-1">
                  Enter 6-Digit Authenticator Code
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant mt-1">
                  Verifying <span className="font-mono">{email}</span> as <strong>{role}</strong>
                </p>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {digits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    aria-label={`Digit ${idx + 1}`}
                    className="text-center rounded-md border border-light-outline-variant py-3 font-mono text-title-lg tabular-nums"
                  />
                ))}
              </div>
              {error && <p className="font-body text-body-md text-error">{error}</p>}
              <button
                type="submit"
                className="text-center rounded-full bg-light-primary text-light-on-primary py-3 font-label text-label-lg hover:bg-light-secondary transition-colors"
              >
                Verify &amp; Open Control Centre
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('creds');
                  setError(null);
                }}
                className="font-label text-label-sm text-light-on-surface-variant hover:text-light-primary"
              >
                Back to Credentials
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
