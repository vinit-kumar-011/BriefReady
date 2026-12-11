import { LayoutDashboard, FolderKanban, MessageSquare, Activity } from 'lucide-react';
import { DASHBOARD_PATH } from '@/lib/dashboard/routes';
export const NAV_ITEMS = [
  { href:DASHBOARD_PATH,label:'Dashboard',icon:LayoutDashboard },
  { href:`${DASHBOARD_PATH}#projects`,label:'Projects',icon:FolderKanban },
  { href:`${DASHBOARD_PATH}#responses`,label:'Responses',icon:MessageSquare },
  { href:`${DASHBOARD_PATH}#activity`,label:'Recent activity',icon:Activity },
] as const;
