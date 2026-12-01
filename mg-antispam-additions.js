/* mg-antispam-additions · formulários passo a passo + pergunta anti-spam da LP Additions da Wolf. MediaGrowth · Frank · 2026-12-01
 * Padrão Opção A (igual ao site e às LPs kitchen, bathroom e basement). Reaproveita o que o webhook-handler já tem
 * (honeypot company_website, tempo mínimo de 4 s, reCAPTCHA, conversões) e só acrescenta: pergunta
 * "Is this for your own home project?" (2 opções), campo mg_home_project e mg_spam_flag no payload.
 * Honeypot preenchido não some: o envio segue marcado com mg_spam_flag = honeypot. Carregar DEPOIS do webhook-handler. */
(function () {
  'use strict';
  var HP = 'company_website';
  var LEAD_URL = /\/webhook\/53d5ad38-b5b8-496a-ab98-b204a15068a9(\?|$)/;
  var OPTS = [['own_home', "Yes, it's for my home"], ['business_rental', 'A business or rental property']];
  var last = { home: '', hp: '' };

  function css() {
    var s = document.createElement('style');
    s.textContent =
      '.mgw-prog{margin:0 0 16px}.mgw-prog span{display:block;font-size:.8rem;font-weight:600;color:var(--secondary-color,#1a1a1a)!important;opacity:.75;margin-bottom:6px}' +
      '.mgw-bar{height:6px;border-radius:4px;background:rgba(0,0,0,.12);overflow:hidden}' +
      '.mgw-bar i{display:block;height:100%;width:0;background:var(--primary-color,#e1ba47);transition:width .25s}' +
      '.mgw-q{font-size:1.05rem;font-weight:700;margin:0 0 12px;color:var(--secondary-color,#1a1a1a)!important}' +
      '.mgw-choice{display:block;width:100%;text-align:left;padding:15px 16px;margin:0 0 10px;border:2px solid var(--primary-color,#e1ba47);' +
      'border-radius:8px;background:#fff;color:var(--secondary-color,#1a1a1a)!important;font-weight:600;font-size:1rem;font-family:inherit;cursor:pointer}' +
      '.mgw-choice:hover,.mgw-choice:focus{background:var(--primary-color,#e1ba47);outline:none}' +
      '.mgw-nav{display:flex;gap:10px;margin:6px 0 10px}.mgw-nav button{flex:1;padding:14px;border-radius:6px;font-weight:700;font-size:1rem;font-family:inherit;cursor:pointer}' +
      '.mgw-back{background:transparent;border:2px solid rgba(0,0,0,.25);color:var(--secondary-color,#1a1a1a)!important}' +
      '.mgw-next{background:var(--primary-color,#e1ba47);border:2px solid var(--primary-color,#e1ba47);color:var(--secondary-color,#1a1a1a)!important}' +
      '.mgw-msg{display:none;margin:8px 0;font-size:.9rem;color:#b3261e!important;font-weight:600}.mgw-msg.on{display:block}' +
      '.mgw-hide{display:none!important}';
    document.head.appendChild(s);
  }

  function isContact(g) { return !!g.querySelector('input[name="name"],input[name="email"],input[name="phone"]'); }

  function setup(form) {
    if (form.dataset.mgw) return;
    var kids = [].slice.call(form.children);
    var groups = kids.filter(function (c) { return c.classList.contains('form-group'); });
    if (!groups.length) return;
    form.dataset.mgw = '1';
    var rest = kids.filter(function (c) { return groups.indexOf(c) < 0 && !c.classList.contains('wolf-hp-field') && !(c.tagName === 'INPUT' && c.type === 'hidden'); });
    var ordered = groups.filter(function (g) { return !isContact(g); }).concat(groups.filter(isContact));
    var home = '';

    var prog = document.createElement('div');
    prog.className = 'mgw-prog';
    prog.innerHTML = '<span></span><div class="mgw-bar"><i></i></div>';
    form.insertBefore(prog, form.firstChild);

    var gate = document.createElement('div');
    gate.innerHTML = '<p class="mgw-q">Is this for your own home project?</p>';
    OPTS.forEach(function (o) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'mgw-choice'; b.dataset.v = o[0]; b.textContent = o[1];
      b.addEventListener('click', function () { home = o[0]; go(1); });
      gate.appendChild(b);
    });
    form.insertBefore(gate, prog.nextSibling);

    var msg = document.createElement('p'); msg.className = 'mgw-msg'; msg.setAttribute('role', 'alert');
    var nav = document.createElement('div'); nav.className = 'mgw-nav';
    nav.innerHTML = '<button type="button" class="mgw-back">Back</button><button type="button" class="mgw-next">Next</button>';
    var submit = form.querySelector('button[type="submit"]');
    form.insertBefore(msg, submit);
    form.insertBefore(nav, submit);

    var total = ordered.length + 1, cur = 0;
    function show(m) { msg.textContent = m || ''; msg.classList.toggle('on', !!m); }

    function go(n) {
      cur = Math.max(0, Math.min(total - 1, n));
      show('');
      gate.classList.toggle('mgw-hide', cur !== 0);
      ordered.forEach(function (g, i) { g.classList.toggle('mgw-hide', cur !== i + 1); });
      var lastStep = cur === total - 1;
      rest.forEach(function (r) { r.classList.toggle('mgw-hide', !lastStep); });
      nav.classList.toggle('mgw-hide', cur === 0);
      nav.querySelector('.mgw-next').classList.toggle('mgw-hide', lastStep);
      prog.querySelector('span').textContent = 'Step ' + (cur + 1) + ' of ' + total;
      prog.querySelector('i').style.width = Math.round(((cur + 1) / total) * 100) + '%';
      var f = cur ? ordered[cur - 1].querySelector('input,select') : null;
      if (f) { try { f.focus({ preventScroll: true }); } catch (_) {} }
    }

    function valid() {
      var els = ordered[cur - 1].querySelectorAll('input,select,textarea');
      for (var i = 0; i < els.length; i++) {
        if (!els[i].checkValidity()) { els[i].reportValidity(); show('Please complete this step to continue.'); return false; }
      }
      return true;
    }

    nav.querySelector('.mgw-next').addEventListener('click', function () { if (valid()) go(cur + 1); });
    nav.querySelector('.mgw-back').addEventListener('click', function () { go(cur - 1); });
    form.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' || e.target.tagName === 'BUTTON') return;
      if (cur < total - 1) { e.preventDefault(); if (cur > 0 && valid()) go(cur + 1); }
    });

    form.addEventListener('submit', function (e) {
      if (!home) { e.preventDefault(); e.stopImmediatePropagation(); go(0); return; }
      var hp = form.querySelector('input[name="' + HP + '"]');
      last = { home: home, hp: hp && hp.value ? hp.value : '' };
      if (hp && hp.value) hp.value = '';
    }, true);

    go(0);
  }

  var f0 = window.fetch;
  if (f0 && !f0.__mgAntispam) {
    var f1 = function (input, init) {
      try {
        var u = typeof input === 'string' ? input : (input && input.url);
        if (LEAD_URL.test(String(u || '')) && init && typeof init.body === 'string') {
          var d = JSON.parse(init.body);
          if (d && typeof d === 'object' && !Array.isArray(d) && d.name) {
            d.mg_home_project = last.home || 'not_asked';
            if (last.hp) { d.mg_spam_flag = 'honeypot'; d.honeypot = last.hp; }
            init = Object.assign({}, init, { body: JSON.stringify(d) });
          }
        }
      } catch (_) {}
      return f0.call(this, input, init);
    };
    f1.__mgAntispam = true;
    window.fetch = f1;
  }

  function init() {
    css();
    [].slice.call(document.querySelectorAll('form')).forEach(setup);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
