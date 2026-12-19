# Perancangan Sistem: Aplikasi Manajemen Keuangan (Finance Tracking)

Dokumen ini adalah output **Milestone 1** untuk mata kuliah Pemrograman Web 2 (Client-Side Programming). Isinya: hierarki menu, user flow, ER-D sederhana dengan Mermaid, design system dari Figma, dan tautan prototipe Stitch serta Figma. Milestone 2 dan 3 sudah dikerjakan pada folder yang sama, jadi dokumen ini juga memetakan halaman hasil akhirnya.

- Nama aplikasi: **Oleona Finance Tracking**
- Topik tugas: Aplikasi Manajemen Keuangan (Finance Tracking)
- Tema visual wajib dosen: **Glassmorphism**
- Sifat data: mock data di sisi klien, disimpan di `localStorage` browser. Tidak ada backend.

## 1. Tujuan dan persona

Admin panel ini membantu pemilik atau admin keuangan menjawab tiga pertanyaan dengan cepat:

1. Berapa saldo saya saat ini?
2. Bulan ini uang masuk dan keluar ke mana saja?
3. Kategori mana yang pagunya hampir habis?

Persona utama adalah pemilik keuangan pribadi yang mencatat transaksi harian dari ponsel maupun laptop, lalu memeriksa rekap bulanan.

## 2. Hierarki menu (Sidebar)

Sidebar adalah navigasi utama di semua halaman admin. Urutannya mengikuti tugas pengguna, bukan urutan tabel basis data.

```text
Oleona Finance Tracking
├── Dashboard
├── Transaksi (Data Master)
│   ├── Cari dan saring
│   ├── Detail (modal)
│   ├── Ubah (form.html?id=...)
│   └── Hapus (modal konfirmasi)
├── Kategori
│   ├── Tambah kategori (modal)
│   ├── Ubah pagu (modal)
│   └── Hapus pagu (modal konfirmasi)
├── Anggaran
│   ├── Ubah pagu (modal)
│   └── Buat anggaran baru (modal)
├── Target Finansial
│   ├── Setor tabungan (modal)
│   ├── Tambah target (modal)
│   ├── Hapus target (modal konfirmasi)
│   └── Simulasi alokasi (slider)
├── Laporan
│   ├── Rekap per kategori
│   ├── Rekap bulanan
│   ├── Unduh CSV
│   └── Cetak laporan
├── Pengaturan
│   ├── Profil dan mata uang tampilan
│   ├── Ambang peringatan pagu
│   ├── Unduh cadangan JSON
│   └── Kembalikan data contoh
├── [Tombol] Tambah Transaksi
└── [Pengguna] Keluar
```

Halaman di luar sidebar: `index.html` (login) dan `layout.html` (template Milestone 2). Form transaksi hanya dibuka lewat tombol tambah, tombol ubah pada tabel, atau tombol pada dashboard.

Prinsip navigasi:

- Maksimal 7 menu utama agar tetap terbaca di sidebar yang diciutkan.
- Setiap menu membuka halaman yang benar-benar ada. Menu aktif memakai gradasi indigo-cyan dan atribut `aria-current="page"`.
- Pada lebar di bawah 1024px sidebar menjadi drawer. Pada desktop tombol menu menyusutkan sidebar menjadi ikon saja, dan pilihan itu disimpan.

## 3. User flow

Diagram berikut memetakan alur masuk, catat transaksi, koreksi, dan keluar. Cabang kesalahan dan keadaan kosong digambar eksplisit agar tidak improvisasi di kode.

```mermaid
flowchart TD
    A[Dokumen dibuka] --> B{Sudah login?}
    B -- Tidak --> C[Halaman login index.html]
    C --> D{Email dan sandi valid?}
    D -- Ya --> E[Sesi disimpan di localStorage]
    D -- Tidak --> C1[Tampilkan pesan error per field]
    C1 --> C
    B -- Ya --> F[Dashboard]
    E --> F
    F --> G[Pilih menu atau Tambah transaksi]
    G --> H[Form transaksi]
    H --> I{Validasi JavaScript lolos?}
    I -- Ya --> J[Simpan ke localStorage]
    J --> K[Toast berhasil]
    K --> L[Data master transaksi]
    I -- Tidak --> H1[Pesan error di bawah field, fokus ke field pertama yang salah]
    H1 --> H
    L --> M{ Aksi baris }
    M -- Detail --> N[Modal detail]
    M -- Ubah --> H
    M -- Hapus --> O[Modal konfirmasi hapus]
    O --> P{ Yakin? }
    P -- Ya --> Q[Hapus dari localStorage dan render ulang]
    P -- Batal --> L
    F --> R[Laporan, anggaran, kategori, target]
    R --> S[Semua angka dihitung dari data yang sama]
    F --> T[Keluar]
    T --> U[Hapus sesi]
    U --> C
```

