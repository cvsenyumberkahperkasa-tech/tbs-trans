/**
 * Services.gs - logika bisnis: booking, keuangan, master data, admin, pengaturan
 * Setiap fungsi menerima (payload, user) dan mengembalikan objek hasil.
 * Gunakan throw new Error('pesan') untuk pesan kesalahan yang tampil ke pengguna.
 */

var STATUS_TRIP = ['Booking', 'Berjalan', 'Selesai', 'Batal'];
var AKSES = ['Pemilik', 'Admin', 'Lihat Saja'];

function str_(v) { return v == null ? '' : String(v).trim(); }
function num_(v) { var n = Number(v); return isNaN(n) ? 0 : n; }
function today_() { return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'); }

function strip_(rows, keys) {
  return rows.map(function (r) {
    var o = {};
    Object.keys(r).forEach(function (k) { if (keys.indexOf(k) < 0) o[k] = r[k]; });
    return o;
  });
}

/** kembalikan tabel-tabel yang berubah supaya klien bisa memperbarui tampilan */
function tables_(names) {
  var out = {};
  names.forEach(function (n) {
    switch (n) {
      case 'JADWAL': out.jadwal = readTable_('JADWAL'); break;
      case 'KEUANGAN': out.keuangan = readTable_('KEUANGAN'); break;
      case 'ARMADA': out.armada = readTable_('ARMADA'); break;
      case 'SOPIR': out.sopir = readTable_('SOPIR'); break;
      case 'PELANGGAN': out.pelanggan = readTable_('PELANGGAN'); break;
      case 'ADMIN':
        out.admins = readTable_('ADMIN').map(function (a) {
          return { id: a.id, nama: a.nama, email: a.email, akses: a.akses, status: a.status, hasPin: !!a.pin };
        });
        break;
      case 'RIWAYAT':
        out.riwayat = readTable_('RIWAYAT').slice(-300).reverse();
        break;
    }
  });
  return out;
}

/* ================= PENGATURAN ================= */

function settingsMap_() {
  var m = {};
  try {
    readTable_('PENGATURAN').forEach(function (r) { m[r.nama] = r.nilai; });
  } catch (e) { /* sheet belum ada */ }
  return m;
}

function pengaturanSave_(p, user) {
  var allowed = ['Nama Usaha', 'Alamat Usaha', 'Telepon Usaha', 'Rekening Pembayaran', 'Catatan Invoice', 'Warna Utama'];
  var data = p.values || {};
  if (data['Warna Utama'] && !/^#[0-9a-fA-F]{6}$/.test(data['Warna Utama'])) {
    throw new Error('Format warna harus seperti #512DA8.');
  }
  var sh = sheet_('PENGATURAN');
  var map = colMap_(sh, 'PENGATURAN');
  allowed.forEach(function (k) {
    if (!Object.prototype.hasOwnProperty.call(data, k)) return;
    var val = str_(data[k]);
    if (findRow_(sh, map, 'nama', k) > 0) update_('PENGATURAN', k, { nilai: val });
    else insert_('PENGATURAN', { nama: k, nilai: val });
  });
  log_(user, 'Ubah Pengaturan', Object.keys(data).join(', '));
  return { settings: settingsMap_() };
}

/* ================= BOOTSTRAP ================= */

function bootstrap_(p, user) {
  var names = ['JADWAL', 'KEUANGAN', 'ARMADA', 'SOPIR', 'PELANGGAN'];
  if (user.akses === 'Pemilik') names.push('ADMIN', 'RIWAYAT');
  var out = tables_(names);
  out.user = user;
  out.settings = settingsMap_();
  out.serverDate = today_();
  return out;
}

/* ================= BOOKING / JADWAL ================= */

function bookingConflicts_(b, all) {
  if (b.status === 'Batal') return [];
  var msgs = [];
  all.forEach(function (o) {
    if (o.id === b.id || o.status === 'Batal') return;
    var oEnd = o.tglKembali || o.tglBerangkat;
    if (!(o.tglBerangkat <= b.tglKembali && b.tglBerangkat <= oEnd)) return;
    var info = ' (' + o.pelanggan + ', ' + o.tglBerangkat + (oEnd !== o.tglBerangkat ? ' s/d ' + oEnd : '') + ')';
    if (b.armadaId && o.armadaId === b.armadaId) msgs.push('Armada sudah terpakai' + info);
    if (b.sopirId && o.sopirId === b.sopirId) msgs.push('Sopir sudah bertugas' + info);
  });
  return msgs;
}

function upsertPelangganFromBooking_(b) {
  var nama = norm_(b.pelanggan);
  var list = readTable_('PELANGGAN');
  var found = list.filter(function (x) { return norm_(x.nama) === nama; })[0];
  if (!found) {
    insert_('PELANGGAN', { nama: b.pelanggan, hp: b.hp, alamat: '', catatan: '' });
  } else if (!found.hp && b.hp) {
    update_('PELANGGAN', found.id, { hp: b.hp });
  }
}

function jadwalSave_(p, user) {
  var r = p.record || {};
  var b = {
    id: str_(r.id),
    tglBerangkat: normDate_(r.tglBerangkat),
    jam: normJam_(r.jam),
    tglKembali: normDate_(r.tglKembali),
    pelanggan: str_(r.pelanggan),
    hp: str_(r.hp),
    jemput: str_(r.jemput),
    tujuan: str_(r.tujuan),
    armadaId: str_(r.armadaId),
    sopirId: str_(r.sopirId),
    tarif: num_(r.tarif),
    status: str_(r.status) || 'Booking',
    catatan: str_(r.catatan)
  };
  if (!b.pelanggan) throw new Error('Nama pelanggan wajib diisi.');
  if (!b.tglBerangkat) throw new Error('Tanggal berangkat wajib diisi.');
  if (!b.tujuan) throw new Error('Tujuan wajib diisi.');
  if (!b.tglKembali) b.tglKembali = b.tglBerangkat;
  if (b.tglKembali < b.tglBerangkat) throw new Error('Tanggal kembali tidak boleh sebelum tanggal berangkat.');
  if (STATUS_TRIP.indexOf(b.status) < 0) throw new Error('Status perjalanan tidak valid.');
  if (b.tarif < 0) throw new Error('Total tarif tidak boleh negatif.');

  var all = readTable_('JADWAL');
  if (!p.force) {
    var c = bookingConflicts_(b, all);
    if (c.length) return { conflict: true, message: c.slice(0, 4).join('\n') + (c.length > 4 ? '\n…dan ' + (c.length - 4) + ' bentrok lainnya' : '') };
  }

  var touched = ['JADWAL'];
  if (b.id) {
    if (!all.some(function (x) { return x.id === b.id; })) throw new Error('Booking tidak ditemukan.');
    update_('JADWAL', b.id, b);
    log_(user, 'Ubah Booking', b.pelanggan + ' - ' + b.tujuan + ' (' + b.tglBerangkat + ')');
  } else {
    delete b.id;
    insert_('JADWAL', b);
    log_(user, 'Tambah Booking', b.pelanggan + ' - ' + b.tujuan + ' (' + b.tglBerangkat + ')');
    var bayar = p.bayar;
    if (bayar && num_(bayar.nominal) > 0) {
      insert_('KEUANGAN', {
        tanggal: today_(), bookingId: b.id, jenis: 'Pemasukan',
        kategori: num_(bayar.nominal) >= b.tarif && b.tarif > 0 ? 'Pelunasan' : 'DP',
        keterangan: 'Pembayaran awal - ' + b.pelanggan,
        nominal: num_(bayar.nominal), metode: str_(bayar.metode) || 'Tunai', admin: user.nama
      });
      touched.push('KEUANGAN');
    }
  }
  upsertPelangganFromBooking_(b);
  touched.push('PELANGGAN');
  var res = tables_(touched);
  res.savedId = b.id;
  return res;
}

function jadwalStatus_(p, user) {
  var status = str_(p.status);
  if (STATUS_TRIP.indexOf(status) < 0) throw new Error('Status perjalanan tidak valid.');
  var b = readTable_('JADWAL').filter(function (x) { return x.id === p.id; })[0];
  if (!b) throw new Error('Booking tidak ditemukan.');
  update_('JADWAL', b.id, { status: status });
  log_(user, 'Ubah Status Booking', b.pelanggan + ': ' + b.status + ' -> ' + status);
  return tables_(['JADWAL']);
}

function jadwalDelete_(p, user) {
  var b = readTable_('JADWAL').filter(function (x) { return x.id === p.id; })[0];
  if (!b) throw new Error('Booking tidak ditemukan.');
  var trx = readTable_('KEUANGAN').filter(function (t) { return t.bookingId === b.id; });
  if (trx.length) {
    throw new Error('Booking ini sudah punya ' + trx.length + ' transaksi keuangan. Ubah statusnya menjadi "Batal", atau hapus transaksinya terlebih dulu.');
  }
  remove_('JADWAL', b.id);
  log_(user, 'Hapus Booking', b.pelanggan + ' - ' + b.tujuan + ' (' + b.tglBerangkat + ')');
  return tables_(['JADWAL']);
}

/* ================= KEUANGAN ================= */

function keuanganSave_(p, user) {
  var r = p.record || {};
  var t = {
    id: str_(r.id),
    tanggal: normDate_(r.tanggal),
    bookingId: str_(r.bookingId),
    jenis: str_(r.jenis),
    kategori: str_(r.kategori),
    keterangan: str_(r.keterangan),
    nominal: num_(r.nominal),
    metode: str_(r.metode) || 'Tunai'
  };
  if (!t.tanggal) throw new Error('Tanggal wajib diisi.');
  if (t.jenis !== 'Pemasukan' && t.jenis !== 'Pengeluaran') throw new Error('Jenis transaksi harus Pemasukan atau Pengeluaran.');
  if (!t.kategori) throw new Error('Kategori wajib diisi.');
  if (!(t.nominal > 0)) throw new Error('Nominal harus lebih dari 0.');
  if (t.bookingId && !readTable_('JADWAL').some(function (x) { return x.id === t.bookingId; })) {
    throw new Error('Booking yang dipilih tidak ditemukan.');
  }
  var label = t.jenis + ' ' + t.kategori + ' Rp' + t.nominal;
  if (t.id) {
    update_('KEUANGAN', t.id, t);
    log_(user, 'Ubah Transaksi', label);
  } else {
    delete t.id;
    t.admin = user.nama;
    insert_('KEUANGAN', t);
    log_(user, 'Tambah Transaksi', label);
  }
  return tables_(['KEUANGAN']);
}

function keuanganDelete_(p, user) {
  var t = readTable_('KEUANGAN').filter(function (x) { return x.id === p.id; })[0];
  if (!t) throw new Error('Transaksi tidak ditemukan.');
  remove_('KEUANGAN', t.id);
  log_(user, 'Hapus Transaksi', t.jenis + ' ' + t.kategori + ' Rp' + t.nominal + ' (' + t.tanggal + ')');
  return tables_(['KEUANGAN']);
}

/* ================= MASTER: ARMADA, SOPIR, PELANGGAN ================= */

var MASTER = {
  ARMADA: { label: 'Armada', required: [['nama', 'Nama kendaraan'], ['nopol', 'Nomor polisi']], statuses: ['Tersedia', 'Servis', 'Nonaktif'], refKey: 'armadaId' },
  SOPIR: { label: 'Sopir', required: [['nama', 'Nama sopir']], statuses: ['Tersedia', 'Cuti', 'Nonaktif'], refKey: 'sopirId' },
  PELANGGAN: { label: 'Pelanggan', required: [['nama', 'Nama pelanggan']], statuses: null, refKey: null }
};

function masterSave_(p, user) {
  var table = String(p.table || '').toUpperCase();
  var cfg = MASTER[table];
  if (!cfg) throw new Error('Tabel tidak dikenal.');
  var r = p.record || {};
  var o = {};
  SCHEMA[table].cols.forEach(function (c) {
    if (c[0] === 'id') return;
    o[c[0]] = c[2] === 'num' ? num_(r[c[0]]) : str_(r[c[0]]);
  });
  cfg.required.forEach(function (f) {
    if (!o[f[0]]) throw new Error(f[1] + ' wajib diisi.');
  });
  if (cfg.statuses) {
    if (!o.status) o.status = 'Tersedia';
    if (cfg.statuses.indexOf(o.status) < 0) throw new Error('Status tidak valid.');
  }
  var id = str_(r.id);
  var list = readTable_(table);
  var key = table === 'ARMADA' ? 'nopol' : 'nama';
  var dup = list.filter(function (x) { return x.id !== id && norm_(x[key]) === norm_(o[key]); })[0];
  if (dup) throw new Error(table === 'ARMADA' ? 'Nomor polisi sudah terdaftar.' : cfg.label + ' dengan nama yang sama sudah ada.');

  var touched = [table];
  if (id) {
    var old = list.filter(function (x) { return x.id === id; })[0];
    if (!old) throw new Error('Data tidak ditemukan.');
    update_(table, id, o);
    // nama pelanggan tersimpan sebagai teks di JADWAL -> ikut diperbarui
    if (table === 'PELANGGAN' && norm_(old.nama) !== norm_(o.nama)) {
      readTable_('JADWAL').forEach(function (b) {
        if (norm_(b.pelanggan) === norm_(old.nama)) update_('JADWAL', b.id, { pelanggan: o.nama });
      });
      touched.push('JADWAL');
    }
    log_(user, 'Ubah ' + cfg.label, o.nama);
  } else {
    insert_(table, o);
    log_(user, 'Tambah ' + cfg.label, o.nama);
  }
  return tables_(touched);
}

function masterDelete_(p, user) {
  var table = String(p.table || '').toUpperCase();
  var cfg = MASTER[table];
  if (!cfg) throw new Error('Tabel tidak dikenal.');
  var row = readTable_(table).filter(function (x) { return x.id === p.id; })[0];
  if (!row) throw new Error('Data tidak ditemukan.');
  if (cfg.refKey) {
    var used = readTable_('JADWAL').filter(function (b) { return b[cfg.refKey] === row.id; }).length;
    if (used) throw new Error(cfg.label + ' ini dipakai di ' + used + ' booking. Ubah statusnya menjadi "Nonaktif" saja agar riwayat tetap utuh.');
  }
  remove_(table, row.id);
  log_(user, 'Hapus ' + cfg.label, row.nama);
  return tables_([table]);
}

/* ================= ADMIN ================= */

function adminSave_(p, user) {
  var r = p.record || {};
  var a = {
    nama: str_(r.nama), email: norm_(r.email),
    akses: str_(r.akses), status: str_(r.status) || 'Aktif'
  };
  if (!a.nama) throw new Error('Nama wajib diisi.');
  validEmail_(a.email);
  if (AKSES.indexOf(a.akses) < 0) throw new Error('Hak akses tidak valid.');
  if (a.status !== 'Aktif' && a.status !== 'Nonaktif') throw new Error('Status tidak valid.');
  var id = str_(r.id);
  var all = readTable_('ADMIN');
  if (all.some(function (x) { return x.id !== id && norm_(x.email) === a.email; })) throw new Error('Email sudah terdaftar.');

  var owners = all.filter(function (x) { return x.id !== id && x.akses === 'Pemilik' && norm_(x.status) !== 'nonaktif'; });
  if (id) {
    if (!owners.length && (a.akses !== 'Pemilik' || a.status !== 'Aktif')) {
      throw new Error('Harus ada minimal satu Pemilik yang aktif.');
    }
    if (r.pin) { validPin_(r.pin); a.pin = hashPin_(r.pin); }
    update_('ADMIN', id, a);
    log_(user, 'Ubah Pengguna', a.nama + ' (' + a.akses + ')');
  } else {
    validPin_(r.pin);
    a.pin = hashPin_(r.pin);
    insert_('ADMIN', a);
    log_(user, 'Tambah Pengguna', a.nama + ' (' + a.akses + ')');
  }
  return afterAdminChange_(user);
}

function adminDelete_(p, user) {
  if (p.id === user.id) throw new Error('Anda tidak dapat menghapus akun yang sedang dipakai.');
  var all = readTable_('ADMIN');
  var a = all.filter(function (x) { return x.id === p.id; })[0];
  if (!a) throw new Error('Pengguna tidak ditemukan.');
  remove_('ADMIN', a.id);
  log_(user, 'Hapus Pengguna', a.nama);
  return afterAdminChange_(user);
}

/** batalkan semua sesi lama (hak akses mungkin berubah), lalu terbitkan sesi baru untuk pengguna yang sedang bekerja */
function afterAdminChange_(user) {
  bumpSessions_();
  var res = tables_(['ADMIN']);
  var me = readTable_('ADMIN').filter(function (x) { return x.id === user.id && norm_(x.status) !== 'nonaktif'; })[0];
  if (me) { res.token = startSession_(me); res.user = publicUser_(me); }
  return res;
}
