# Panduan: Data di Google Sheets, Tampilan di GitHub

Aplikasi (`index.html`) dihosting gratis di **GitHub Pages**. Datanya disimpan di **Google Sheets** lewat **Google Apps Script**.

## A. Siapkan Google Sheets (±5 menit)

1. Buat Google Sheet baru, misalnya "Data Santri IHFAD".
2. Menu **Ekstensi > Apps Script**. Hapus isi bawaan, lalu tempel seluruh isi `Code.gs`.
3. Ganti nilai `KUNCI` di baris atas dengan kunci rahasia buatan Anda (acak, minimal 12 karakter). Catat kunci ini.
4. Klik **Deploy > Deployment baru > jenis: Aplikasi web**.
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
5. Klik **Deploy**, setujui izin akses Google, lalu **salin URL aplikasi web** (berakhiran `/exec`).

> Setiap kali Anda mengubah `Code.gs`, buka **Deploy > Kelola deployment > ikon pensil > Versi baru > Deploy**. URL tetap sama.

## B. Pasang tampilan di GitHub

1. Buat repository baru di GitHub (misalnya `santri-ihfad`).
2. Buka `config.js`, lalu isi `urlSheet` dengan URL dari langkah A.5. Isi `kunci` hanya jika Anda tidak ingin mengetik kunci di tiap perangkat (lihat catatan keamanan di bawah).
3. Unggah `index.html` dan `config.js` ke repository (**Add file > Upload files**), lalu commit.
4. Buka **Settings > Pages**. Pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu Save.
5. Tunggu 1-2 menit. Alamat aplikasi muncul di halaman Pages: `https://NAMA.github.io/santri-ihfad/`.

## C. Pertama kali dipakai

1. Buka alamat GitHub Pages. Jika `kunci` di `config.js` dikosongkan, layar pertama meminta **kunci sinkronisasi** (nilai `KUNCI` tadi). Kunci yang diketik disimpan di perangkat itu saja, tidak ikut ke GitHub.
2. Karena Sheet masih kosong, form **Buat Akun Admin** muncul. Daftar, lalu simpan Kode Pemulihan.
3. Mulai dipakai. Setiap perubahan otomatis disimpan ke Sheet (indikator di pojok kiri bawah: "Tersimpan di Sheet ✓").
4. Di perangkat lain, cukup buka alamat yang sama dan ketik kunci sekali.

## Pasang sebagai aplikasi (PWA)

Aplikasi sudah siap dipasang di HP, tablet, dan komputer tanpa toko aplikasi. Unggah **semua file** ke GitHub: `index.html`, `config.js`, `manifest.webmanifest`, `sw.js`, dan folder `icons/`. Alamat harus HTTPS (GitHub Pages sudah HTTPS).

- **Android (Chrome):** buka alamat aplikasi, lalu ketuk ikon **Pasang** di bilah atas aplikasi atau menu Chrome > **Instal aplikasi**.
- **iPhone / iPad (Safari):** ketuk **Bagikan** > **Tambah ke Layar Utama**.
- **Windows / Mac (Chrome atau Edge):** klik ikon pasang di kanan kolom alamat, atau ikon **Pasang** di bilah atas aplikasi.

Setelah terpasang, aplikasi terbuka layar penuh dengan ikon IHFAD sendiri. File aplikasi disimpan di perangkat sehingga cepat dibuka, bahkan saat internet putus.

- **Tanpa internet:** tampilan aplikasi tetap terbuka, tetapi data diambil dari Google Sheets. Jika gagal terhubung, layar memberi pilihan **Coba lagi** atau **Buka mode lokal**. Mode lokal tidak menyimpan ke Sheet, jadi pakai hanya untuk melihat data.
- **Memperbarui aplikasi:** setelah Anda mengubah `index.html` atau `config.js`, ubah juga angka versi di baris `const VERSI = 'ihfad-v1';` pada `sw.js` (misalnya menjadi `ihfad-v2`), lalu unggah. Perangkat akan memuat versi baru saat aplikasi dibuka kembali.
- **Data Google Sheets tidak disimpan oleh service worker.** Permintaan simpan dan ambil data selalu langsung ke Google.

## Cara banyak pengguna tetap sinkron

