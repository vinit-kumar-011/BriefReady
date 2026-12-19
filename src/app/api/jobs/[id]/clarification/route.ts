import { route, parseJobId } from '@/lib/backend/http';
import { getClarificationPlan } from '@/lib/backend/clarification';

export const GET = route('getClarificationPlan', async ({ params, ownerId }) => getClarificationPlan(ownerId, parseJobId(params.id)));
