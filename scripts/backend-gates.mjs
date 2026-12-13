// Backend release-gate checks for BriefReady v4.1.2 (local or deployed). NOT part of the app.
// Covers: compile (Prateek) + T08, T09, T17, T19, T20, T22, T23 for the backend routes.
// Usage (app running):  node --env-file=.env.local scripts/backend-gates.mjs emailA passA emailB passB
// Against Vercel:        set APP_URL first, e.g.  $env:APP_URL="https://xxx.vercel.app"; node --env-file=.env.local ...
import { createServerClient } from '@supabase/ssr';

const [emailA, passA, emailB, passB] = process.argv.slice(2);
if (!emailB) {
  console.log('Usage: node --env-file=.env.local scripts/backend-gates.mjs emailA passA emailB passB');
  process.exit(1);
}
const APP = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
const ORIGIN = new URL(APP).origin;
const SUPA = process.env.NEXT_PUBLIC_SUPABASE_URL;
const PUB = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
let pass = 0;
let fail = 0;
let skip = 0;

const SALON_REQUEST = `Hi! I run a small hair salon called Glow Studio in Puri.
I need a website where customers can see our services and prices and book an appointment online.
Customers should pick a service, a stylist and a time slot. I'd like them to pay a deposit when they book,
but I'm not sure yet if it should be the full amount. Please make it look modern and work well on phones.
We also need a page with our address and opening hours. I want it live before Diwali.`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function signIn(email, password) {
  const jar = new Map();
  const supabase = createServerClient(SUPA, PUB, {
    cookies: {
      getAll: () => [...jar].map(([name, value]) => ({ name, value })),
      setAll: (list) => list.forEach(({ name, value }) => (value ? jar.set(name, value) : jar.delete(name))),
    },
  });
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
  const res = await fetch(APP + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

function check(label, ok, detail = '') {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? `  -> ${detail}` : ''}`);
  return ok;
}
function skipped(label, why) {
  skip++;
  console.log(`SKIP  ${label}  -> ${why}`);
}
const describe = (r) =>
  `HTTP ${r.status}${r.json?.ok === false ? ` ${r.json.error.code}: ${r.json.error.message}` : ''}`;

function answersFor(form) {
  return form.questions.map((q) => {
    if (q.kind === 'text') return { questionId: q.id, text: 'Online payment, deposit only' };
    const opt =
      q.options.find((o) => o.semantics === 'value' && !o.requiresText) ?? q.options.find((o) => o.id === 'unknown');
    return { questionId: q.id, optionId: opt.id };
  });
}

async function compileNewJob(cookie, title, text = SALON_REQUEST) {
  const created = await call('POST', '/api/jobs', { cookie, body: { title } });
  if (created.status !== 201) return { job: null, r: created };
  let r = await call('POST', `/api/jobs/${created.json.data.id}/compile`, {
    cookie,
    body: { text, expectedScopeRevision: created.json.data.scopeRevision },
  });
  if (r.status === 429) {
    console.log('      (Gemini limit reached: waiting 60 s, then retrying once)');
    await sleep(61_000);
    const fresh = (await call('GET', `/api/jobs/${created.json.data.id}`, { cookie })).json.data;
    const savedSourceId = r.json?.error?.savedSourceId;
    r = await call('POST', `/api/jobs/${fresh.id}/compile`, {
      cookie,
      body: savedSourceId
        ? { sourceId: savedSourceId, expectedScopeRevision: fresh.scopeRevision }
        : { text, expectedScopeRevision: fresh.scopeRevision },
    });
  }
  return { job: r.status === 200 ? r.json.data : null, r, jobId: created.json.data.id };
}

async function publishFirst(cookie, job) {
  const next = job.compile.nextQuestions;
  if (!next.length) return null;
  const r = await call('POST', `/api/jobs/${job.id}/questions`, {
    cookie,
    body: { expectedScopeRevision: job.scopeRevision, selectedTestIds: [next[0].testIds[0]] },
  });
  if (r.status !== 201) return { r };
  return { r, url: r.json.data.url, token: r.json.data.url.split('/q/')[1], questionnaireId: r.json.data.questionnaireId };
}

// ===================================================================================
console.log(`Target: ${APP}\n`);
const A = await signIn(emailA, passA);
const B = await signIn(emailB, passB);
console.log('Signed in as both users.\n');

// ---------- G1 compile (Prateek's route through Aayushman's adapters) ----------
console.log('== G1 compile a real client request ==');
const g1 = await compileNewJob(A, 'Glow Studio salon website');
if (!check('compile salon request as A', g1.r.status === 200, describe(g1.r))) {
  console.log('      Compile failed. Check GEMINI_API_KEY / GEMINI_MODEL in .env.local and the app terminal.');
}
const job1 = g1.job;
if (job1) {
  console.log(
    `      scopeRevision=${job1.scopeRevision} verdict=${job1.compile.verdict} sources=${job1.state.sources.length} ` +
      `requirements=${job1.state.requirements.length} activeTests=${job1.state.tests.filter((t) => t.active).length} ` +
      `nextQuestions=${job1.compile.nextQuestions.length}`,
  );
  check('compile saved exactly one original source', job1.state.sources.filter((s) => s.kind === 'original').length === 1);
  check('compile did not auto-confirm anything (AI proposes, code verifies)',
    job1.state.requirements.every((q) => q.status !== 'confirmed' || q.reviewed));
}

// ---------- T08 ownership ----------
console.log('\n== T08 two accounts / wrong job ID ==');
if (job1) {
  const r = await call('POST', `/api/jobs/${job1.id}/compile`, {
    cookie: B,
    body: { text: 'hack', expectedScopeRevision: job1.scopeRevision },
  });
  check('B cannot compile A\'s job', r.status === 404, describe(r));
  const p = await call('PATCH', `/api/jobs/${job1.id}`, {
    cookie: B,
    body: { action: 'editPresentation', expectedDocRevision: job1.docRevision, presentation: job1.presentation },
  });
  check('B cannot PATCH A\'s job', p.status === 404, describe(p));
} else skipped('T08 compile/PATCH as B', 'no compiled job');
const fake = await call('GET', '/api/jobs/00000000-0000-4000-8000-000000000000', { cookie: A });
check('unknown job id gives 404', fake.status === 404, describe(fake));
const bad = await call('GET', '/api/jobs/not-a-uuid', { cookie: A });
check('malformed job id gives 404', bad.status === 404, describe(bad));

// ---------- T17 oversized source ----------
console.log('\n== T17 oversized source ==');
if (job1) {
  const big = 'a'.repeat(10_001);
  const r = await call('POST', `/api/jobs/${job1.id}/compile`, {
    cookie: A,
    body: { text: big, expectedScopeRevision: job1.scopeRevision },
  });
  check('10,001-character source rejected (no truncation, no model call)', r.status === 400, describe(r));
  const huge = await call('POST', '/api/jobs', { cookie: A, body: { title: 'x'.repeat(70_000) } });
  check('body over 64 KB rejected', huge.status === 413, describe(huge));
} else skipped('T17', 'no compiled job');

// ---------- T23 direct database access ----------
console.log('\n== T23 direct REST/RPC with the public key ==');
for (const [label, url, init] of [
  ['REST read jobs', `${SUPA}/rest/v1/jobs?select=*`, { method: 'GET' }],
  ['REST insert jobs', `${SUPA}/rest/v1/jobs`, { method: 'POST', body: JSON.stringify({ title: 'x' }) }],
  ['RPC br_review', `${SUPA}/rest/v1/rpc/br_review`, { method: 'POST', body: '{}' }],
  ['RPC br_rate_limit', `${SUPA}/rest/v1/rpc/br_rate_limit`, { method: 'POST', body: '{"p_key":"x","p_limit":5}' }],
]) {
  const res = await fetch(url, { ...init, headers: { apikey: PUB, Authorization: `Bearer ${PUB}`, 'Content-Type': 'application/json' } });
  const text = await res.text();
  check(`${label} is denied`, res.status >= 400 && text !== '[]', `HTTP ${res.status}`);
}

// ---------- T09 invalid tokens ----------
console.log('\n== T09 invalid / unknown links ==');
const t1 = await call('GET', '/api/q/short-token');
check('malformed token gives 404', t1.status === 404, describe(t1));
const t2 = await call('GET', `/api/q/${'A'.repeat(43)}`);
check('unknown well-formed token gives 404', t2.status === 404, describe(t2));
const t3 = await call('POST', `/api/q/${'B'.repeat(43)}`, { body: { answers: [] } });
check('submit to unknown token is refused', t3.status === 404 || t3.status === 400, describe(t3));

// ---------- T19 cosmetic edit while link is open ----------
console.log('\n== T19 cosmetic edit during client submission ==');
if (job1) {
  const pub = await publishFirst(A, job1);
  if (!pub) skipped('T19', 'compiled job has no client questions');
  else if (!check('publish link on compiled job', pub.r.status === 201, describe(pub.r))) {
    /* reported */
  } else {
    const before = (await call('GET', `/api/jobs/${job1.id}`, { cookie: A })).json.data;
    const edit = await call('PATCH', `/api/jobs/${job1.id}`, {
      cookie: A,
      body: {
        action: 'editPresentation',
        expectedDocRevision: before.docRevision,
        title: 'Glow Studio salon website (edited)',
        presentation: before.presentation,
      },
    });
    check('cosmetic PATCH succeeds', edit.status === 200, describe(edit));
    if (edit.status === 200) {
      check('scope revision unchanged by cosmetic edit', edit.json.data.scopeRevision === before.scopeRevision,
        `${before.scopeRevision} -> ${edit.json.data.scopeRevision}`);
      check('doc revision increased', edit.json.data.docRevision === before.docRevision + 1,
        `${before.docRevision} -> ${edit.json.data.docRevision}`);
    }
    const form = (await call('GET', `/api/q/${pub.token}`)).json?.data;
    check('public form shows the live (edited) title', form?.displayTitle === 'Glow Studio salon website (edited)',
      form?.displayTitle);
    const sub = await call('POST', `/api/q/${pub.token}`, { body: { answers: answersFor(form) } });
    check('client submit succeeds', sub.status === 201, describe(sub));
    const after = (await call('GET', `/api/jobs/${job1.id}`, { cookie: A })).json.data;
    const resp = after.responses[0];
    check('response is current (not stale) after cosmetic edit', resp && resp.stale === false);
    const acc = await call('POST', `/api/jobs/${job1.id}/review`, {
      cookie: A,
      body: { expectedScopeRevision: after.scopeRevision, responseId: resp.id, action: 'accept' },
    });
    check('accept works after cosmetic edit', acc.status === 200, describe(acc));
    await call('POST', `/api/jobs/${job1.id}/revoke`, { cookie: A, body: { questionnaireId: pub.questionnaireId } });
  }
} else skipped('T19', 'no compiled job');

// ---------- T20 material scope change during submission ----------
console.log('\n== T20 material scope change during submission ==');
const g2 = await compileNewJob(A, 'Glow Studio T20');
if (!g2.job) skipped('T20', `compile failed (${describe(g2.r)})`);
else {
  const job2 = g2.job;
  const pub = await publishFirst(A, job2);
  if (!pub || pub.r.status !== 201) skipped('T20', pub ? describe(pub.r) : 'no client questions');
  else {
    const change = await call('PATCH', `/api/jobs/${job2.id}`, {
      cookie: A,
      body: {
        action: 'appendClarification',
        expectedScopeRevision: job2.scopeRevision,
        text: 'Client added on a call: we also want a gift-card shop.',
        speaker: 'client',
        attest: true,
      },
    });
    check('material PATCH (appendClarification) succeeds', change.status === 200, describe(change));
    if (change.status === 200) {
      check('scope revision increased', change.json.data.scopeRevision === job2.scopeRevision + 1,
        `${job2.scopeRevision} -> ${change.json.data.scopeRevision}`);
    }
    const form = (await call('GET', `/api/q/${pub.token}`)).json?.data;
    const sub = form ? await call('POST', `/api/q/${pub.token}`, { body: { answers: answersFor(form) } }) : { status: 0 };
    check('old link still accepts the answer (stored for history)', sub.status === 201, describe(sub));
    const after = (await call('GET', `/api/jobs/${job2.id}`, { cookie: A })).json.data;
    const resp = after.responses[0];
    check('response is marked stale', resp?.stale === true);
    check('no review preview for a stale response', after.reviewPreview === null);
    const acc = await call('POST', `/api/jobs/${job2.id}/review`, {
      cookie: A,
      body: { expectedScopeRevision: after.scopeRevision, responseId: resp.id, action: 'accept' },
    });
    check('accepting a stale response is refused (STALE_RESPONSE)', acc.status === 409 && acc.json?.error?.code === 'STALE_RESPONSE',
      describe(acc));
    const dis = await call('POST', `/api/jobs/${job2.id}/review`, {
      cookie: A,
      body: { expectedScopeRevision: after.scopeRevision, responseId: resp.id, action: 'reopen' },
    });
    check('dismissing the stale response works', dis.status === 200, describe(dis));
    await call('POST', `/api/jobs/${job2.id}/revoke`, { cookie: A, body: { questionnaireId: pub.questionnaireId } });
  }
}

// ---------- T22 concurrency ----------
console.log('\n== T22 concurrent submit / revoke / review ==');
console.log('      (waiting 60 s so the public rate limits from the steps above reset)');
await sleep(61_000);
const g3 = await compileNewJob(A, 'Glow Studio T22');
if (!g3.job) skipped('T22', `compile failed (${describe(g3.r)})`);
else {
  const job3 = g3.job;
  const pub = await publishFirst(A, job3);
  if (!pub || pub.r.status !== 201) skipped('T22', pub ? describe(pub.r) : 'no client questions');
  else {
    const form = (await call('GET', `/api/q/${pub.token}`)).json.data;
    const answers = answersFor(form);
    const subs = await Promise.all([1, 2, 3, 4].map(() => call('POST', `/api/q/${pub.token}`, { body: { answers } })));
    const codes = subs.map((r) => r.status);
    check('4 parallel submits: exactly one 201', codes.filter((c) => c === 201).length === 1, codes.join(','));
    check('4 parallel submits: the others are 409/429, never 500',
      codes.filter((c) => c !== 201).every((c) => c === 409 || c === 429), codes.join(','));

    const after = (await call('GET', `/api/jobs/${job3.id}`, { cookie: A })).json.data;
    check('exactly one response stored', after.responses.length === 1, String(after.responses.length));
    const resp = after.responses[0];
    const accs = await Promise.all([1, 2].map(() =>
      call('POST', `/api/jobs/${job3.id}/review`, {
        cookie: A,
        body: { expectedScopeRevision: after.scopeRevision, responseId: resp.id, action: 'accept' },
      })));
    const ac = accs.map((r) => r.status);
    check('2 parallel accepts: exactly one 200', ac.filter((c) => c === 200).length === 1, ac.join(','));
    check('2 parallel accepts: the other is 409', ac.filter((c) => c !== 200).every((c) => c === 409), ac.join(','));
    const final = (await call('GET', `/api/jobs/${job3.id}`, { cookie: A })).json.data;
    check('scope revision increased exactly once', final.scopeRevision === after.scopeRevision + 1,
      `${after.scopeRevision} -> ${final.scopeRevision}`);

    // submit vs revoke on a fresh link
    await call('POST', `/api/jobs/${job3.id}/revoke`, { cookie: A, body: { questionnaireId: pub.questionnaireId } });
    const fresh = (await call('GET', `/api/jobs/${job3.id}`, { cookie: A })).json.data;
    const pub2 = await publishFirst(A, fresh);
    if (!pub2 || pub2.r.status !== 201) skipped('submit vs revoke', pub2 ? describe(pub2.r) : 'no more client questions');
    else {
      const form2 = (await call('GET', `/api/q/${pub2.token}`)).json.data;
      const [s, v] = await Promise.all([
        call('POST', `/api/q/${pub2.token}`, { body: { answers: answersFor(form2) } }),
        call('POST', `/api/jobs/${job3.id}/revoke`, { cookie: A, body: { questionnaireId: pub2.questionnaireId } }),
      ]);
      check('submit vs revoke: revoke always 200', v.status === 200, describe(v));
      check('submit vs revoke: submit is 201 (before) or 404 (after), never 500', s.status === 201 || s.status === 404,
        describe(s));
      const end = (await call('GET', `/api/jobs/${job3.id}`, { cookie: A })).json.data;
      const n = end.responses.filter((r) => r.questionnaireId === pub2.questionnaireId).length;
      check('submit vs revoke: stored responses match the submit result', n === (s.status === 201 ? 1 : 0), `${n} stored`);
    }
  }
}

console.log(`\nDone: ${pass} PASS, ${fail} FAIL, ${skip} SKIP`);