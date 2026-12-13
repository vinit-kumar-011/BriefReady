
import { route, parseJobId } from "@/lib/backend/http";
import { compileJob } from "@/lib/backend/compile";

export const POST = route(
  "compile",
  async ({ params, body, ownerId }) =>
    compileJob(ownerId, parseJobId(params.id), body),
);
