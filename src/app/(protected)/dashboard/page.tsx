import { Suspense } from 'react';

import { getCurrentUserProfile } from '@/dal/user.dal';
import { requirePagePermission } from '@/dal/auth.dal';
import { DEMO_DASHBOARD_SNAPSHOT } from '@/features/dashboard/demo-snapshot';
import { permissionsForRole } from '@/lib/auth/permissions';

export const metadata = {
  title: 'Dashboard',
};

export default function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<p className="text-muted text-sm">Loading dashboard</p>}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const session = await requirePagePermission('dashboard:read');
  const params = await searchParams;
  const notice = Array.isArray(params.notice) ? params.notice[0] : params.notice;
  const profile = getCurrentUserProfile(session);
  const permissions = permissionsForRole(profile.role);

  return (
    <div className="space-y-6">
      <div>
        <p className="text-accent text-sm font-medium">Signed-in session</p>
        <h1 className="mt-1 text-3xl font-semibold tracking-tight">Hello, {profile.name}</h1>
        <p className="text-muted mt-2 max-w-2xl text-sm leading-6">
          You are signed in as {profile.email} with the {profile.role} role. This profile comes from
          the mock user repository and the signed session, not from a user database.
        </p>
      </div>
      {notice === 'forbidden' ? (
        <p role="status" className="bg-danger/10 rounded-2xl px-4 py-3 text-sm">
          That action is not available for your role.
        </p>
      ) : null}
      <section className="border-line bg-card rounded-3xl border p-5">
        <h2 className="text-lg font-semibold">{DEMO_DASHBOARD_SNAPSHOT.title}</h2>
        <p className="text-muted mt-2 text-sm leading-6">{DEMO_DASHBOARD_SNAPSHOT.disclaimer}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {DEMO_DASHBOARD_SNAPSHOT.metrics.map((metric) => (
            <article key={metric.label} className="bg-paper rounded-2xl p-4">
              <p className="text-muted text-sm">{metric.label}</p>
              <p className="mt-2 text-3xl font-semibold">{metric.value}</p>
              <p className="text-muted mt-2 text-sm leading-6">{metric.note}</p>
            </article>
          ))}
        </div>
      </section>
      <section>
        <h2 className="text-lg font-semibold">Permissions for this role</h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {permissions.map((permission) => (
            <li key={permission} className="border-line rounded-full border px-3 py-1 text-sm">
              {permission}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
