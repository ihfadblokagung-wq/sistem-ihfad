/**
 * Backend Sistem Informasi Santri IHFAD di Google Sheets (mendukung banyak pengguna).
 * Pasang di: Google Sheet > Extensions (Ekstensi) > Apps Script, lalu Deploy sebagai Web App.
 *
 * Tab "_data": satu baris per unit data -> [kunci, versi, waktu ubah, jumlah bagian, bagian 1, bagian 2, ...]
 * Setiap simpan membawa nomor versi. Jika versi tidak cocok (ada orang lain menyimpan lebih dulu),
 * server menolak dan mengirim data terbaru agar aplikasi menggabungkannya, sehingga data tidak saling menimpa.
 */

// GANTI dengan kunci rahasia buatan Anda sendiri (minimal 12 karakter, acak).
const KUNCI = 'GANTI-DENGAN-KUNCI-RAHASIA-ANDA';

const SHEET_DATA = '_data';
const UKURAN_CHUNK = 45000;   // batas aman per sel (maks Google Sheets 50.000 karakter)

// Tab "tampilan" yang mudah dibaca (hanya untuk dilihat; mengeditnya TIDAK mengubah data aplikasi)
const TAMPILAN = {
  pendaftar_local: 'Santri',
  absensi_local: 'Absensi Hari Ini',
  riwayat_absensi_local: 'Riwayat Absensi',
  pembimbing_local: 'Pembimbing',
  penguji_local: 'Penguji',
  nilai_evaluasi_local: 'Nilai Evaluasi'
};

function doGet(e) {
  const p = (e && e.parameter) || {};
  if (!p.aksi) return keluar_({ ok: true, pesan: 'Layanan IHFAD aktif.' });
  const salah = cekKunci_(p.kunci);
  if (salah) return keluar_(salah);
  const baris = bacaBaris_();
  if (p.aksi === 'versi') {
    const versi = {};
    baris.forEach(function (r) { versi[r.key] = r.ver; });
    return keluar_({ ok: true, versi: versi });
  }
  if (p.aksi === 'muat' || p.aksi === 'ambil') {
    const minta = p.aksi === 'ambil' ? String(p.keys || '').split(',') : null;
    const data = {}, versi = {};
    baris.forEach(function (r) {
      if (minta && minta.indexOf(r.key) < 0) return;
      versi[r.key] = r.ver;
      if (r.nilai !== null || minta) data[r.key] = r.nilai;
    });
    return keluar_({ ok: true, data: data, versi: versi });
  }
  return keluar_({ ok: false, pesan: 'Aksi tidak dikenal.' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); }
  catch (err) { return keluar_({ ok: false, pesan: 'Permintaan tidak valid.' }); }
  const salah = cekKunci_(req.kunci);
  if (salah) return keluar_(salah);
  if (req.aksi !== 'simpan' || !Array.isArray(req.items)) return keluar_({ ok: false, pesan: 'Aksi tidak dikenal.' });
  try { return keluar_({ ok: true, hasil: simpan_(req.items) }); }
  catch (err) { return keluar_({ ok: false, pesan: String(err && err.message || err) }); }
}

function cekKunci_(kunci) {
  if (KUNCI === 'GANTI-DENGAN-KUNCI-RAHASIA-ANDA') return { ok: false, pesan: 'KUNCI di Code.gs belum diganti.' };
  if (String(kunci || '') !== KUNCI) return { ok: false, kode: 'kunci', pesan: 'Kunci salah.' };
  return null;
}