- Data disimpan per unit dengan nomor versi (riwayat presensi dipecah per bulan). Setiap simpan membawa versi terakhir yang diketahui.
- Jika orang lain sudah menyimpan lebih dulu, perubahan Anda **digabung per baris** (per santri, per presensi, per nilai), lalu dikirim ulang. Tidak ada yang saling menimpa. Dua orang yang mengisi presensi kelompok berbeda tidak akan saling menghapus.
- Aplikasi mengambil perubahan orang lain otomatis tiap 20 detik dan saat tab dibuka kembali. Pembaruan ditunda selama jendela isian terbuka atau Anda sedang mengetik, supaya isian tidak hilang atau mengenai data yang salah.
- Perubahan yang belum terkirim (misalnya koneksi putus) tercatat di perangkat dan dikirim ulang saat aplikasi dibuka lagi, digabung dengan data di Sheet.
- Indikator kiri bawah: "Menyimpan...", "Tersimpan di Sheet ✓", atau "Gagal menyimpan" (otomatis dicoba lagi tiap 10 detik).

## Jika form "Buat Akun Admin" tidak muncul / lupa akun

Form Buat Akun Admin hanya muncul saat **belum ada akun sama sekali**. Jika yang tampil langsung form Masuk, berarti sudah ada akun yang tersimpan (misalnya dari percobaan sebelumnya).

1. Lihat indikator kiri bawah: **"Tersambung ke Google Sheets ✓"** berarti terhubung. **"Mode lokal"** berarti `urlSheet` di `config.js` belum diisi, dan akun yang ada hanya tersimpan di browser itu.
2. Buka tab `_data` di Google Sheet. Jika ada baris `user_local`, akun sudah ada. Username bisa Anda baca di isi baris itu (password tersimpan terenkripsi dan tidak terbaca).
3. Jika lupa password, pakai **Lupa password** di layar Masuk dengan Kode Pemulihan yang diberikan saat akun dibuat.
4. Untuk mengulang dari awal tanpa menghapus data santri: di Apps Script pilih fungsi **`resetPengguna`**, klik **Jalankan**, lalu muat ulang aplikasi. Form Buat Akun Admin muncul kembali. Jika masih memakai mode lokal, hapus juga data situs di browser (Pengaturan browser > Data situs) atau buka lewat jendela penyamaran.

Keamanan: sebelum akun Admin pertama dibuat, siapa pun yang membuka alamat aplikasi dan mengetik kunci sinkronisasi bisa membuatnya. Buat akun Admin Anda segera setelah aplikasi online.

Soal nama file: di Apps Script nama file hanya label (bawaannya `Code.gs`). Yang penting isinya sudah ditempel dan di-**Deploy** sebagai Aplikasi web dengan versi terbaru. Nama `Code.gs`, `Kode.gs`, atau yang lain sama saja.

## Isi Google Sheet

- Tab `_data`: penyimpanan utama yang dibaca aplikasi. **Jangan diedit atau dihapus.**
- Tab `Santri`, `Riwayat Absensi`, `Pembimbing`, dan lainnya: salinan yang mudah dibaca. Mengubahnya **tidak** mengubah data di aplikasi. Salinan diperbarui paling cepat tiap 20 detik per jenis data. Untuk menyegarkan semuanya, jalankan fungsi `sinkronTampilan` di Apps Script.

## Hal yang perlu diperhatikan

- **Memperbarui Code.gs:** karena format penyimpanan berubah, gunakan Sheet baru atau hapus tab `_data` lama sebelum memakai versi ini. Tempel `Code.gs` terbaru, lalu **Deploy > Kelola deployment > Versi baru**. Unggah juga `index.html` terbaru.
- **Data yang sama diubah bersamaan:** jika dua orang mengubah kolom yang sama dari satu santri pada waktu yang hampir bersamaan, yang menyimpan belakangan yang dipakai. Kolom yang berbeda digabung. Nilai evaluasi digabung per poin nilai.
- **Penghapusan:** data yang dihapus satu orang akan ikut terhapus di perangkat lain, kecuali orang lain mengubahnya pada saat yang sama. Dalam kasus itu, versi yang diubah dipertahankan.
- **Batas Google Apps Script:** akun gratis punya batas waktu eksekusi harian dan jumlah eksekusi bersamaan. Penggunaan sekitar 5-10 orang aktif umumnya aman, tetapi cek angka terbarunya di dokumentasi Google. Jika pengguna bersamaan lebih banyak, pertimbangkan database seperti Supabase atau Firebase.
- **Keamanan:** `config.js` ikut terbit di GitHub Pages dan bisa dibuka siapa saja yang tahu alamatnya. Jika `kunci` diisi di sana, siapa pun yang membuka file itu bisa membaca dan mengubah seluruh data Sheet. Sebaiknya biarkan `kunci` kosong dan ketik di tiap perangkat. Pembatasan per pondok dan role hanya berlaku di tampilan, dan semua pengguna memakai satu kunci yang sama.
- **Mode lokal:** jika `urlSheet` kosong atau Anda memilih "Buka mode lokal" saat gagal terhubung, aplikasi tetap jalan tetapi data hanya di browser dan tidak masuk ke Sheet (ada penanda kuning di pojok).
