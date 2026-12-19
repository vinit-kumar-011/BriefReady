'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Plus, RefreshCw } from 'lucide-react';
import { AppButton } from '@/components/ui/app-button';
import { useCountdown } from '@/hooks/use-countdown';
import { useJobs } from '@/hooks/use-jobs';
import { request } from '@/lib/api-client';
import type { ResultFor } from '@/lib/contracts/schemas';
import { applyJobFilters, countJobs, sortByUpdated, type JobFilter } from '@/lib/dashboard/filters';
import { formatClock } from '@/lib/dashboard/format';

import { useRouter } from 'next/navigation';
import { NoJobsState, NoMatchesState } from './EmptyState';
import { ErrorPanel } from './ErrorPanel';
import { JobList } from './JobList';
import { JobsToolbar } from './JobsToolbar';
import { StatFilterCards } from './StatFilterCards';
import { FeaturedPanel, ResponsesPanel, ActivityPanel, EmptyGroup, type DataPhase } from './DashboardPanels';

type Detail = ResultFor<'getJob'>;
function SelectedJobDetail({ id, requestKey, children }: { id?: string; requestKey: string; children: (detail: Detail | null, phase: DataPhase) => ReactNode }) {
  const [result, setResult] = useState<{ key: string; detail: Detail | null; phase: DataPhase }>(() => ({ key: requestKey, detail: null, phase: id ? 'loading' : 'ready' }));
  useEffect(() => {
    let active = true;
    if (!id) return;
    request('getJob', { id }, undefined).then((detail) => {
      if (active) setResult({ key: requestKey, detail, phase: 'ready' });
    }).catch(() => {
      if (active) setResult({ key: requestKey, detail: null, phase: 'unavailable' });
    });
    return () => { active = false; };
  }, [id, requestKey]);
  const current = result.key === requestKey ? result : { key: requestKey, detail: null, phase: 'loading' as const };
  return <>{children(current.detail, current.phase)}</>;
}
const verdicts = ['failed','warning','compiled'] as const;

export function JobsDashboard() {
  const router=useRouter();
  const { jobs,error,loading,loadedAt,retryAt,refresh }=useJobs();
  const retryIn=useCountdown(retryAt);
  const [filter,setFilter]=useState<JobFilter>('all');
  const [query,setQuery]=useState('');
  
  // A failed refresh is not a successful empty list. Hide data until a valid response returns.
  const available=error || loading ? null : jobs;
  const phase:DataPhase=available!==null?'ready':loading?'loading':'unavailable';
  const sorted=useMemo(()=>available===null?null:sortByUpdated(available),[available]);
  const counts=useMemo(()=>available===null?null:countJobs(available),[available]);
  const visible=useMemo(()=>sorted===null?null:applyJobFilters(sorted,filter,query),[sorted,filter,query]);
  const failed=sorted?.filter(j=>j.verdict==='failed') ?? [];
  const featured=failed.find(j=>j.pendingResponse) ?? failed[0] ?? null;
  const selected=featured ?? sorted?.[0] ?? null;
  const selectedId=selected?.id;
  const selectedKey=selected ? `${selected.id}:${selected.updatedAt}:${loadedAt}` : null;
  function clearFilters(){setFilter('all');setQuery('');}
  return <SelectedJobDetail id={selectedId} requestKey={selectedKey ?? ''}>{(currentDetail, currentDetailPhase) => <div className="space-y-6">
    <header className="br-motion-enter flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="text-xs font-semibold uppercase tracking-widest text-primary">Freelancer workspace</p><h1 className="mt-2 font-display text-3xl text-primary-dark sm:text-5xl">Scope <em className="text-primary">readiness</em> at a glance.</h1><p className="mt-2 text-sm text-ink-muted">Diagnose project scope issues and track client responses.</p></div>
      <div className="flex flex-wrap gap-2"><AppButton variant="secondary" icon={RefreshCw} onClick={refresh} loading={loading} disabled={loading||retryIn>0}>{retryIn>0?`Refresh in ${retryIn}s`:'Refresh'}</AppButton><AppButton icon={Plus} onClick={()=>router.push('/jobs/new')}>Create new project</AppButton></div>
    </header>
    {error && <ErrorPanel variant="banner" error={error} onRetry={refresh} retrying={loading} retryIn={retryIn} />}
    <StatFilterCards counts={counts} active={filter} onChange={setFilter} loading={loading} />
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-5">
        <section id="projects" className="scroll-mt-6 space-y-3"><div className="flex items-center justify-between"><h2 className="font-display text-2xl text-primary-dark">Your projects</h2><button type="button" onClick={clearFilters} className="text-sm font-medium text-primary hover:underline">All projects</button></div>
          <JobsToolbar query={query} onQueryChange={setQuery} shown={visible?.length ?? null} total={available?.length ?? null} refreshedAt={available!==null&&loadedAt?formatClock(loadedAt):null} filter={filter} onFilterChange={setFilter} />
        </section>
        {available!==null && available.length===0 ? <NoJobsState onCreate={()=>router.push('/jobs/new')} /> : <>
          {filter==='all'&&!query.trim()&&<FeaturedPanel summary={featured} detail={featured ? currentDetail : null} phase={phase} detailPhase={currentDetailPhase} />}
          {visible!==null && visible.length===0 && (query.trim()||filter!=='all') ? <NoMatchesState onClear={clearFilters} /> : verdicts.filter(v=>filter==='all'||filter==='review'||filter===v).map(v=>{
            const group=visible?.filter(j=>j.verdict===v);
            return <section key={v} className="space-y-2"><div className="flex items-center justify-between"><h3 className="font-semibold capitalize text-ink">{v}</h3><span className="text-xs text-ink-muted">{group?.length ?? '—'}</span></div>{group?.length?<JobList jobs={group} />:<EmptyGroup label={v} phase={phase} />}</section>;
          })}
        </>}
      </div>
      <aside className="min-w-0 space-y-5"><ResponsesPanel jobs={available} phase={phase} /><ActivityPanel job={currentDetail} phase={currentDetailPhase} /></aside>
    </div>
    
  </div>}</SelectedJobDetail>;
}