Catatan alur:

- Keadaan kosong pada tabel dibedakan dari hasil filter kosong: pesan dan tindak lanjut keduanya berbeda.
- Jika transaksi yang dibuka untuk diubah sudah tidak ada, form menampilkan alert dan menonaktifkan tombol simpan.
- Grafik memakai Chart.js dari CDN. Jika CDN tidak terjangkau (offline), aplikasi otomatis menggambar grafik cadangan dengan Canvas 2D agar angka dan visualisasi tetap tampil.

## 4. Konsep ER-D (Mermaid)

Di sisi klien hanya ada empat kumpulan data. Relasinya bersifat konseptual untuk tugas ini, sesuai penyimpanan mock di browser.

```mermaid
erDiagram
    TRANSACTIONS ||--o{ BUDGETS : "category memetakan ke categoryKey"
    TRANSACTIONS }o--|| CATEGORIES : "category"
    CATEGORIES ||--o{ BUDGETS : "satu kategori punya satu pagu"
    GOALS }o--o{ TRANSACTIONS : "setoran target dicatat terpisah dari mutasi"

    TRANSACTIONS {
        string id PK
        string date
        string title
        string subtitle
        string category
        string type "Pemasukan atau Pengeluaran"
        number amount
        string status "Sukses, Pending, atau Gagal"
        string notes
    }
    CATEGORIES {
        string categoryKey PK
        string name
        number limit_amount "Batas pagu per bulan"
    }
    BUDGETS {
        string id PK
        string name
        string categoryKey FK
        number limit_amount
    }
    GOALS {
        string id PK
        string name
        string category
        number target_amount
        number current_amount
        string deadlineText
        number monthly_deposit
    }
    SETTINGS {
        string name
        string email
        string currency "IDR, USD, atau SGD"
        number threshold "Ambang peringatan pagu dalam persen"
    }
```

Aturan hitung yang menjaga konsistensi antarhalaman:

- Saldo akhir = saldo awal (Rp10.000.000 pada data contoh) + total pemasukan - total pengeluaran.
- Realisasi pagu sebuah kategori = jumlah pengeluaran kategori itu pada bulan data terakhir. Kolom `spent` tidak disimpan agar tidak pernah berbeda dengan transaksi.
- Surplus bulan berjalan = pemasukan bulan berjalan - pengeluaran bulan berjalan.
- Data contoh berisi 17 transaksi Agustus sampai September 2026. Pada data awal itu pemasukan September Rp13.500.000, pengeluaran September Rp2.339.000, dan total pagu Rp7.100.000 dengan realisasi September sekitar 32,9 persen. Angka pada layar selalu dihitung ulang, bukan ditulis permanen.

Skema field mengikuti persis `assets/js/seed.js`.

## 5. Design system (dari Figma)

### 5.1 Tema dan alasan

Tema yang dipilih adalah **Glassmorphism**: permukaan kaca semi transparan dengan `backdrop-filter: blur` pada shell (sidebar, topbar, modal, panel login) maupun kartu isi (`.card`, `.kpi-card`), dilengkapi highlight specular tepi atas dan pendar cahaya radial indigo serta cyan mengikuti palet Figma dan Stitch.

Jenis hurufnya Inter, dipertahankan dari Figma. Alasannya: grotesk yang tenang untuk keuangan, mendukung angka tabular, dan sudah menjadi sistem tipografi pada prototipe.

### 5.2 Palet warna

| Token | HEX | Peran |
| --- | --- | --- |
| bg | `#0a0e1a` | Latar aplikasi |
| surface | `#171b28` | Sidebar dan panel |
| surface-2 | `#1b1f2c` | Kartu dan header tabel |
| surface-3 | `#262a37` | Kontrol dan hover |
| text | `#e8eaf6` | Teks utama |
| text-muted | `#c6c9dc` | Teks sekunder |
| primary | `#8083ff` | Gradasi tombol utama dan menu aktif |
| primary-dark | `#0d0096` | Teks gelap pada tombol utama |
| accent | `#7bd0ff` | Aksen cyan, pemasukan, fokus |
| accent-gradient-end | `#00a6e0` | Ujung gradasi tombol dan progress |
| violet | `#ddb7ff` | Surplus dan aksen target |
| danger | `#ffb4ab` | Pengeluaran dan peringatan |
| success | `#8be9c9` | Status sukses |

