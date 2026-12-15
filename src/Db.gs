/**
 * TBS TRANS Management System
 * Db.gs - lapisan database (Google Spreadsheet sebagai database)
 *
 * Setiap sheet = satu tabel. Kolom dicari berdasarkan NAMA HEADER (baris 1),
 * jadi urutan kolom boleh berubah dan kolom tambahan milik Anda tidak akan rusak.
 */

/** [kunci, nama header di sheet, tipe] */
var SCHEMA = {
  JADWAL: {
    prefix: 'BKG-', upper: true, idKey: 'id',
    cols: [
      ['id', 'ID Booking', 'str'],
      ['tglBerangkat', 'Tanggal Berangkat', 'date'],
      ['jam', 'Jam Berangkat', 'time'],
      ['tglKembali', 'Tanggal Kembali', 'date'],
      ['pelanggan', 'Nama Pelanggan', 'str'],
      ['hp', 'Nomor HP', 'phone'],
      ['jemput', 'Penjemputan', 'str'],
      ['tujuan', 'Tujuan', 'str'],
      ['armadaId', 'ID Armada', 'str'],
      ['sopirId', 'ID Sopir', 'str'],
      ['tarif', 'Total Tarif', 'num'],
      ['status', 'Status Perjalanan', 'str'],
      ['catatan', 'Catatan', 'str']
    ]
  },
  KEUANGAN: {
    prefix: 'TRX-', upper: false, idKey: 'id',
    cols: [
      ['id', 'ID Transaksi', 'str'],
      ['tanggal', 'Tanggal', 'date'],
      ['bookingId', 'ID Booking', 'str'],
      ['jenis', 'Jenis Transaksi', 'str'],
      ['kategori', 'Kategori', 'str'],
      ['keterangan', 'Keterangan', 'str'],
      ['nominal', 'Nominal', 'num'],
      ['metode', 'Metode Pembayaran', 'str'],
      ['admin', 'Admin', 'str']
    ]
  },
  ARMADA: {
    prefix: 'ARM-', upper: true, idKey: 'id',
    cols: [
      ['id', 'ID Armada', 'str'],
      ['nama', 'Nama Kendaraan', 'str'],
      ['jenis', 'Jenis Kendaraan', 'str'],
      ['nopol', 'Nomor Polisi', 'str'],
      ['kapasitas', 'Kapasitas', 'num'],
      ['status', 'Status', 'str'],
      ['catatan', 'Catatan', 'str']
    ]
  },
  SOPIR: {
    prefix: 'SPR-', upper: true, idKey: 'id',
    cols: [
      ['id', 'ID Sopir', 'str'],
      ['nama', 'Nama Sopir', 'str'],
      ['hp', 'Nomor HP', 'phone'],
      ['alamat', 'Alamat', 'str'],
      ['status', 'Status', 'str'],
      ['catatan', 'Catatan', 'str']
    ]
  },
  PELANGGAN: {
    prefix: 'PLG-', upper: false, idKey: 'id',
    cols: [
      ['id', 'ID Pelanggan', 'str'],
      ['nama', 'Nama Pelanggan', 'str'],
      ['hp', 'Nomor HP', 'phone'],
      ['alamat', 'Alamat', 'str'],
      ['catatan', 'Catatan', 'str']
    ]
  },
  ADMIN: {
    prefix: 'ADM-', upper: false, idKey: 'id',
    cols: [
      ['id', 'ID Admin', 'str'],
      ['nama', 'Nama Admin', 'str'],
      ['email', 'Email', 'str'],
      ['akses', 'Hak Akses', 'str'],
      ['status', 'Status', 'str'],
      ['pin', 'PIN Hash', 'str']
    ]
  },
  RIWAYAT: {
    prefix: 'LOG-', upper: false, idKey: 'id',
    cols: [
      ['id', 'ID Aktivitas', 'str'],
      ['waktu', 'Tanggal dan Jam', 'datetime'],
      ['admin', 'Admin', 'str'],
      ['aktivitas', 'Aktivitas', 'str'],
      ['detail', 'Detail', 'str']
    ]
  },
  PENGATURAN: {
    idKey: 'nama',
    cols: [
      ['nama', 'Nama Pengaturan', 'str'],
      ['nilai', 'Nilai', 'str']
    ]
  }
};

var NUM_FMT_ = {
  date: 'yyyy-mm-dd', time: 'HH:mm', phone: '@', num: '#,##0', datetime: 'yyyy-mm-dd hh:mm:ss'
};

var _ssCache = null;

function ss_() {
  if (_ssCache) return _ssCache;
  var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  var ss = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Spreadsheet belum terhubung. Buat script dari menu Ekstensi > Apps Script di dalam Google Sheet, atau isi Script Property SPREADSHEET_ID.');
  }
  _ssCache = ss;
  return ss;
}

function tz_() {
  return ss_().getSpreadsheetTimeZone() || 'Asia/Jakarta';
}

function sheet_(table) {
  var sh = ss_().getSheetByName(table);
  if (!sh) throw new Error('Sheet "' + table + '" tidak ditemukan. Jalankan menu TBS TRANS > Siapkan Database terlebih dulu.');
  return sh;
}

function norm_(s) {
  return String(s == null ? '' : s).trim().toLowerCase();
}

/** peta kunci -> index kolom (0-based) berdasarkan nama header */
function colMap_(sh, table) {
  var lc = Math.max(sh.getLastColumn(), 1);
  var head = sh.getRange(1, 1, 1, lc).getValues()[0].map(norm_);
  var map = {};
  SCHEMA[table].cols.forEach(function (c) {
    map[c[0]] = head.indexOf(norm_(c[1]));
  });
  return map;
}

