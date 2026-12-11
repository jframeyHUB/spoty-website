// Cloudflare Turnstile: a mostly invisible "are you human?" check on the sign-up forms.
// window.spotyHuman.mount(el) puts a widget in el; window.spotyHuman.token(id) waits for its token.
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
  var el = function (id) { return boxes[id]; };
  window.spotyHuman = {
    mount: function (el) {
      return ready.then(function (ts) { var id = ts.render(el, { sitekey: SITE_KEY, appearance: 'interaction-only', size: 'flexible', theme: 'light', retry: 'auto', 'refresh-expired': 'auto', 'error-callback': function () { setTimeout(function () { try { ts.reset(id); } catch (e) {} }, 1500); } }); boxes[id] = el; return id; });
    },
    // Wait up to 8 seconds for a token; returns '' if the check couldn't finish.
    token: function (idPromise) {
      return Promise.all([ready, idPromise]).then(function (r) {
        var ts = r[0], id = r[1];
        return new Promise(function (resolve) {
          var tries = 0;
          (function poll() {
            var t = ts.getResponse(id);
            if (t) return resolve(t);
            if (++tries > 80 || (tries > 15 && el(id) && el(id).offsetHeight > 0)) return resolve('');
            setTimeout(poll, 100);
          })();
        });
      }).catch(function () { return ''; });
    },
    reset: function (idPromise) { Promise.all([ready, idPromise]).then(function (r) { try { r[0].reset(r[1]); } catch (e) {} }); }
  };
})();