### 5.3 Tipografi

| Peran | Ukuran | Bobot | Pemakaian |
| --- | --- | --- | --- |
| Judul halaman | 24px | 600 | H1 tiap halaman |
| Judul seksi | 17px | 600 | Judul kartu |
| Isi UI | 15px | 400 | Paragraf dan isi tabel |
| Label | 14px | 500 sampai 600 | Menu, tombol, label form |
| Keterangan | 13px | 400 | Hint, meta, footer |

Angka uang dan tanggal memakai `font-variant-numeric: tabular-nums` agar ratusan tidak bergeser saat data berubah.

### 5.4 Komponen reusable

- Tombol: primer gradasi, ghost, danger, danger-outline, kecil, dan tombol ikon 44px. Semua tombol ikon memiliki `aria-label`.
- Kartu: kartu KPI, kartu grafik, kartu entitas (kategori, anggaran, target), dan kartu status.
- Formulir: input, select dengan chevron, textarea, radio segmented untuk tipe transaksi, checkbox baris, slider simulasi.
- Badge: hanya untuk status sungguhan, yaitu tipe transaksi, status transaksi, dan peringatan pagu.
- Progress bar pagu dan target dengan `role="progressbar"`.
- Modal: konfirmasi hapus generik, detail transaksi, tambah kategori, ubah pagu, buat anggaran, setoran, tambah target. Semua modal bisa ditutup dengan Escape dan tombol Batal, mengembalikan fokus ke pemicu, dan menjebak Tab di dalamnya.
- Toast, keadaan kosong, dan alert form.

### 5.5 Layout dan spacing

Skala spacing berbasis 4px. Sidebar 272px, diciutkan 76px di desktop, menjadi drawer di bawah 1024px. Lebar konten maksimum 1440px. Grid KPI menjadi 4, lalu 2, lalu 1 kolom. Radius kartu 16px, kontrol 10px, modal 20px. Breakpoint mengikuti isi: 1200px, 1024px, dan 768px.

## 6. Link prototype (Stitch dan Figma)

### Stitch by Google

