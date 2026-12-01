'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { loginSchema, type LoginInput } from '@/features/auth/schemas';
import { ApiError, postJson } from '@/lib/api/browser';

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values: LoginInput) {
    setFormError(null);

    try {
      await postJson('/api/auth/login', values);
      router.replace(nextPath);
      router.refresh();
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Sign in failed.');
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          className="border-line bg-paper w-full rounded-xl border px-3 py-2"
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? 'email-error' : undefined}
          {...register('email')}
        />
        {errors.email ? (
          <p id="email-error" className="text-danger mt-1 text-sm">
            Enter a valid email address.
          </p>
        ) : null}
      </div>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          className="border-line bg-paper w-full rounded-xl border px-3 py-2"
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? 'password-error' : undefined}
          {...register('password')}
        />
        {errors.password ? (
          <p id="password-error" className="text-danger mt-1 text-sm">
            Enter the demo password.
          </p>
        ) : null}
      </div>
      {formError ? (
        <p role="alert" className="bg-danger/10 text-danger rounded-xl px-3 py-2 text-sm">
          {formError}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={isSubmitting}
        className="bg-accent text-accent-ink w-full rounded-full px-4 py-2.5 font-medium disabled:opacity-60"
      >
        {isSubmitting ? 'Signing in' : 'Sign in'}
      </button>
    </form>
  );
}