function isDate_(v) {
  return Object.prototype.toString.call(v) === '[object Date]';
}

function normDate_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return s.slice(0, 10);
}

function normJam_(v) {
  var s = String(v == null ? '' : v).trim();
  if (!s) return '';
  var m = s.match(/(\d{1,2})[:.](\d{2})/);
  if (!m) return '';
  var h = Number(m[1]), mi = Number(m[2]);
  if (h > 23 || mi > 59) return '';
  return ('0' + h).slice(-2) + ':' + ('0' + mi).slice(-2);
}

function fromCell_(v, type) {
  switch (type) {
    case 'date':
      if (isDate_(v)) return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
      return normDate_(v);
    case 'time':
      if (isDate_(v)) return Utilities.formatDate(v, tz_(), 'HH:mm');
      if (typeof v === 'number') {
        var mins = Math.round((v % 1) * 1440) % 1440;
        return ('0' + Math.floor(mins / 60)).slice(-2) + ':' + ('0' + (mins % 60)).slice(-2);
      }
      return normJam_(v);
    case 'datetime':
      if (isDate_(v)) return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd HH:mm:ss');
      return String(v == null ? '' : v);
    case 'num':
      if (typeof v === 'number') return v;
      var n = parseFloat(String(v == null ? '' : v).replace(/[^\d.\-]/g, ''));
      return isNaN(n) ? 0 : n;
    default:
      return v == null ? '' : String(v).trim();
  }
}

function toCell_(v, type) {
  switch (type) {
    case 'date':
      v = normDate_(v);
      return v ? Utilities.parseDate(v, tz_(), 'yyyy-MM-dd') : '';
    case 'time':
      v = normJam_(v);
      if (!v) return '';
      var p = v.split(':');
      return (Number(p[0]) * 60 + Number(p[1])) / 1440;
    case 'datetime':
      return v ? new Date(v) : '';
    case 'num':
      return Number(v) || 0;
    default:
      return v == null ? '' : String(v);
  }
}

/** baca seluruh tabel -> array objek */
function readTable_(table) {
  var def = SCHEMA[table];
  var sh = sheet_(table);
  var lr = sh.getLastRow();
  if (lr < 2) return [];
  var lc = sh.getLastColumn();
  var map = colMap_(sh, table);
  var idIdx = map[def.idKey];
  var vals = sh.getRange(2, 1, lr - 1, lc).getValues();
  var out = [];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    if (idIdx < 0 || row[idIdx] === '' || row[idIdx] == null) continue;
    var o = {};
    for (var k = 0; k < def.cols.length; k++) {
      var c = def.cols[k];
      var ci = map[c[0]];
      o[c[0]] = ci >= 0 ? fromCell_(row[ci], c[2]) : (c[2] === 'num' ? 0 : '');
    }
    out.push(o);
  }
  return out;
}

function findRow_(sh, map, idKey, id) {
  var lr = sh.getLastRow();
  if (lr < 2 || map[idKey] < 0) return -1;
  var col = sh.getRange(2, map[idKey] + 1, lr - 1, 1).getValues();
  var target = String(id);
  for (var i = 0; i < col.length; i++) {
    if (String(col[i][0]).trim() === target) return i + 2;
  }
  return -1;
}

function putRow_(table, sh, rowNum, obj, map) {
  var def = SCHEMA[table];
  var lc = Math.max(sh.getLastColumn(), 1);
  if (rowNum > sh.getMaxRows()) sh.insertRowsAfter(sh.getMaxRows(), 50);
  var rg = sh.getRange(rowNum, 1, 1, lc);
  var arr = rg.getValues()[0];
  def.cols.forEach(function (c) {
    var i = map[c[0]];
    if (i < 0 || !Object.prototype.hasOwnProperty.call(obj, c[0])) return;
    var f = NUM_FMT_[c[2]];
    if (f) sh.getRange(rowNum, i + 1).setNumberFormat(f);
    arr[i] = toCell_(obj[c[0]], c[2]);
  });
  rg.setValues([arr]);
}

function newId_(table) {
  var def = SCHEMA[table];
  var u = Utilities.getUuid();
  return def.prefix + (def.upper ? u.toUpperCase() : u.toLowerCase());
}

function insert_(table, obj) {
  var def = SCHEMA[table];
  var sh = sheet_(table);
  var map = colMap_(sh, table);
  if (!obj[def.idKey]) obj[def.idKey] = newId_(table);
  putRow_(table, sh, sh.getLastRow() + 1, obj, map);
  return obj;
}

function update_(table, id, patch) {
  var def = SCHEMA[table];
  var sh = sheet_(table);
  var map = colMap_(sh, table);
  var row = findRow_(sh, map, def.idKey, id);
  if (row < 0) throw new Error('Data tidak ditemukan (mungkin sudah dihapus).');
  putRow_(table, sh, row, patch, map);
}

function remove_(table, id) {
  var def = SCHEMA[table];
  var sh = sheet_(table);
  var map = colMap_(sh, table);
  var row = findRow_(sh, map, def.idKey, id);
  if (row < 0) throw new Error('Data tidak ditemukan (mungkin sudah dihapus).');
  sh.deleteRow(row);
}

/** tulis catatan aktivitas ke sheet RIWAYAT (tidak boleh menggagalkan proses utama) */
function log_(user, aktivitas, detail) {
  try {
    insert_('RIWAYAT', {
      waktu: new Date(),
      admin: user && user.nama ? user.nama : '-',
      aktivitas: aktivitas,
      detail: detail || ''
    });
  } catch (e) { /* abaikan */ }
}
