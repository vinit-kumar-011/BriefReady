// Backend smoke test for Aayushman's 8 operations (local dev only; NOT part of the app).
// Usage (app must be running with `npm run dev` in another terminal):
//   node --env-file=.env.local scripts/smoke-backend.mjs userA@email passwordA userB@email passwordB
// It signs in through @supabase/ssr (same cookies as the browser), then calls the real API.
import { createServerClient } from '@supabase/ssr';

const [emailA, passA, emailB, passB] = process.argv.slice(2);
if (!emailB) {
  console.log('Usage: node --env-file=.env.local scripts/smoke-backend.mjs emailA passA emailB passB');
  process.exit(1);
}
const APP = process.env.APP_URL ?? 'http://localhost:3000';
const ORIGIN = new URL(APP).origin;

async function signIn(email, password) {
  const jar = new Map();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll: () => [...jar].map(([name, value]) => ({ name, value })),
        setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
      },
    },
  );
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`Sign-in failed for ${email}: ${error.message}`);
  return [...jar].map(([n, v]) => `${n}=${v}`).join('; ');
}

async function call(method, path, { cookie, body } = {}) {
  const headers = { 'X-BriefReady-Contract': '4.1.2' };
  if (cookie) headers.Cookie = cookie;
  if (method !== 'GET') {
    headers['Content-Type'] = 'application/json';
    headers.Origin = ORIGIN;
  }
  const res = await fetch(APP + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

function show(label, r, expected) {
  const ok = r.status === expected;
  const extra = r.json?.ok === false ? ` ${r.json.error.code}: ${r.json.error.message}` : '';
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}  -> HTTP ${r.status} (expected ${expected})${extra}`);
  return r.json?.data;
}

const cookieA = await signIn(emailA, passA);
const cookieB = await signIn(emailB, passB);
console.log('Signed in as both users.\n');

show('listJobs as A', await call('GET', '/api/jobs', { cookie: cookieA }), 200);
show('listJobs without login', await call('GET', '/api/jobs'), 401);

const job = show('createJob as A', await call('POST', '/api/jobs', { cookie: cookieA, body: { title: 'Smoke test salon site' } }), 201);
if (!job) process.exit(1);
console.log(`      job ${job.id}  scopeRevision=${job.scopeRevision} verdict=${job.compile.verdict}`);

show('getJob as A', await call('GET', `/api/jobs/${job.id}`, { cookie: cookieA }), 200);
show('getJob as B (must be hidden)', await call('GET', `/api/jobs/${job.id}`, { cookie: cookieB }), 404);
show('createJob with extra field', await call('POST', '/api/jobs', { cookie: cookieA, body: { title: 'x', ownerId: 'hack' } }), 400);

// ---- questionnaire loop (needs at least one client/both test active on a fresh job) ----
const fresh = (await call('GET', `/api/jobs/${job.id}`, { cookie: cookieA })).json.data;
const next = fresh.compile.nextQuestions;
if (!next.length) {
  console.log('\nNo client questions on an empty job yet. Run the loop again after Prateek\'s compile works.');
  process.exit(0);
}
const selectedTestIds = [next[0].testIds[0]];
const pub = show('publish as A', await call('POST', `/api/jobs/${job.id}/questions`, {
  cookie: cookieA, body: { expectedScopeRevision: fresh.scopeRevision, selectedTestIds },
}), 201);
if (!pub) process.exit(1);
console.log(`      link: ${pub.url}`);
show('publish again (one link only)', await call('POST', `/api/jobs/${job.id}/questions`, {
  cookie: cookieA, body: { expectedScopeRevision: pub.job.scopeRevision, selectedTestIds },
}), 409);

const token = pub.url.split('/q/')[1];
const form = show('public GET form (no login)', await call('GET', `/api/q/${token}`), 200);
console.log(`      title="${form.displayTitle}" questions=${form.questions.length}`);

const answers = form.questions.map((q) => {
  if (q.kind === 'text') return { questionId: q.id, text: 'Not sure' };
  const opt = q.options.find((o) => o.semantics === 'value' && !o.requiresText) ?? q.options.find((o) => o.id === 'unknown');
  return { questionId: q.id, optionId: opt.id };
});
show('public submit', await call('POST', `/api/q/${token}`, { body: { answers } }), 201);
show('public submit again', await call('POST', `/api/q/${token}`, { body: { answers } }), 409);
show('public GET after submit', await call('GET', `/api/q/${token}`), 409);

const afterSubmit = (await call('GET', `/api/jobs/${job.id}`, { cookie: cookieA })).json.data;
const response = afterSubmit.responses[0];
console.log(`      response ${response?.id} state=${response?.reviewState} stale=${response?.stale} preview=${afterSubmit.reviewPreview ? 'yes' : 'no'}`);

show('review accept as B (must be hidden)', await call('POST', `/api/jobs/${job.id}/review`, {
  cookie: cookieB, body: { expectedScopeRevision: afterSubmit.scopeRevision, responseId: response.id, action: 'accept' },
}), 404);
show('review with old revision', await call('POST', `/api/jobs/${job.id}/review`, {
  cookie: cookieA, body: { expectedScopeRevision: afterSubmit.scopeRevision + 5, responseId: response.id, action: 'accept' },
}), 409);
const accepted = show('review accept as A', await call('POST', `/api/jobs/${job.id}/review`, {
  cookie: cookieA, body: { expectedScopeRevision: afterSubmit.scopeRevision, responseId: response.id, action: 'accept' },
}), 200);
if (accepted) console.log(`      scopeRevision ${afterSubmit.scopeRevision} -> ${accepted.scopeRevision}, verdict=${accepted.compile.verdict}`);
show('review accept twice', await call('POST', `/api/jobs/${job.id}/review`, {
  cookie: cookieA, body: { expectedScopeRevision: accepted?.scopeRevision ?? 0, responseId: response.id, action: 'accept' },
}), 409);

const qId = pub.questionnaireId;
show('revoke as A', await call('POST', `/api/jobs/${job.id}/revoke`, { cookie: cookieA, body: { questionnaireId: qId } }), 200);
show('revoke again (idempotent)', await call('POST', `/api/jobs/${job.id}/revoke`, { cookie: cookieA, body: { questionnaireId: qId } }), 200);
show('public GET after revoke', await call('GET', `/api/q/${token}`), 404);
console.log('\nDone.');
