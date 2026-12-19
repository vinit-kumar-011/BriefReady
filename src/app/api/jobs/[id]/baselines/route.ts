import { route, parseJobId } from '@/lib/backend/http';
import { listBaselines, createBaseline } from '@/lib/backend/baselines';
export const GET = route('listBaselines', async ({params,ownerId}) => listBaselines(ownerId,parseJobId(params.id)));
export const POST = route('createBaseline', async ({params,ownerId,body}) => createBaseline(ownerId,parseJobId(params.id),body));
