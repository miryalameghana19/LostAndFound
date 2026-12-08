import type { ReactNode } from 'react';

interface FormFieldProps {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  helperText?: string;
  children: ReactNode;
}

export function FormField({
  id,
  label,
  required = false,
  error,
  helperText,
  children
}: FormFieldProps) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={id}
        className="block text-sm font-medium text-ink-primary"
      >
        {label}
        {required && (
          <span className="ml-1 text-accent-primary" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {helperText && !error && (
        <p id={`${id}-helper`} className="text-xs text-ink-muted">
          {helperText}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-alert-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export const inputBaseClasses =
  'w-full rounded-md border border-input-border bg-input-bg px-3.5 py-2.5 text-sm text-ink-primary placeholder:text-ink-muted transition focus:border-accent-primary focus:outline-none focus:ring-1 focus:ring-accent-primary disabled:opacity-50';
