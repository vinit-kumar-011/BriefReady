import { Search } from 'lucide-react';
import type { JobFilter } from '@/lib/dashboard/filters';

const filters: { value: JobFilter; label: string }[] = [
  {value:'all',label:'All projects'}, {value:'failed',label:'Needs attention'}, {value:'warning',label:'Review recommended'},
  {value:'compiled',label:'Scope checks passed'}, {value:'review',label:'Pending responses'},
];
export function JobsToolbar({query,onQueryChange,shown,total,refreshedAt,filter,onFilterChange}: {
  query:string; onQueryChange:(value:string)=>void; shown:number|null; total:number|null; refreshedAt:string|null;
  filter:JobFilter; onFilterChange:(value:JobFilter)=>void;
}) {
  return <div className="space-y-3">
    <div className="flex flex-col gap-3 sm:flex-row">
      <div className="relative min-w-0 flex-1">
        <Search aria-hidden className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
        <input type="search" aria-label="Search projects" value={query} onChange={e=>onQueryChange(e.target.value)} placeholder="Search projects by name or ID..." className="h-11 w-full rounded-xl border border-line bg-surface pl-10 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" />
      </div>
      <select aria-label="Filter projects" value={filter} onChange={e=>{const item=filters.find(f=>f.value===e.target.value); if(item) onFilterChange(item.value);}} className="h-11 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary/30">
        {filters.map(f=><option key={f.value} value={f.value}>{f.label}</option>)}
      </select>
    </div>
    <p className="text-xs text-ink-muted" role="status">{total === null || shown === null ? 'Project data unavailable until loaded.' : `Showing ${shown} of ${total} projects${refreshedAt ? ` · refreshed ${refreshedAt}` : ''}`}</p>
  </div>;
}
