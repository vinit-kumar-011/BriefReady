import { route, parseJobId } from '@/lib/backend/http';
import { compareBaseline } from '@/lib/backend/baselines';
export const POST = route('compareBaseline', async ({params,ownerId,body}) => compareBaseline(ownerId,parseJobId(params.id),body));
