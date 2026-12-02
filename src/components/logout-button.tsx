'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function LogoutButton() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pending, setPending] = useState(false);

  async function logout() {
    setPending(true);

    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      queryClient.clear();
      router.replace('/login');
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={() => {
        void logout();
      }}
      disabled={pending}
      className="border-line text-ink hover:bg-paper rounded-full border px-3 py-1.5 text-sm disabled:opacity-60"
    >
      {pending ? 'Signing out' : 'Sign out'}
    </button>
  );
}
