// Replaces the Hostinger builder runtime: scroll reveal animations and the mobile menu.
(function () {
  'use strict';

  // Reveal: same attributes the builder uses (data-animation-state="active", .loaded on images).
  function activate(el) {
    if (el.matches('[data-animation-role="image"]')) {
      var img = el.querySelector('img');
      var done = function () { el.classList.add('loaded'); };
      if (!img || img.complete) done();
      else { img.addEventListener('load', done, { once: true }); img.addEventListener('error', done, { once: true }); }
    }
    el.setAttribute('data-animation-state', 'active');
  }

  var targets = [];
  document.querySelectorAll('.transition').forEach(function (root) {
    if (root.classList.contains('transition--root-hidden')) {
      root.querySelectorAll('[data-animation-role]').forEach(function (el) { targets.push(el); });
    } else {
      targets.push(root);
    }
  });

  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { activate(entry.target); io.unobserve(entry.target); }
      });
    }, { threshold: 0.01 });
    targets.forEach(function (el) { io.observe(el); });
  } else {
    targets.forEach(activate);
  }

  // Mobile menu.
  var burger = document.querySelector('.block-header__hamburger-menu');
  var dropdown = document.querySelector('.block-header-layout-mobile__dropdown');
  if (burger && dropdown) {
    burger.setAttribute('aria-expanded', 'false');
    burger.addEventListener('click', function () {
      var open = !dropdown.classList.contains('block-header-layout-mobile__dropdown--open');
      dropdown.classList.toggle('block-header-layout-mobile__dropdown--open', open);
      burger.classList.toggle('burger--open', open);
      burger.setAttribute('aria-expanded', String(open));
    });
  }

  // Contact form: same fields, messages and "Thank You!" as the form on /contact.
  // Each lead goes to Web3Forms (e-mail) and to the agency webhook at the same time.
  var WEB3FORMS_URL = 'https://api.web3forms.com/submit';
  var WEB3FORMS_KEY = '583191dc-a645-4284-b828-90214e32f184';
  var WEBHOOK_URL = 'https://ironwarden.eusouts.com/hooks/leads/QWNsCOMwzY0o1AD0ZG6OkohDD8vVYzoX6dypyFYuT1A';
  var FORM_ID = 'form01';
  var MIN_FILL_MS = 3000;
  var form = document.querySelector('form[name="Contact form"]');
  if (!form) return;

  var opened = Date.now();
  var REQUIRED = 'This field is required';
  var rules = {
    firstName: function (v) { return v ? '' : REQUIRED; },
    email: function (v) { return !v ? REQUIRED : (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Please enter a valid email address'); },
    content: function (v) { return v ? '' : REQUIRED; }
  };

  function setError(field, msg) {
    var box = field.closest('.input');
    var old = box.querySelector('.input__error-message');
    if (old) old.remove();
    field.classList.toggle('input__component--error', !!msg);
    field.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (msg) {
      var p = document.createElement('p');
      p.className = 'input__error-message body-small';
      p.setAttribute('data-v-3b08353a', '');
      p.id = field.id + '-error';
      p.textContent = msg;
      field.setAttribute('aria-describedby', p.id);
      box.appendChild(p);
    } else {
      field.removeAttribute('aria-describedby');
    }
  }

  function validate() {
    var first = null;
    Object.keys(rules).forEach(function (name) {
      var field = form.elements[name];
      var msg = rules[name](field.value.trim());
      setError(field, msg);
      if (msg && !first) first = field;
    });
    if (first) first.focus();
    return !first;
  }

  Object.keys(rules).forEach(function (name) {
    form.elements[name].addEventListener('input', function () {
      if (this.classList.contains('input__component--error')) setError(this, rules[name](this.value.trim()));
    });
  });

  function showThanks() {
    form.classList.add('form__control--invisible');
    var msg = document.createElement('div');
    msg.className = 'success-message';
    msg.setAttribute('data-v-536dc4c9', '');
    msg.setAttribute('role', 'status');
    msg.innerHTML = '<h4 class="success-message__heading" data-v-536dc4c9>Thank You!</h4>';
    form.parentNode.appendChild(msg);
  }

  var button = form.querySelector('button[type="submit"]');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!validate()) return;

    var f = form.elements;
    var message = f.content.value.trim();
    var links = (message.match(/https?:\/\/|www\./gi) || []).length;

    // Bots: filled honeypot, a submit faster than a person can type, or a message full of links.
    // Pretend it worked so they do not retry.
    if (f._gotcha.value || Date.now() - opened < MIN_FILL_MS || links > 1) { showThanks(); return; }

    var firstName = f.firstName.value.trim();
    var lastName = f.lastName.value.trim();
    var name = (firstName + ' ' + lastName).trim();
    var lead = {
      form_id: FORM_ID,
      site: 'familyartpainting.com',
      page: location.href,
      first_name: firstName,
      last_name: lastName,
      name: name,
      email: f.email.value.trim(),
      message: message,
      submitted_at: new Date().toISOString()
    };

    var post = function (url, payload) {
      return fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
        keepalive: true
      }).then(function (r) { if (!r.ok) throw new Error(r.status); return r; });
    };

    var toWeb3Forms = post(WEB3FORMS_URL, {
      access_key: WEB3FORMS_KEY,
      subject: 'New lead from familyartpainting.com: ' + name,
      from_name: 'Family Art Painting website',
      replyto: lead.email,
      botcheck: '',
      'Form ID': FORM_ID,
      Name: name,
      Email: lead.email,
      Message: message,
      Page: lead.page
    }).then(function (r) { return r.json(); }).then(function (j) { if (!j.success) throw new Error('web3forms'); });
    var toWebhook = post(WEBHOOK_URL, lead);

    button.disabled = true;
    // The lead counts as delivered when at least one of the two destinations accepts it.
    Promise.allSettled([toWeb3Forms, toWebhook]).then(function (results) {
      if (results.some(function (r) { return r.status === 'fulfilled'; })) { showThanks(); return; }
      button.disabled = false;
      setError(f.content, 'Something went wrong. Please call (774) 828-0102.');
    });
  });
})();