- [Proyek Stitch 1](https://stitch.withgoogle.com/projects/18332255557983541934)
- [Proyek Stitch 2](https://stitch.withgoogle.com/projects/385932157803387850)

### Figma

- [Proyek Figma: FINANCE TRACKING](https://www.figma.com/design/IXFCfiaaQV19Y8lzuwB9pA/FINANCE-TRACKING?node-id=0-1&p=f&t=oDHqZaya0dQof3aZ-0)

Rancangan di Stitch dipakai untuk jelajah layout cepat. Figma dipakai untuk design system di atas serta desain halaman Dashboard dan Data Master. Hasil slicing tercermin pada token warna di `assets/css/style.css`, tipografi di atas, dan susunan sidebar, header, konten, footer pada `layout.html`.

Pratinjau langsung hasil rancangan (diambil dari gambar pratinjau publik kedua layanan, tanpa perlu aplikasi berbayar):

![Pratinjau rancangan Stitch: halaman Anggaran pada proyek Oleona Finance Tracker](img/stitch-2.png)

![Pratinjau file Figma FINANCE TRACKING](img/figma-preview.png)

Tangkapan layar implementasi akhir (desktop dan mobile) juga disertakan di repo:

![Dashboard desktop](img/dashboard-desktop.png)

![Dashboard mobile](img/dashboard-mobile.png)

![Data master desktop](img/data-master-desktop.png)

## 7. Daftar halaman hasil implementasi

| File | Fungsi | Keterangan dosen |
| --- | --- | --- |
| `index.html` | Login admin contoh | Halaman utama |
| `layout.html` | Template induk admin | Output Milestone 2 |
| `pages/dashboard.html` | KPI, dua grafik Chart.js, snapshot pagu, transaksi terakhir | Halaman 1 Milestone 3 |
| `pages/data-master.html` | Tabel transaksi, cari, filter, detail, ubah, hapus | Halaman 2 Milestone 3 |
| `pages/form.html` | Tambah dan ubah dengan validasi JS | Halaman 3 Milestone 3 |
| `pages/laporan.html` | Rekap kategori dan bulanan, CSV, cetak | Halaman 4 Milestone 3 |
| `pages/kategori.html` | Kelola kategori dan pagu | Pelengkap data master |
| `pages/anggaran.html` | Kontrol pagu dan perkiraan sisa bulan | Pelengkap keuangan |
| `pages/target-finansial.html` | Target tabungan dan simulasi | Pelengkap keuangan |
| `pages/pengaturan.html` | Profil, mata uang, ambang, cadangan, reset | Pelengkap sistem |

## 8. Teknologi dan struktur folder

Teknologi: HTML5 semantik, CSS3 vanilla dengan custom properties dan grid/flexbox, JavaScript vanilla (DOM, event delegation, localStorage), Chart.js 4 dari jsDelivr, font Inter dari Google Fonts dengan fallback sistem. Variabel CSS sengaja dipakai alih-alih framework utilitas agar struktur kelas dapat dijelaskan saat presentasi dan tetap bersih (`kpi-card__value`, `nav-link.is-active`, dan sejenisnya).

```text
.
├── index.html                  Halaman login admin
├── layout.html                 Template induk (Milestone 2)
├── README.md                   Cara menjalankan dan demo
├── CARA-KUMPULKAN.md           Checklist unggah GitHub dan Vercel gratis
├── tests/
│   └── e2e_playwright.py       Tes ujung ke ujung Playwright (opsional)
├── docs/
│   ├── perancangan.md          Dokumen ini (Milestone 1)
│   └── img/                    Tangkapan layar implementasi
├── assets/
│   ├── css/
│   │   └── style.css           Token, layout, komponen, cetak
│   ├── js/
│   │   ├── seed.js             Data contoh (satu sumber kebenaran)
│   │   ├── app.js              Store bersama, modal, toast, sidebar
│   │   ├── login.js
│   │   ├── dashboard.js
│   │   ├── data-master.js
│   │   ├── form.js
│   │   ├── laporan.js
│   │   ├── kategori.js
│   │   ├── anggaran.js
│   │   ├── target.js
│   │   └── pengaturan.js
│   └── img/
│       ├── logo.svg
│       ├── favicon.svg
│       └── avatar.jpg
└── pages/
    ├── dashboard.html
    ├── data-master.html
    ├── form.html
    ├── laporan.html
    ├── kategori.html
    ├── anggaran.html
    ├── target-finansial.html
    └── pengaturan.html
```

Segi arsitektur yang penting saat demo: `seed.js` hanya memuat data awal. `app.js` adalah satu-satunya lapisan yang membaca dan menulis `localStorage` serta menghitung agregasi. Skrip per halaman hanya menampilkan dan menangani interaksi halamannya sendiri.

## 9. Cara menjalankan

- Laragon: buka folder proyek, nyalakan Apache, lalu buka `http://localhost/<folder-proyek>/`.
- Server lokal: jalankan `python -m http.server 8000` di root proyek, lalu buka `http://localhost:8000/`.
- Vercel: impor repositori GitHub berisi folder ini, tanpa build step. Semua path bersifat relatif sehingga aman di domain root maupun subpath.

Akun demo pada halaman login: `admin@oleona.id` dengan kata sandi `admin123`. Tombol isi akun demo mengisi kedua field tersebut. Karena tanpa backend, login hanya memasang penanda sesi di browser.

## 10. Pemetaan milestone dan penilaian

- Milestone 1 (20 persen): dokumen ini, berisi hierarki menu, user flow, ER-D Mermaid, design system, serta link Stitch dan Figma.
- Milestone 2 (30 persen sebagian): `layout.html` memuat sidebar, header, area konten, dan footer responsif. Token warna dan tipografi mengikuti Figma.
- Milestone 3 (interaktivitas 20 persen dan kesesuaian topik 20 persen): empat halaman wajib plus halaman pelengkap keuangan. Interaksi yang dapat didemokan: login dan logout, toggle sidebar desktop dan drawer mobile, grafik Chart.js, cari dan filter tabel, modal detail, modal konfirmasi hapus, form tambah dan ubah dengan validasi per field, ubah pagu, setoran cepat, slider simulasi, unduh CSV dan JSON, cetak laporan, serta reset data contoh.
- Presentasi (10 persen): urutan demo yang disarankan adalah login, dashboard, tambah transaksi, ubah transaksi, hapus dengan modal, lalu laporan. Urutan ini menunjukkan satu sumber data yang sama di semua halaman.

## 11. Catatan kejujuran data

Seluruh angka pada layar adalah data contoh untuk tugas dan dihitung dari 17 transaksi contoh. Tidak ada klaim pengguna, pendapatan, atau jaminan keamanan yang dibuat oleh aplikasi. Login bersifat contoh untuk alur antarmuka dan bukan autentikasi nyata. Data hanya ada di browser yang dipakai, dan tombol reset di halaman Pengaturan mengembalikan data contoh.
