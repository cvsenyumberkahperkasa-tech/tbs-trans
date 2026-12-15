/**
 * TBS TRANS Management System
 * Code.gs - titik masuk web app + router API
 */

var APP_VERSION = '1.0.0';
var LEVEL = { 'Lihat Saja': 1, 'Admin': 2, 'Pemilik': 3 };

/** min: 1 = Lihat Saja, 2 = Admin, 3 = Pemilik */
var ROUTES = {
  'auth.status':    { fn: authStatus_, pub: true },
  'auth.setup':     { fn: authSetup_, pub: true, write: true },
  'auth.login':     { fn: authLogin_, pub: true },
  'auth.logout':    { fn: authLogout_, min: 1 },
  'auth.changePin': { fn: authChangePin_, min: 1, write: true },
  'bootstrap':      { fn: bootstrap_, min: 1 },
  'jadwal.save':    { fn: jadwalSave_, min: 2, write: true },
  'jadwal.status':  { fn: jadwalStatus_, min: 2, write: true },
  'jadwal.delete':  { fn: jadwalDelete_, min: 2, write: true },
  'keuangan.save':  { fn: keuanganSave_, min: 2, write: true },
  'keuangan.delete': { fn: keuanganDelete_, min: 3, write: true },
  'master.save':    { fn: masterSave_, min: 2, write: true },
  'master.delete':  { fn: masterDelete_, min: 3, write: true },
  'admin.save':     { fn: adminSave_, min: 3, write: true },
  'admin.delete':   { fn: adminDelete_, min: 3, write: true },
  'pengaturan.save': { fn: pengaturanSave_, min: 3, write: true }
};

function doGet(e) {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('TBS TRANS')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * API JSON untuk tampilan yang di-host di GitHub Pages (fetch POST dari browser).
 * Body: { token, action, payload }  ->  balasan sama dengan rpc().
 */
function doPost(e) {
  var out;
  try {
    var b = JSON.parse(e.postData.contents);
    out = rpc(b.token, b.action, b.payload);
  } catch (err) {
    out = { ok: false, error: String(err && err.message ? err.message : err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function include(name) {
  return HtmlService.createHtmlOutputFromFile(name).getContent();
}

/**
 * Satu-satunya fungsi yang dipanggil dari browser (google.script.run.rpc).
 * Mengembalikan { ok: true, ... } atau { ok: false, error: '...' }.
 */
function rpc(token, action, payload) {
  var lock = null;
  try {
    var route = ROUTES[action];
    if (!route) return { ok: false, error: 'Aksi tidak dikenal: ' + action };
    var user = null;
    if (!route.pub) {
      user = getSession_(token);
      if (!user) return { ok: false, auth: true, error: 'Sesi berakhir, silakan masuk kembali.' };
      if (LEVEL[user.akses] < route.min) return { ok: false, error: 'Anda tidak memiliki hak akses untuk aksi ini.' };
    }
    if (route.write) {
      lock = LockService.getScriptLock();
      lock.waitLock(20000);
    }
    var data = route.fn(payload || {}, user, token) || {};
    data.ok = true;
    return data;
  } catch (err) {
    return { ok: false, error: String(err && err.message ? err.message : err) };
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (e) { /* abaikan */ } }
  }
}
