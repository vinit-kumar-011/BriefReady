(() => {
  'use strict';
  // Keep these in step with protocol.ts and the v4.1.2 contract.
  const LIMITS = { answer: 1000, bodyBytes: 16384 };

  // Token comes from ?token=... or /q/<token>. It is never stored or logged.
  const token = new URLSearchParams(location.search).get('token')
    || (location.pathname.match(/\/q\/([^/]+)\/?$/) || [])[1];

  const $ = id => document.getElementById(id);
  const form = $('form'), list = $('questions'), button = $('submit'), status = $('status');
  let questions = [], answers = new Map(), busy = false, waiting = false, timer;

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };
  const icon = (name, cls = '') => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', '#i-' + name);
    if (cls) svg.setAttribute('class', cls);
    svg.append(use);
    return svg;
  };

  class ApiError extends Error {
    constructor(code, details = {}) { super(code); this.code = code; this.details = details; }
  }

  async function request(method, body) {
    let response, json;
    try {
      response = await fetch('/api/q/' + encodeURIComponent(token), {
        method, body, cache: 'no-store', referrerPolicy: 'no-referrer',
        headers: body ? { 'Content-Type': 'application/json' } : {},
        signal: AbortSignal.timeout(20000)
      });
    } catch { throw new ApiError('NETWORK'); }
    try { json = await response.json(); } catch { throw new ApiError('PROTOCOL_ERROR'); }
    if (response.ok && json?.data) return json.data;
    const error = json?.error;
    throw new ApiError(error?.code || 'PROTOCOL_ERROR', error?.details || error || {});
  }

  function checkForm(data) {
    const ok = typeof data.displayTitle === 'string' && Array.isArray(data.questions)
      && data.questions.length >= 1 && data.questions.length <= 3
      && data.questions.every(q => q.id && q.wording
        && (q.kind === 'text' || (q.kind === 'choice' && Array.isArray(q.options))));
    if (!ok) throw new ApiError('PROTOCOL_ERROR');
    return data;
  }

  /* ---------- screens ---------- */
  function finish(name, tone, title, ...lines) {
    clearInterval(timer);
    answers.clear();
    list.replaceChildren();
    $('flow').hidden = true;
    const box = $('result');
    box.replaceChildren(icon(name, tone), el('h2', { textContent: title }),
      ...lines.map(textContent => el('p', { textContent })));
    box.hidden = false;
    box.focus();
  }
  const unavailable = () => finish('unlink', 'warn', 'This questionnaire is unavailable.',
    'Please contact your freelancer for a valid questionnaire link.');
  const already = () => finish('mail', 'ok', 'Your answers have already been received.');

  function skeleton() {
    const box = el('div', { className: 'card skeleton', ariaHidden: 'true' });
    for (let i = 0; i < 5; i++) box.append(el('div', {}, el('i'), el('i')));
    list.replaceChildren(box);
  }

  function notice(name, message, seconds) {
    const retry = el('button', { type: 'button', className: 'retry', textContent: 'Retry', onclick: load });
    list.replaceChildren(el('div', { className: 'card notice' }, icon(name), el('p', { textContent: message }), retry));
    if (seconds) countdown(seconds, retry, 'Retry');
  }

  function countdown(seconds, target, label) {
    let left = Math.ceil(seconds);
    const text = target === button ? button.querySelector('span') : target;
    waiting = target.disabled = true;
    clearInterval(timer);
    const tick = () => {
      if (left <= 0) {
        clearInterval(timer);
        waiting = target.disabled = false;
        text.textContent = label;
        return;
      }
      text.textContent = `${label} in ${left--}s`;
    };
    tick();
    timer = setInterval(tick, 1000);
  }

  const errorMessage = code => ({
    NETWORK: 'We couldn’t connect. Check your internet and try again.',
    TEMPORARY_UNAVAILABLE: 'The service is temporarily unavailable. Please try again.',
    RATE_LIMITED: 'Too many requests. Please wait before trying again.',
    PROTOCOL_ERROR: 'The questionnaire service returned an unexpected response. Please try again later.'
  })[code] || 'Something went wrong with the service. Please try again later.';

  /* ---------- load ---------- */
  async function load() {
    if (!token) return unavailable();
    button.disabled = true;
    status.textContent = 'Fetching your questionnaire…';
    skeleton();
    try {
      render(checkForm(await request('GET')));
    } catch (error) {
      if (error.code === 'NOT_FOUND') return unavailable();
      if (error.code === 'ALREADY_SUBMITTED') return already();
      status.textContent = '';
      notice(error.code === 'RATE_LIMITED' ? 'clock' : 'offline', errorMessage(error.code),
        error.code === 'RATE_LIMITED' && (error.details.retryAfterSeconds || 30));
    }
  }

  /* ---------- questions ---------- */
  function textArea(label, value, onInput) {
    const area = el('textarea', { value, ariaLabel: label });
    const counter = el('span');
    const update = () => {
      counter.textContent = `${area.value.length} / ${LIMITS.answer}`;
      onInput(area.value);
    };
    area.addEventListener('input', update);
    counter.textContent = `${value.length} / ${LIMITS.answer}`;
    return { area, update, tools: el('div', { className: 'tools' }, counter) };
  }

  function card(question, index) {
    const answer = { optionId: null, text: '' };
    answers.set(question.id, answer);
    const errorId = 'error-' + index;
    const error = el('p', { className: 'error', id: errorId });
    const body = el('fieldset', { className: 'card question' },
      el('legend', { className: 'small', textContent: `Question ${index + 1}` }),
      el('h3', { textContent: question.wording }));
    body.setAttribute('aria-describedby', errorId);
    const changed = () => { error.textContent = ''; body.classList.remove('invalid'); progress(); };

    if (question.kind === 'text') {
      const field = textArea(question.wording, '', value => { answer.text = value; changed(); });
      const unsure = el('button', {
        type: 'button', className: 'link', textContent: 'Not sure',
        onclick: () => { field.area.value = 'Not sure'; field.update(); field.area.focus(); }
      });
      field.tools.append(unsure);
      body.append(field.area, field.tools);
    } else {
      const extra = el('div');
      question.options.forEach(option => {
        const radio = el('input', { type: 'radio', name: 'q' + index });
        const label = el('span', { textContent: option.label });
        if (option.semantics === 'unknown')
          label.append(el('small', { textContent: 'It’s okay if you haven’t decided yet.' }));
        radio.addEventListener('change', () => {
          answer.optionId = option.id;
          answer.text = ''; // never carry hidden text between options
          extra.replaceChildren();
          if (option.requiresText) {
            const field = textArea('Details for ' + option.label, '', value => { answer.text = value; changed(); });
            extra.append(field.area, field.tools);
          }
          changed();
        });
        body.append(el('label', { className: 'option' }, radio, label));
      });
      body.append(extra);
    }
    body.append(error);
    return body;
  }

  function render(data) {
    questions = data.questions;
    answers = new Map();
    $('title').textContent = data.displayTitle;
    $('count').textContent = `${questions.length} Question${questions.length > 1 ? 's' : ''}`;
    status.textContent = '';
    list.replaceChildren(...questions.map(card));
    $('progress').hidden = false;
    button.disabled = false;
    progress();
  }

  /* ---------- validation ---------- */
  function problem(question) {
    const { optionId, text } = answers.get(question.id);
    const option = question.options?.find(o => o.id === optionId);
    if (question.kind === 'choice') {
      if (!option) return 'Choose one option.';
      if (!option.requiresText) return '';
    }
    if (!text.trim()) return 'Please write your answer.';
    return text.length > LIMITS.answer ? `Keep your answer to ${LIMITS.answer} characters or fewer.` : '';
  }

  function progress() {
    const done = questions.filter(q => !problem(q)).length;
    $('progress-text').textContent = `${done} / ${questions.length} answered`;
    Object.assign($('bar'), { max: questions.length, value: done });
  }

  function validate() {
    let first;
    questions.forEach((question, i) => {
      const message = problem(question), box = list.children[i];
      box.querySelector('.error').textContent = message;
      box.classList.toggle('invalid', !!message);
      if (message) first ||= box;
    });
    if (first) {
      first.scrollIntoView({ block: 'center' });
      first.querySelector('input, textarea').focus({ preventScroll: true });
    }
    return !first;
  }

  const payload = () => questions.map(question => {
    const { optionId, text } = answers.get(question.id);
    if (question.kind === 'text') return { questionId: question.id, text };
    const needsText = question.options.find(o => o.id === optionId).requiresText;
    return { questionId: question.id, optionId, ...(needsText && { text }) };
  });

  /* ---------- submit ---------- */
  function lock(on) {
    busy = on;
    button.disabled = on || waiting;
    list.querySelectorAll('fieldset').forEach(f => { f.disabled = on; });
    button.querySelector('span').textContent = on ? 'Submitting your answers…' : 'Submit Answers';
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || waiting || !questions.length || !validate()) return;
    const body = JSON.stringify({ answers: payload() });
    if (new TextEncoder().encode(body).length > LIMITS.bodyBytes) {
      status.textContent = 'Your answers are too long altogether. Please shorten them.';
      return;
    }
    lock(true);
    status.textContent = 'Submitting your answers…';
    try {
      const receipt = await request('POST', body);
      if (!receipt.responseId) throw new ApiError('PROTOCOL_ERROR');
      finish('check', 'ok', 'Thank you for the clarity.', 'Your answers have been received.',
        'Your freelancer will review your responses before finalizing the project requirements.');
    } catch (error) {
      await recover(error);
    }
  });

  async function recover(error) {
    const code = error.code;
    if (code === 'ALREADY_SUBMITTED') return already();
    if (code === 'NOT_FOUND') return unavailable();
    let message = errorMessage(code);
    if (code === 'VALIDATION_ERROR') message = 'Some answers weren’t accepted. Please check them and submit again.';
    if (code === 'PAYLOAD_TOO_LARGE') message = `Your answers are too long. Each one can be up to ${LIMITS.answer} characters.`;
    // Outcome unknown: check once, never resend automatically.
    if (['NETWORK', 'PROTOCOL_ERROR', 'INTERNAL', 'TEMPORARY_UNAVAILABLE'].includes(code)) {
      try {
        await request('GET');
        message = 'We couldn’t confirm your submission. Your answers are still here, so you can try again.';
      } catch (check) {
        if (check.code === 'ALREADY_SUBMITTED') return already();
        if (check.code === 'NOT_FOUND') return unavailable();
        message = 'We couldn’t confirm your submission. Your answers are still here. Check your connection before trying again.';
      }
    }
    lock(false);
    status.textContent = message;
    if (code === 'RATE_LIMITED') countdown(error.details.retryAfterSeconds || 30, button, 'Submit Answers');
  }

  $('theme').addEventListener('click', () => {
    const root = document.documentElement;
    root.dataset.theme = root.dataset.theme === 'dark' ? '' : 'dark';
  });

  load();
})();