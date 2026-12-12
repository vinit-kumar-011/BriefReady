(function () {
  var $ = function (id) { return document.getElementById(id); };
  var loginView = $('loginView'), signupView = $('signupView'), notice = $('notice');
  var emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function clearErrors() {
    document.querySelectorAll('.err').forEach(function (e) { e.textContent = ''; });
    document.querySelectorAll('input.bad').forEach(function (i) { i.classList.remove('bad'); });
    notice.hidden = true;
  }
  function showView(name) {
    loginView.hidden = name !== 'login';
    signupView.hidden = name !== 'signup';
    clearErrors();
    (name === 'login' ? $('lu') : $('su')).focus();
  }
  function setError(input, message) {
    input.closest('.field').querySelector('.err').textContent = message || '';
    input.classList.toggle('bad', !!message);
    return !message;
  }
  function required(input, label) {
    return setError(input, input.value.trim() ? '' : label + ' is required.');
  }

  document.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () { showView(b.dataset.view); });
  });
  document.querySelectorAll('.toggle').forEach(function (b) {
    b.addEventListener('click', function () {
      var input = $(b.dataset.target), hidden = input.type === 'password';
      input.type = hidden ? 'text' : 'password';
      b.textContent = hidden ? 'Hide' : 'Show';
      b.setAttribute('aria-pressed', hidden);
    });
  });
  document.querySelectorAll('input').forEach(function (i) {
    i.addEventListener('input', function () { if (i.classList.contains('bad')) setError(i, ''); });
  });

  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var ok = required($('lu'), 'Username');
    ok = required($('lp'), 'Password') && ok;
    if (!ok) return;
    // TODO (Supabase Auth): call supabase.auth.signInWithPassword({ email, password }) here.
    // Supabase signs in with email, so look up the email for this username or switch this field to email.
    notice.textContent = 'Validation passed. Connect Supabase Auth in js/login.js to sign in.';
    notice.hidden = false;
  });

  $('signupForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var u = $('su'), m = $('se'), p = $('sp'), c = $('sc');
    var ok = required(u, 'Username');
    if (required(m, 'Email')) ok = setError(m, emailRe.test(m.value.trim()) ? '' : 'Enter a valid email address.') && ok; else ok = false;
    if (required(p, 'Password')) ok = setError(p, p.value.length >= 8 ? '' : 'Use at least 8 characters.') && ok; else ok = false;
    if (required(c, 'Confirm password')) ok = setError(c, c.value === p.value ? '' : 'Passwords do not match.') && ok; else ok = false;
    if (!ok) return;
    // TODO (Supabase Auth): call supabase.auth.signUp({ email, password, options: { data: { username } } }) here.
    notice.textContent = 'Validation passed. Connect Supabase Auth in js/login.js to create the account.';
    notice.hidden = false;
  });
})();