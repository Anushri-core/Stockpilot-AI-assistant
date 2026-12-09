import { FormEvent, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  User as UserIcon,
} from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { StockPilotLogo } from './StockPilotLogo';

interface AuthGateProps {
  authReady: boolean;
  unverifiedUser?: User | null;
  onRefreshVerification?: () => Promise<void>;
}

type AuthMode = 'login' | 'register' | 'reset';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mapAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  const msg = err instanceof Error ? err.message : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled. Please contact support.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Incorrect email or password. Please double-check your credentials and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please sign in instead.';
    case 'auth/weak-password':
      return 'Password is too weak. Please use at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment before trying again.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in popup was closed before finishing.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Please allow popups and retry.';
    case 'auth/operation-not-allowed':
      return 'Email/Password authentication is not enabled yet in Firebase Console (Authentication → Sign-in method → Email/Password). You can enable it there or use Google Sign-In below.';
    case 'auth/network-request-failed':
      return 'Network error communicating with Firebase Auth. Check your connection and try again.';
    default:
      return msg || 'Authentication failed. Please try again.';
  }
}

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.3-2.03 3.01l3.28 2.55c1.91-1.76 3.01-4.35 3.01-7.44 0-.71-.06-1.39-.18-2.02H12z"
      />
      <path
        fill="#4285F4"
        d="M12 22c2.7 0 4.97-.9 6.63-2.44l-3.28-2.55c-.9.6-2.05.96-3.35.96-2.58 0-4.77-1.74-5.55-4.08H3.06v2.63C4.71 19.79 8.09 22 12 22z"
      />
      <path
        fill="#FBBC05"
        d="M6.45 13.89c-.2-.6-.31-1.24-.31-1.89s.11-1.29.31-1.89V7.48H3.06A9.97 9.97 0 0 0 2 12c0 1.61.39 3.13 1.06 4.52l3.39-2.63z"
      />
      <path
        fill="#34A853"
        d="M12 6.03c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.96 3.04 14.7 2 12 2 8.09 2 4.71 4.21 3.06 7.48l3.39 2.63C7.23 7.77 9.42 6.03 12 6.03z"
      />
    </svg>
  );
}

