// Menggantikan google.script.run: meneruskan panggilan ke Apps Script lewat fetch (POST).
(function () {
  function call(token, action, payload) {
    var url = window.TBS_API_URL;
    if (!url || url.indexOf('GANTI_') === 0) return Promise.reject(new Error('URL Web App belum diisi di config.js'));
    return fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: token, action: action, payload: payload }),
      redirect: 'follow'
    }).then(function (r) { return r.json(); });
  }
  var h = { s: null, f: null };
  var run = {
    withSuccessHandler: function (f) { h.s = f; return run; },
    withFailureHandler: function (f) { h.f = f; return run; },
    rpc: function (t, a, p) {
      var s = h.s, f = h.f; h = { s: null, f: null };
      call(t, a, p).then(function (r) { if (s) s(r); }, function (e) { if (f) f(e); });
    }
  };
  window.google = { script: { run: run } };
})();
