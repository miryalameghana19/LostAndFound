import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { FormField, inputBaseClasses } from '@/components/ui/FormField';
import { GlassCard } from '@/components/ui/GlassCard';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/services/apiClient';

interface RegisterErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/dashboard';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = () => {
    const errors: RegisterErrors = {};
    if (!name.trim() || name.trim().length < 2) {
      errors.name = 'Full name must be at least 2 characters.';
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = 'Password must include at least one letter and one number.';
    }

    if (confirmPassword !== password) {
      errors.confirmPassword = 'Passwords do not match.';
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
      const result = await register(name.trim(), email.trim(), password);
      navigate('/login', {
        replace: true,
        state: {
          from: redirectTo === '/dashboard' ? undefined : redirectTo,
          registeredEmail: email.trim(),
          registrationSuccess:
            result.message || 'Account created successfully! Please sign in with your credentials.'
        }
      });
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 503 || err.code === 'DATABASE_UNAVAILABLE') {
          setFormError(
            'Unable to connect to the database right now. Please try again once the database service is available.'
          );
        } else if (err.status === 409 || err.code === 'EMAIL_ALREADY_EXISTS') {
          setFormError('An account with this email already exists. Try signing in instead.');
        } else {
          setFormError(err.message);
        }
      } else {
        setFormError('Unable to reach the registration service. Please check your connection and try again.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md py-6">
      <GlassCard className="p-6 sm:p-8">
        <div className="mb-6 space-y-2 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-border-strong bg-accent-indigo/15 text-accent-cyan">
            <UserPlus className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="font-display text-2xl font-bold text-ink-primary">Create Account</h1>
          <p className="text-sm text-ink-secondary">
            Create an account to report lost or found items and track recoveries.
          </p>
        </div>

        {formError && (
          <div
            role="alert"
            className="mb-5 rounded-md border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-sm text-alert-danger"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <FormField id="register-name" label="Full Name" required error={fieldErrors.name}>
            <input
              id="register-name"
              type="text"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
              placeholder="Alex Mercer"
              className={inputBaseClasses}
            />
          </FormField>

          <FormField id="register-email" label="Email Address" required error={fieldErrors.email}>
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(fieldErrors.email)}
              placeholder="alex@example.com"
              className={inputBaseClasses}
            />
          </FormField>

          <FormField
            id="register-password"
            label="Password"
            required
            error={fieldErrors.password}
            helperText="Use at least 8 characters with at least one letter and one number."
          >
            <div className="relative">
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.password)}
                placeholder="Create a strong password"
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

          <FormField
            id="register-confirm"
            label="Confirm Password"
            required
            error={fieldErrors.confirmPassword}
          >
            <div className="relative">
              <input
                id="register-confirm"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                aria-invalid={Boolean(fieldErrors.confirmPassword)}
                placeholder="Re-enter password"
                className={`${inputBaseClasses} pr-11`}
              />
              <button
                type="button"
                onClick={() => setShowConfirm((prev) => !prev)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-muted hover:text-ink-primary"
              >
                {showConfirm ? (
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
            leftIcon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            className="w-full"
          >
            {isSubmitting ? 'Creating Account...' : 'Create Account'}
          </Button>
          <p className="text-center text-xs text-ink-muted">
            Your account keeps your lost reports and verification answers private.
          </p>
        </form>

        <p className="mt-6 text-center text-sm text-ink-secondary">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-accent-cyan hover:underline">
            Sign in
          </Link>
        </p>
      </GlassCard>
    </div>
  );
}
