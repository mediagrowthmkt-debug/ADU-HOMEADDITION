/* lead-reserva-lp (LPs do Google da Wolf) · envio reserva. MediaGrowth · Frank · 2026-11-28
 * Todo POST do formulário pro webhook do fluxo de LP no n8n que falhar, der erro (não 2xx) ou passar de 8 s
 * vai, com o MESMO corpo, pra https://wolfcarpenters.com/api/lead-reserva.php (Hostinger), que tenta o n8n de novo,
 * e se ele continuar fora cria o lead no CRM e avisa a equipe por e-mail. Se o n8n responde OK, nada muda (sem lead duplicado).
 * Não mexe em nada visual nem nos eventos de conversão: no reserva devolve uma resposta 200 pra a LP seguir o fluxo normal.
 * Carregar com defer; vale por cima do mg-clid (que já está no <head>) e por isso reaplica o gclid/utm no corpo reserva. */
(function () {
  'use strict';
  if (!window.fetch || window.fetch.__mgReservaLp) return;
  var RESERVA = 'https://wolfcarpenters.com/api/lead-reserva.php';
  var LIMITE_MS = 8000;

  function isLead(u) { return /\/webhook\/53d5ad38-b5b8-496a-ab98-b204a15068a9(\?|$)/.test(String(u || '')); }

  function lerCorpo(body) {
    try { var d = JSON.parse(body); return (d && typeof d === 'object' && !Array.isArray(d)) ? d : null; } catch (_) { return null; }
  }

  // só é lead de verdade com nome e telefone/e-mail; o clique em "ligar" do decks e qualquer outro POST passam intactos
  function ehLead(d) {
    if (!d) return false;
    if (String(d.name || '').trim() === 'Call Button Click' || String(d.Qualified_question || '') === 'call_click') return false;
    return !!(String(d.name || '').trim() && (String(d.email || '').trim() || String(d.phone || '').trim()));
  }

  function ok(via) {
    return new Response(JSON.stringify({ ok: true, via: via }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }

  var f0 = window.fetch;
  var f1 = function (input, init) {
    var u = typeof input === 'string' ? input : (input && input.url);
    if (!isLead(u) || !init || typeof init.body !== 'string') return f0.apply(this, arguments);
    var d0 = lerCorpo(init.body);
    if (!ehLead(d0)) return f0.apply(this, arguments);
    if (!d0.mg_envio_id) d0.mg_envio_id = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    var body = JSON.stringify(d0);
    var opts = Object.assign({}, init, { body: body });
    var self = this;

    function reserva(motivo) {
      var d = lerCorpo(body) || {};
      d.mg_tipo = 'lp';
      d.mg_reserva_motivo = motivo;
      try { var c = window.mgClid ? window.mgClid() : {}; for (var k in c) if (!d[k]) d[k] = c[k]; } catch (_) {}
      try { var a = window.wolfAttribution ? window.wolfAttribution() : {}; ['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (k) { if (!d[k] && a[k]) d[k] = a[k]; }); } catch (_) {}
      if (!d.FONTE && !d.page_url) d.page_url = location.href;
      return f0.call(self, RESERVA, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d), keepalive: true })
        .then(function (r) {
          if (!(r && r.ok)) throw new Error('reserva ' + (r && r.status));
          return ok('reserva');
        });
    }

    return new Promise(function (resolve, reject) {
      var feito = false, ctl = (typeof AbortController === 'function') ? new AbortController() : null;
      if (ctl) opts.signal = ctl.signal;
      var timer = setTimeout(function () {
        if (feito) return; feito = true;
        if (ctl) try { ctl.abort(); } catch (_) {}
        reserva('timeout').then(resolve, reject);
      }, LIMITE_MS);
      f0.call(self, u, opts).then(function (r) {
        if (feito) return; feito = true; clearTimeout(timer);
        if (r && r.ok) return resolve(r);
        reserva('http_' + (r && r.status)).then(resolve, function () { resolve(r); });
      }, function (err) {
        if (feito) return; feito = true; clearTimeout(timer);
        reserva('rede').then(resolve, function () { reject(err); });
      });
    });
  };
  f1.__mgReservaLp = true;
  window.fetch = f1;
})();
