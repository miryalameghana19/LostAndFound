import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, LogIn, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField, inputBaseClasses } from '@/components/ui/FormField';
import { GlassCard } from '@/components/ui/GlassCard';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';

export function SignInPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as {
    from?: string;
    registeredEmail?: string;
    registrationSuccess?: string;
  } | null;
  const redirectTo = locationState?.from || '/dashboard';

  const [email, setEmail] = useState(() => locationState?.registeredEmail || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    setFormError(null);

    if (!validate()) return;

    setIsSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 503 || err.code === 'DATABASE_UNAVAILABLE') {
          setFormError(
            'Unable to connect to the database right now. Please try again once the database service is available.'
          );
        } else if (err.status === 401 || err.code === 'INVALID_CREDENTIALS') {
          setFormError('Invalid email or password. Please check your details and try again.');
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError('Unable to reach the sign-in service. Please check your connection and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <GlassCard className="p-6 sm:p-8">
        <div className="mb-6 space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border-strong bg-accent-violet/15 text-accent-cyan">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-ink-primary">Sign In</h1>
          <p className="text-sm text-ink-secondary">
            Sign in to report items, view your matches, and manage recoveries.
          </p>
        </div>

        {locationState?.registrationSuccess && !formError && (
          <div
            role="status"
            className="mb-5 rounded-md border border-status-success/40 bg-status-success/10 px-4 py-3 text-sm text-alert-success"
          >
            {locationState.registrationSuccess}
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="mb-5 rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-alert-danger"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField
            id="signin-email"
            label="Email Address"
            required
            error={fieldErrors.email}
            helperText="Use the email address you registered with."
          >
            <input
              id="signin-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              placeholder="you@example.com"
              className={inputBaseClasses}
            />
          </FormField>

          <FormField id="signin-password" label="Password" required error={fieldErrors.password}>
            <div className="relative">
              <input
                id="signin-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                placeholder="Enter your password"
                className={`${inputBaseClasses} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-muted hover:text-ink-primary"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </FormField>

          <Button
            type="submit"
            isLoading={isSubmitting}
            leftIcon={<LogIn className="h-4 w-4" aria-hidden="true" />}
            className="w-full"
          >
            {isSubmitting ? 'Signing In...' : 'Sign In'}
          </Button>
          <p className="text-center text-xs text-ink-muted">
            Your credentials are verified securely against your account.
          </p>
        </form>

        <p className="mt-6 text-center text-sm text-ink-secondary">
          New to Lost &amp; Found Detective?{' '}
          <Link to="/register" className="font-medium text-accent-cyan hover:underline">
            Create an account
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
