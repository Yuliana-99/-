# Oleona Finance Tracking

Admin panel **Aplikasi Manajemen Keuangan (Finance Tracking)** untuk mata kuliah Pemrograman Web 2 (Client-Side Programming). Dibangun dengan HTML5, CSS3 vanilla, JavaScript vanilla, dan Chart.js. Tidak ada backend: data contoh disimpan di `localStorage` browser.

Tema visual: **Glassmorphism** luminous dark, mengikuti rancangan di Figma dan Stitch (tautan ada di `docs/perancangan.md`).

## Cara menjalankan

Pilih salah satu. Semua path di proyek ini relatif, jadi aman di root domain, subpath Laragon, GitHub Pages, dan Vercel.

```bash
# Server lokal sederhana (Python)
python -m http.server 8000
# lalu buka http://localhost:8000/
```

Atau dengan Laragon: nyalakan Apache, taruh folder ini di `www`, lalu buka `http://localhost/<nama-folder>/`.

Akun demo untuk login:

- Email: `admin@oleona.id`
- Kata sandi: `admin123`

Ada tombol "Isi akun demo" pada halaman login untuk presentasi.

## Yang bisa didemokan

1. Login dan logout (sesi contoh di localStorage).
2. Dashboard: saldo, pemasukan, pengeluaran, surplus bulan berjalan, grafik Chart.js arus kas per bulan dan pengeluaran per kategori, snapshot pagu, transaksi terakhir.
3. Data master: cari, filter tipe dan kategori, detail (modal), ubah (form), hapus (modal konfirmasi custom).
4. Form tambah dan ubah transaksi dengan validasi JavaScript per field.
5. Laporan: rekap per kategori dan per bulan, grafik, unduh CSV, cetak dengan print stylesheet.
6. Kategori, anggaran, dan target finansial dengan modal ubah pagu, setoran cepat, dan simulasi slider.
7. Pengaturan: profil, mata uang tampilan (IDR/USD/SGD), ambang peringatan pagu, unduh cadangan JSON, reset data contoh.
8. Toggle sidebar: ciutkan ke ikon di desktop, drawer di mobile.

## Struktur folder

```text
index.html              Login admin
layout.html             Template induk Milestone 2
docs/perancangan.md     Milestone 1 (menu, user flow, ER-D Mermaid, design system, link Stitch/Figma)
assets/css/style.css    Design token dan semua komponen
assets/js/seed.js       Data contoh (satu sumber kebenaran)
assets/js/app.js        Store bersama: localStorage, hitungan, modal, toast, sidebar
assets/js/*.js          Logika per halaman
assets/img/             Logo, favicon SVG, dan avatar profil
pages/                  Dashboard, data master, form, laporan, kategori, anggaran, target, pengaturan
```

## Tes otomatis

Tes ujung ke ujung memakai Playwright (Python) dan tidak wajib untuk menjalankan aplikasi. Tes ini memeriksa login, hitungan dashboard, CRUD transaksi, modal, dan tampilan mobile 390px, lalu memperbarui screenshot di `docs/img/`.

```bash
pip install playwright
python -m playwright install chromium
python tests/e2e_playwright.py
```

## Deploy

Unggah seluruh isi folder ini ke GitHub, lalu impor ke Vercel tanpa build step. File statis langsung dilayani. Koneksi internet diperlukan hanya untuk font Inter dan Chart.js; tanpa internet, halaman, seluruh hitungan, dan grafik cadangan tetap berfungsi.
