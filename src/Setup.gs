/**
 * Setup.gs - menyiapkan / merapikan database (aman dijalankan berulang kali)
 *
 * - membuat sheet yang belum ada
 * - menambah header yang belum ada (mis. kolom "PIN Hash" di sheet ADMIN)
 * - memberi format kolom (tanggal, jam, nomor HP sebagai teks, rupiah)
 * - memasang dropdown status
 * - mengisi pengaturan bawaan
 * DATA YANG SUDAH ADA TIDAK DIUBAH.
 */

var DEFAULT_SETTINGS = {
  'Nama Aplikasi': 'TBS TRANS Management System',
  'Mata Uang': 'IDR',
  'Zona Waktu': 'Asia/Jakarta',
  'Warna Utama': '#512DA8',
  'Versi': APP_VERSION,
  'Nama Usaha': 'TBS TRANS',
  'Alamat Usaha': '',
  'Telepon Usaha': '',
  'Rekening Pembayaran': '',
  'Catatan Invoice': 'Terima kasih telah menggunakan jasa TBS TRANS. Selamat jalan dan sampai tujuan dengan selamat.'
};

var DROPDOWNS = {
  JADWAL: { status: ['Booking', 'Berjalan', 'Selesai', 'Batal'] },
  KEUANGAN: { jenis: ['Pemasukan', 'Pengeluaran'] },
  ARMADA: { status: ['Tersedia', 'Servis', 'Nonaktif'] },
  SOPIR: { status: ['Tersedia', 'Cuti', 'Nonaktif'] },
  ADMIN: { akses: ['Pemilik', 'Admin', 'Lihat Saja'], status: ['Aktif', 'Nonaktif'] }
};

function setupDatabase() {
  var ss = ss_();
  var color = (settingsMap_()['Warna Utama']) || '#512DA8';
  var report = [];

  Object.keys(SCHEMA).forEach(function (table) {
    var def = SCHEMA[table];
    var sh = ss.getSheetByName(table);
    if (!sh) { sh = ss.insertSheet(table); report.push('Sheet dibuat: ' + table); }

    // header yang belum ada
    var head = sh.getLastRow() >= 1 && sh.getLastColumn() >= 1
      ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(norm_) : [];
    def.cols.forEach(function (c) {
      if (head.indexOf(norm_(c[1])) < 0) {
        var col = (sh.getLastColumn() || 0) + 1;
        sh.getRange(1, col).setValue(c[1]);
        head.push(norm_(c[1]));
        report.push('Kolom ditambahkan: ' + table + ' > ' + c[1]);
      }
    });

    // gaya header
    var lc = sh.getLastColumn();
    sh.getRange(1, 1, 1, lc).setBackground(color).setFontColor('#ffffff').setFontWeight('bold');
    sh.setFrozenRows(1);

    // format kolom & dropdown
    var map = colMap_(sh, table);
    var rows = Math.max(sh.getMaxRows() - 1, 1);
    def.cols.forEach(function (c) {
      var i = map[c[0]];
      var fmt = NUM_FMT_[c[2]];
      if (i >= 0 && fmt) sh.getRange(2, i + 1, rows, 1).setNumberFormat(fmt);
    });
    var dd = DROPDOWNS[table] || {};
    Object.keys(dd).forEach(function (k) {
      var i = map[k];
      if (i < 0) return;
      var rule = SpreadsheetApp.newDataValidation().requireValueInList(dd[k], true).setAllowInvalid(true).build();
      sh.getRange(2, i + 1, rows, 1).setDataValidation(rule);
    });
  });

  // kolom PIN Hash disembunyikan
  var adm = ss.getSheetByName('ADMIN');
  var pinIdx = colMap_(adm, 'ADMIN').pin;
  if (pinIdx >= 0) adm.hideColumns(pinIdx + 1);

  // pengaturan bawaan (tidak menimpa nilai yang sudah ada)
  var cur = settingsMap_();
  Object.keys(DEFAULT_SETTINGS).forEach(function (k) {
    if (cur[k] === undefined) {
      insert_('PENGATURAN', { nama: k, nilai: DEFAULT_SETTINGS[k] });
      report.push('Pengaturan ditambahkan: ' + k);
    }
  });
  update_('PENGATURAN', 'Versi', { nilai: APP_VERSION });
  salt_();

  var msg = report.length ? report.join('\n') : 'Database sudah lengkap, tidak ada perubahan.';
  try { SpreadsheetApp.getActive().toast('Database siap dipakai.', 'TBS TRANS', 5); } catch (e) { /* bukan konteks sheet */ }
  Logger.log(msg);
  return msg;
}

/** Menu di Google Sheet */
function onOpen() {
  try {
    SpreadsheetApp.getUi().createMenu('TBS TRANS')
      .addItem('1. Siapkan / rapikan database', 'menuSetup_')
      .addItem('2. Reset PIN pengguna (lupa PIN)', 'menuResetPin_')
      .addToUi();
  } catch (e) { /* abaikan */ }
}

function menuSetup_() {
  var ui = SpreadsheetApp.getUi();
  var msg = setupDatabase();
  ui.alert('TBS TRANS', msg, ui.ButtonSet.OK);
}

/** Pemulihan bila Pemilik lupa PIN: dijalankan dari dalam Google Sheet oleh pemilik spreadsheet */
function menuResetPin_() {
  var ui = SpreadsheetApp.getUi();
  var e = ui.prompt('Reset PIN', 'Email pengguna yang lupa PIN:', ui.ButtonSet.OK_CANCEL);
  if (e.getSelectedButton() !== ui.Button.OK) return;
  var email = norm_(e.getResponseText());
  var a = readTable_('ADMIN').filter(function (x) { return norm_(x.email) === email; })[0];
  if (!a) { ui.alert('Email tidak ditemukan di sheet ADMIN.'); return; }
  var p = ui.prompt('Reset PIN', 'PIN baru untuk ' + a.nama + ' (min. 6 karakter):', ui.ButtonSet.OK_CANCEL);
  if (p.getSelectedButton() !== ui.Button.OK) return;
  var pin = p.getResponseText();
  if (String(pin).length < 6) { ui.alert('PIN minimal 6 karakter.'); return; }
  update_('ADMIN', a.id, { pin: hashPin_(pin), status: 'Aktif' });
  bumpSessions_();
  log_({ nama: 'Pemilik Sheet' }, 'Reset PIN', a.nama);
  ui.alert('PIN untuk ' + a.nama + ' berhasil diubah.');
}
