import { Suspense } from 'react';
import { AppShell } from '@/components/layouts/AppShell';
import { ProjectWorkspace } from '@/components/projects/ProjectWorkspace';

// The outer boundary covers the shell: its navigation reads the pathname, which is runtime data here.
export default function ProjectPage() {
  return <Suspense fallback={<div className="min-h-screen bg-bg" />}>
    <AppShell><Suspense fallback={<p>Loading workspace…</p>}><ProjectWorkspace /></Suspense></AppShell>
  </Suspense>;
}