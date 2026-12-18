// Cloudflare Turnstile: a mostly invisible "are you human?" check on the sign-up, vote and login forms.
// window.spotyHuman.mount(el) prepares a widget in el; window.spotyHuman.token(id) waits for its token.
// The check only starts when someone begins using the form (or presses the button), not on page load,
// so bots and link previews that just load the page don't trigger challenges. Retries are capped.
(function () {
  var SITE_KEY = '0x4AAAAAAGrCLEi80hifVsxn';
  var ready = new Promise(function (resolve) {
    if (window.turnstile) return resolve(window.turnstile);
    window.__spotyTs = function () { resolve(window.turnstile); };
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__spotyTs';
    s.async = true; s.defer = true;
    document.head.appendChild(s);
  });
  var boxes = {};
  var retries = {};

  function render(ts, el) {
    var id = ts.render(el, {
      sitekey: SITE_KEY, appearance: 'interaction-only', size: 'flexible', theme: 'light',
      retry: 'never', 'refresh-expired': 'manual',
      'error-callback': function () {
        retries[id] = (retries[id] || 0) + 1;
        if (retries[id] <= 2) setTimeout(function () { try { ts.reset(id); } catch (e) {} }, 1500 * retries[id]);
      }
    });
    boxes[id] = el;
    return id;
  }

  window.spotyHuman = {
    mount: function (el) {
      var started = false, done;
      var idPromise = new Promise(function (resolve) { done = resolve; });
      var start = function () {
        if (started) return;
        started = true;
        ready.then(function (ts) { done(render(ts, el)); });
      };
      idPromise.start = start;
      var area = (el.closest && el.closest('form')) || el.parentNode;
      if (area) {
        area.addEventListener('focusin', start, { once: true });
        area.addEventListener('pointerdown', start, { once: true });
      }
      return idPromise;
    },
    // Wait up to 8 seconds for a token; returns '' if the check couldn't finish.
    token: function (idPromise) {
      if (idPromise && idPromise.start) idPromise.start();
      return Promise.all([ready, idPromise]).then(function (r) {
        var ts = r[0], id = r[1];
        try { if (ts.isExpired && ts.isExpired(id)) ts.reset(id); } catch (e) {}
        return new Promise(function (resolve) {
          var tries = 0;
          (function poll() {
            var t = ts.getResponse(id);
            if (t) return resolve(t);
            if (++tries > 80 || (tries > 15 && boxes[id] && boxes[id].offsetHeight > 0)) return resolve('');
            setTimeout(poll, 100);
          })();
        });
      }).catch(function () { return ''; });
    },
    reset: function (idPromise) {
      Promise.all([ready, idPromise]).then(function (r) { retries[r[1]] = 0; try { r[0].reset(r[1]); } catch (e) {} });
    }
  };
})();
