import { route, parseJobId } from '@/lib/backend/http';
import { publishNext } from '@/lib/backend/clarification';

export const POST = route('publishNext', async ({ params, body, ownerId }) => publishNext(ownerId, parseJobId(params.id), body));
