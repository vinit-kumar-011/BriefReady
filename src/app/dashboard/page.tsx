import type { Metadata } from 'next';
import { JobsDashboard } from '@/components/dashboard/JobsDashboard';
import { AppShell } from '@/components/layouts/AppShell';

export const metadata: Metadata = {
  title: 'Dashboard \u00b7 BriefReady',
};

export default function DashboardPage() {
  return (
    <AppShell>
      <JobsDashboard />
    </AppShell>
  );
}