function keluar_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function sheetData_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(SHEET_DATA);
  if (!sh) {
    sh = ss.insertSheet(SHEET_DATA);
    sh.getRange(1, 1, 1, 4).setValues([['kunci', 'versi', 'diubah', 'bagian']]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function gabungBagian_(row) {
  const n = Number(row[3]) || 0;
  if (!n) return null;
  let s = '';
  for (let i = 0; i < n; i++) s += String(row[4 + i] === undefined ? '' : row[4 + i]);
  return s;
}

function bacaBaris_() {
  const sh = sheetData_(), n = sh.getLastRow();
  if (n < 2) return [];
  const nilai = sh.getRange(2, 1, n - 1, Math.max(sh.getLastColumn(), 4)).getValues();
  return nilai.filter(function (r) { return r[0] !== ''; }).map(function (r) {
    return { key: String(r[0]), ver: Number(r[1]) || 0, nilai: gabungBagian_(r) };
  });
}

function simpan_(items) {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  const hasil = [], mirror = {};
  try {
    const sh = sheetData_(), n = sh.getLastRow();
    const idx = {};
    let akhir = Math.max(n, 1);
    if (n >= 2) sh.getRange(2, 1, n - 1, 2).getValues().forEach(function (r, i) { idx[r[0]] = { baris: i + 2, ver: Number(r[1]) || 0 }; });

    items.forEach(function (it) {
      const cur = idx[it.key], curVer = cur ? cur.ver : 0;
      if ((Number(it.ver) || 0) !== curVer) {   // versi tidak cocok: ada yang menyimpan lebih dulu
        const baris = cur ? sh.getRange(cur.baris, 1, 1, sh.getLastColumn()).getValues()[0] : null;
        hasil.push({ key: it.key, ok: false, konflik: true, ver: curVer, nilai: baris ? gabungBagian_(baris) : null });
        return;
      }
      const s = it.nilai === null || it.nilai === undefined ? '' : String(it.nilai);
      const jml = it.nilai === null || it.nilai === undefined ? 0 : Math.max(1, Math.ceil(s.length / UKURAN_CHUNK));
      const lama = cur ? Number(sh.getRange(cur.baris, 4).getValue()) || 0 : 0;
      const row = [it.key, curVer + 1, new Date().toISOString(), jml];
      for (let i = 0; i < Math.max(jml, lama); i++) row.push(i < jml ? s.substr(i * UKURAN_CHUNK, UKURAN_CHUNK) : '');
      const r = cur ? cur.baris : ++akhir;
      if (!cur) idx[it.key] = { baris: r, ver: curVer + 1 };
      if (sh.getMaxRows() < r) sh.insertRowsAfter(sh.getMaxRows(), r - sh.getMaxRows());
      if (sh.getMaxColumns() < row.length) sh.insertColumnsAfter(sh.getMaxColumns(), row.length - sh.getMaxColumns());
      const rg = sh.getRange(r, 1, 1, row.length);
      rg.setNumberFormat('@');
      rg.setValues([row]);
      hasil.push({ key: it.key, ok: true, ver: curVer + 1 });
      mirror[String(it.key).split('#')[0]] = true;
    });
  } finally {
    lock.releaseLock();
  }
  const cache = CacheService.getScriptCache();
  Object.keys(mirror).forEach(function (k) {
    if (!TAMPILAN[k] || cache.get('m_' + k)) return;      // tab tampilan diperbarui paling cepat tiap 20 detik per jenis data
    cache.put('m_' + k, '1', 20);
    try { cerminkan_(k); } catch (e) { }
  });
  return hasil;
}

// Menulis data bentuk daftar (array of object) menjadi tabel yang mudah dibaca
function cerminkan_(kunci) {
  let arr = [];
  bacaBaris_().forEach(function (r) {
    if (String(r.key).split('#')[0] !== kunci || r.nilai === null) return;
    try { const a = JSON.parse(r.nilai); if (Array.isArray(a)) arr = arr.concat(a); } catch (e) { }
  });
  if (arr.length && (typeof arr[0] !== 'object' || arr[0] === null || Array.isArray(arr[0]))) return;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = ss.getSheetByName(TAMPILAN[kunci]) || ss.insertSheet(TAMPILAN[kunci]);
  sh.clear();
  if (!arr.length) return;
  const kolom = [];
  arr.forEach(function (o) { Object.keys(o).forEach(function (k) { if (kolom.indexOf(k) < 0) kolom.push(k); }); });
  const isi = [kolom].concat(arr.map(function (o) {
    return kolom.map(function (k) {
      const v = o[k];
      if (v === undefined || v === null) return '';
      return typeof v === 'object' ? JSON.stringify(v) : String(v);
    });
  }));
  const r = sh.getRange(1, 1, isi.length, kolom.length);
  r.setNumberFormat('@');
  r.setValues(isi);
  sh.getRange(1, 1, 1, kolom.length).setFontWeight('bold');
  sh.setFrozenRows(1);
}

// Jalankan manual (Run) bila ingin menyegarkan semua tab tampilan sekarang juga
function sinkronTampilan() {
  Object.keys(TAMPILAN).forEach(function (k) { cerminkan_(k); });
}

/**
 * DARURAT: menghapus semua akun pengguna (dan kode pemulihan) dari Sheet, data santri dll. TIDAK terhapus.
 * Cara pakai: pilih fungsi "resetPengguna" di bagian atas editor Apps Script, klik Jalankan (Run).
 * Setelah itu buka aplikasi lagi (muat ulang), maka form "Buat Akun Admin" muncul kembali.
 */
function resetPengguna() {
  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sh = sheetData_(), n = sh.getLastRow();
    let jml = 0;
    if (n >= 2) {
      const nilai = sh.getRange(2, 1, n - 1, 4).getValues();
      const waktu = new Date().toISOString();
      const lebar = sh.getLastColumn();
      nilai.forEach(function (r, i) {
        if (r[0] !== 'user_local' && r[0] !== 'pemulihan_local') return;
        const baris = sh.getRange(i + 2, 1, 1, 4);
        baris.setNumberFormat('@');
        baris.setValues([[r[0], (Number(r[1]) || 0) + 1, waktu, 0]]);
        if (lebar > 4) sh.getRange(i + 2, 5, 1, lebar - 4).clearContent();
        jml++;
      });
    }
    Logger.log('Selesai. Data akun yang direset: ' + jml + '. Muat ulang aplikasi untuk membuat Admin baru.');
  } finally {
    lock.releaseLock();
  }
}