export function AuthGate({
  authReady,
  unverifiedUser,
  onRefreshVerification,
}: AuthGateProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [isSubmittingEmail, setIsSubmittingEmail] = useState(false);
  const [isSubmittingGoogle, setIsSubmittingGoogle] = useState(false);
  const [isVerifyingAction, setIsVerifyingAction] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isBusy = isSubmittingEmail || isSubmittingGoogle || isVerifyingAction;

  const switchMode = (nextMode: AuthMode) => {
    if (isBusy) return;
    setMode(nextMode);
    setError(null);
    setNotice(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
  };

  const handleGoogleSignIn = async () => {
    if (isBusy) return;
    setIsSubmittingGoogle(true);
    setError(null);
    setNotice(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      setError(mapAuthError(err));
    } finally {
      setIsSubmittingGoogle(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setIsSubmittingEmail(true);
    try {
      await signInWithEmailAndPassword(auth, trimmedEmail, password);
    } catch (err: unknown) {
      setError(mapAuthError(err));
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    setNotice(null);

    const trimmedName = fullName.trim();
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match. Please check confirm password.');
      return;
    }

    setIsSubmittingEmail(true);
    try {
      const cred = await createUserWithEmailAndPassword(
        auth,
        trimmedEmail,
        password
      );
      await updateProfile(cred.user, { displayName: trimmedName });
      await sendEmailVerification(cred.user);
    } catch (err: unknown) {
      setError(mapAuthError(err));
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  const handlePasswordResetSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError('Please enter the email address associated with your account.');
      return;
    }

    setIsSubmittingEmail(true);
    try {
      await sendPasswordResetEmail(auth, trimmedEmail);
      setNotice(
        `Password reset instructions sent to ${trimmedEmail}. Check your inbox (and spam folder).`
      );
    } catch (err: unknown) {
      setError(mapAuthError(err));
    } finally {
      setIsSubmittingEmail(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser || isBusy) return;
    setIsVerifyingAction(true);
    setError(null);
    setNotice(null);
    try {
      await sendEmailVerification(unverifiedUser);
      setNotice(
        `A fresh verification link was sent to ${unverifiedUser.email}.`
      );
    } catch (err: unknown) {
      setError(mapAuthError(err));
    } finally {
      setIsVerifyingAction(false);
    }
  };

  const handleCheckVerification = async () => {
    if (!unverifiedUser || !onRefreshVerification || isBusy) return;
    setIsVerifyingAction(true);
    setError(null);
    setNotice(null);
    try {
      await onRefreshVerification();
      if (!auth.currentUser?.emailVerified) {
        setError(
          'Your email is not verified yet. Please click the verification link in your inbox first.'
        );
      }
    } catch (err: unknown) {
      setError(mapAuthError(err));
    } finally {
      setIsVerifyingAction(false);
    }
  };

  const handleSignOutUnverified = async () => {
    if (isBusy) return;
    setIsVerifyingAction(true);
    try {
      await signOut(auth);
      setError(null);
      setNotice(null);
    } finally {
      setIsVerifyingAction(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101426] text-[#F5F7FF] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(152,107,255,0.16),transparent_50%),radial-gradient(ellipse_at_top_left,rgba(71,123,255,0.18),transparent_50%),radial-gradient(ellipse_at_bottom_center,rgba(54,201,232,0.08),transparent_50%)]"
        aria-hidden="true"
      />

      <div className="relative w-full max-w-md rounded-2xl bg-[#1C2540] border border-[#303B5C] shadow-[0_24px_64px_rgba(0,0,0,0.48)] p-6 sm:p-8">
        {/* Brand Header */}
        <div className="flex items-center gap-3.5">
          <StockPilotLogo size={46} />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-[#F5F7FF]">
              StockPilot AI
            </h1>
            <p className="text-xs font-semibold text-[#C0A2FF]">
              Smarter Stock. Better Decisions.
            </p>
          </div>
        </div>

        {/* Loading Session Gate */}
        {!authReady ? (
          <div className="py-12 flex flex-col items-center justify-center text-center">
            <Loader2
              className="w-8 h-8 text-[#477BFF] animate-spin"
              aria-hidden="true"
            />
            <p className="mt-4 text-sm font-medium text-[#F5F7FF]">
              Connecting to StockPilot Cloud...
            </p>
            <p className="mt-1 text-xs text-[#A7B1CC]">
              Restoring your authenticated session and Firestore database
            </p>
          </div>
        ) : unverifiedUser ? (
          /* Email Verification Gate for newly registered Email/Password accounts */
          <div className="mt-6 space-y-5">
            <div className="rounded-xl bg-[#477BFF]/12 border border-[#477BFF]/35 p-4 flex items-start gap-3">
              <Mail className="w-5 h-5 text-[#36C9E8] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-[#F5F7FF]">
                  Verify your email address
                </h2>
                <p className="mt-1 text-xs text-[#A7B1CC] leading-relaxed">
                  We sent a verification link to{' '}
                  <strong className="text-[#F5F7FF]">
                    {unverifiedUser.email}
                  </strong>
                  . Please verify your email to unlock your private Cloud Firestore inventory workspace.
                </p>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FF647C]/15 border border-[#FF647C]/45 px-4 py-3 text-xs text-[#FF8599] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="rounded-xl bg-[#35C99A]/15 border border-[#35C99A]/40 px-4 py-3 text-xs text-[#5EEAD4] flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => void handleCheckVerification()}
                disabled={isBusy}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 disabled:opacity-55 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)]"
              >
                {isVerifyingAction ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Checking Verification...</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    <span>I&apos;ve Verified My Email — Continue</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleResendVerification()}
                disabled={isBusy}
                className="w-full px-4 py-2.5 text-xs font-semibold text-[#F5F7FF] bg-[#222D4A] border border-[#303B5C] hover:border-[#477BFF]/60 hover:bg-[#2A3759] disabled:opacity-55 rounded-xl transition-colors"
              >
                Resend Verification Email
              </button>

              <button
                type="button"
                onClick={() => void handleSignOutUnverified()}
                disabled={isBusy}
                className="w-full px-4 py-2 text-xs font-medium text-[#A7B1CC] hover:text-[#F5F7FF] transition-colors"
              >
                Sign out and use another account
              </button>
            </div>
          </div>
        ) : mode === 'reset' ? (
          /* Password Reset View */
          <div className="mt-6 space-y-5">
            <div>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#36C9E8] hover:text-[#F5F7FF] transition-colors mb-3"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Back to Sign In</span>
              </button>
              <h2 className="text-lg font-semibold text-[#F5F7FF]">
                Reset your password
              </h2>
              <p className="mt-1 text-xs text-[#A7B1CC]">
                Enter the email address for your StockPilot AI account and we&apos;ll send a reset link.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FF647C]/15 border border-[#FF647C]/45 px-4 py-3 text-xs text-[#FF8599] flex items-start gap-2.5"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="rounded-xl bg-[#35C99A]/15 border border-[#35C99A]/40 px-4 py-3 text-xs text-[#5EEAD4] flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            <form onSubmit={(e) => void handlePasswordResetSubmit(e)} className="space-y-4">
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-medium text-[#F5F7FF] mb-1.5"
                >
                  Email Address
                </label>
                <div className="relative">
                  <Mail
                    className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="reset-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@campusshop.com"
                    className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="w-full flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 disabled:opacity-55 rounded-xl transition-all shadow-[0_6px_18px_rgba(71,123,255,0.3)]"
              >
                {isSubmittingEmail ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Sending Reset Link...</span>
                  </>
                ) : (
                  <span>Send Reset Link</span>
                )}
              </button>
            </form>
          </div>
        ) : (
          /* Login & Registration Views */
          <div className="mt-6 space-y-5">
            {/* Mode Switcher */}
            <div
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#222D4A] border border-[#303B5C]"
              role="tablist"
              aria-label="Authentication mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                  mode === 'login'
                    ? 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] text-white shadow-sm'
                    : 'text-[#A7B1CC] hover:text-[#F5F7FF]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                  mode === 'register'
                    ? 'bg-gradient-to-r from-[#477BFF] to-[#986BFF] text-white shadow-sm'
                    : 'text-[#A7B1CC] hover:text-[#F5F7FF]'
                }`}
              >
                Create Account
              </button>
            </div>

            <div>
              <h2 className="text-lg font-semibold text-[#F5F7FF]">
                {mode === 'login'
                  ? 'Welcome back to your store'
                  : 'Create your inventory account'}
              </h2>
              <p className="mt-1 text-xs text-[#A7B1CC]">
                {mode === 'login'
                  ? 'Sign in to access your private campus stationery inventory.'
                  : 'Register with email or Google for isolated Cloud Firestore tracking.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-[#FF647C]/15 border border-[#FF647C]/45 px-4 py-3 text-xs text-[#FF8599] flex items-start gap-2.5 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="rounded-xl bg-[#35C99A]/15 border border-[#35C99A]/40 px-4 py-3 text-xs text-[#5EEAD4] flex items-start gap-2.5"
              >
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" aria-hidden="true" />
                <span>{notice}</span>
              </div>
            )}

            {mode === 'login' ? (
              <form
                onSubmit={(e) => void handleLoginSubmit(e)}
                className="space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="login-email"
                    className="block text-xs font-medium text-[#F5F7FF] mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={isBusy}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="owner@campusshop.com"
                      className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF] disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label
                      htmlFor="login-password"
                      className="block text-xs font-medium text-[#F5F7FF]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-[#36C9E8] hover:text-[#F5F7FF] transition-colors"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      disabled={isBusy}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-10 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF] disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A7B1CC] hover:text-[#F5F7FF] transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 disabled:opacity-55 disabled:cursor-not-allowed rounded-xl transition-all shadow-[0_8px_22px_rgba(71,123,255,0.32)]"
                >
                  {isSubmittingEmail ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign In</span>
                  )}
                </button>
              </form>
            ) : (
              <form
                onSubmit={(e) => void handleRegisterSubmit(e)}
                className="space-y-3.5"
                noValidate
              >
                <div>
                  <label
                    htmlFor="reg-name"
                    className="block text-xs font-medium text-[#F5F7FF] mb-1.5"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon
                      className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-name"
                      type="text"
                      autoComplete="name"
                      required
                      disabled={isBusy}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Anushri Sharma"
                      className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF] disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-medium text-[#F5F7FF] mb-1.5"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-email"
                      type="email"
                      autoComplete="email"
                      required
                      disabled={isBusy}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@campusshop.com"
                      className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-3.5 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF] disabled:opacity-60"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-password"
                    className="block text-xs font-medium text-[#F5F7FF] mb-1.5"
                  >
                    Password <span className="text-[#A7B1CC]">(min. 6 characters)</span>
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      disabled={isBusy}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Create a strong password"
                      className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-10 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF] disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A7B1CC] hover:text-[#F5F7FF] transition-colors"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm-password"
                    className="block text-xs font-medium text-[#F5F7FF] mb-1.5"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-[#A7B1CC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="reg-confirm-password"
                      type={showConfirmPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      required
                      disabled={isBusy}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full rounded-xl border border-[#303B5C] bg-[#101426] pl-10 pr-10 py-2.5 text-sm text-[#F5F7FF] placeholder:text-[#6E7A9C] focus:outline-none focus:ring-2 focus:ring-[#477BFF]/35 focus:border-[#477BFF] disabled:opacity-60"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      aria-label={
                        showConfirmPassword
                          ? 'Hide confirm password'
                          : 'Show confirm password'
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#A7B1CC] hover:text-[#F5F7FF] transition-colors"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" aria-hidden="true" />
                      ) : (
                        <Eye className="w-4 h-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#477BFF] to-[#986BFF] hover:brightness-110 disabled:opacity-55 disabled:cursor-not-allowed rounded-xl transition-all shadow-[0_8px_22px_rgba(71,123,255,0.32)]"
                >
                  {isSubmittingEmail ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Creating account...</span>
                    </>
                  ) : (
                    <span>Create Account</span>
                  )}
                </button>
              </form>
            )}

            {/* Divider */}
            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-[#303B5C]" />
              <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-[#A7B1CC]">
                or continue with
              </span>
              <div className="flex-grow border-t border-[#303B5C]" />
            </div>

            {/* Google Sign-In Button */}
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              disabled={isBusy}
              className="w-full flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-[#F5F7FF] bg-[#222D4A] hover:bg-[#2A3759] border border-[#303B5C] hover:border-[#477BFF]/60 disabled:opacity-55 disabled:cursor-not-allowed rounded-xl transition-all"
            >
              {isSubmittingGoogle ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Connecting to Google...</span>
                </>
              ) : (
                <>
                  <GoogleIcon />
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            <div className="text-center text-xs text-[#A7B1CC]">
              {mode === 'login' ? (
                <>
                  Don&apos;t have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-[#36C9E8] hover:text-[#F5F7FF] transition-colors"
                  >
                    Register now
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-[#36C9E8] hover:text-[#F5F7FF] transition-colors"
                  >
                    Sign in
                  </button>
                </>
              )}
            </div>

            <div className="pt-4 border-t border-[#303B5C] grid grid-cols-2 gap-3 text-xs text-[#A7B1CC]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#35C99A] shrink-0" aria-hidden="true" />
                <span>Per-User Data Isolation</span>
              </div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#36C9E8] shrink-0" aria-hidden="true" />
                <span>Persistent Sessions</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
