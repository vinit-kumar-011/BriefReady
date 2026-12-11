import { route } from '@/lib/backend/http';
import { AppError } from '@/lib/backend/errors';
import { hashToken, validToken } from '@/lib/backend/tokens';
import { limitPublicRead, limitPublicSubmitIp, limitPublicSubmitToken } from '@/lib/backend/rate-limit';
import { getPublicForm, submitAnswers } from '@/lib/backend/questionnaires';

// getQuestionnaire: GET /api/q/[token] -> {displayTitle, questions} (200). No login.
export const GET = route(
  'getQuestionnaire',
  async ({ params }) => getPublicForm(hashToken(params.token)),
  {
    before: async (req, params) => {
      if (!validToken(params.token)) throw new AppError('NOT_FOUND');
      await limitPublicRead(req); // IP limit BEFORE any token lookup
    },
  },
);

// submitQuestionnaire: POST /api/q/[token] {answers} -> {responseId, message:'Answers received'} (201)
export const POST = route(
  'submitQuestionnaire',
  async ({ params, body }) => submitAnswers(hashToken(params.token), body),
  {
    before: async (req, params) => {
      if (!validToken(params.token)) throw new AppError('NOT_FOUND');
      await limitPublicSubmitIp(req);
      await limitPublicSubmitToken(hashToken(params.token)); // key uses the hash, never the token
    },
  },
);
