/**
 * Auth.gs - login dengan Email + PIN (disimpan sebagai hash SHA-256 di sheet ADMIN)
 * Sesi disimpan di CacheService (6 jam sejak aktivitas terakhir).
 */

var SESSION_TTL = 21600; // detik (maksimum CacheService)

function props_() { return PropertiesService.getScriptProperties(); }

function salt_() {
  var p = props_();
  var s = p.getProperty('APP_SALT');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    p.setProperty('APP_SALT', s);
  }
  return s;
}

function hashPin_(pin) {
  var bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256, salt_() + ':' + String(pin), Utilities.Charset.UTF_8);
  return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function sessionVer_() { return props_().getProperty('SESSION_VER') || '1'; }

/** membatalkan semua sesi yang sedang aktif (dipanggil saat hak akses berubah) */
function bumpSessions_() {
  props_().setProperty('SESSION_VER', String(Number(sessionVer_()) + 1));
}

function activeAdmins_() {
  return readTable_('ADMIN').filter(function (a) { return norm_(a.status) !== 'nonaktif'; });
}

function publicUser_(a) {
  return { id: a.id, nama: a.nama, email: a.email, akses: a.akses };
}

function startSession_(a) {
  var token = (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  var data = { u: publicUser_(a), v: sessionVer_() };
  CacheService.getScriptCache().put('sess_' + token, JSON.stringify(data), SESSION_TTL);
  return token;
}

function getSession_(token) {
  if (!token) return null;
  var cache = CacheService.getScriptCache();
  var raw = cache.get('sess_' + token);
  if (!raw) return null;
  var data = JSON.parse(raw);
  if (data.v !== sessionVer_()) return null;
  cache.put('sess_' + token, raw, SESSION_TTL); // perpanjang
  return data.u;
}

/* ---------- aksi publik (tanpa token) ---------- */

function authStatus_() {
  var set = settingsMap_();
  return {
    hasAdmin: activeAdmins_().length > 0,
    appName: set['Nama Usaha'] || 'TBS TRANS',
    subtitle: set['Nama Aplikasi'] || 'TBS TRANS Management System',
    color: set['Warna Utama'] || '#512DA8'
  };
}

function validPin_(pin) {
  if (!pin || String(pin).length < 6) throw new Error('PIN / kata sandi minimal 6 karakter.');
}

function validEmail_(email) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Format email tidak valid.');
}

function authSetup_(p) {
  if (activeAdmins_().length > 0) throw new Error('Pemilik sudah terdaftar. Silakan masuk.');
  var nama = str_(p.nama), email = norm_(p.email), pin = String(p.pin || '');
  if (!nama) throw new Error('Nama wajib diisi.');
  validEmail_(email);
  validPin_(pin);
  var a = insert_('ADMIN', { nama: nama, email: email, akses: 'Pemilik', status: 'Aktif', pin: hashPin_(pin) });
  log_(a, 'Setup', 'Akun pemilik pertama dibuat');
  return { token: startSession_(a), user: publicUser_(a) };
}

function authLogin_(p) {
  var email = norm_(p.email), pin = String(p.pin || '');
  if (!email || !pin) throw new Error('Email dan PIN wajib diisi.');
  var cache = CacheService.getScriptCache();
  var key = 'fail_' + email;
  var fails = Number(cache.get(key) || 0);
  if (fails >= 5) throw new Error('Terlalu banyak percobaan gagal. Coba lagi dalam 10 menit.');
  var a = activeAdmins_().filter(function (x) { return norm_(x.email) === email; })[0];
  if (!a || !a.pin || a.pin !== hashPin_(pin)) {
    cache.put(key, String(fails + 1), 600);
    throw new Error('Email atau PIN salah.');
  }
  cache.remove(key);
  log_(a, 'Login', '');
  return { token: startSession_(a), user: publicUser_(a) };
}

/* ---------- aksi dengan token ---------- */

function authLogout_(p, user, token) {
  CacheService.getScriptCache().remove('sess_' + token);
  return {};
}

function authChangePin_(p, user) {
  var lama = String(p.lama || ''), baru = String(p.baru || '');
  validPin_(baru);
  var a = readTable_('ADMIN').filter(function (x) { return x.id === user.id; })[0];
  if (!a || a.pin !== hashPin_(lama)) throw new Error('PIN lama salah.');
  update_('ADMIN', a.id, { pin: hashPin_(baru) });
  log_(user, 'Ganti PIN', '');
  return {};
}
