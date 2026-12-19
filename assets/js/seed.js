/* Data contoh Oleona Finance Tracking.
   Satu sumber kebenaran untuk semua halaman: dashboard, tabel, laporan,
   kategori, dan anggaran membaca data yang sama dari localStorage.
   Kolom spent pada budgets tidak dipakai sebagai sumber hitung. Realisasi
   selalu dihitung dari transaksi pengeluaran bulan berjalan. */
(function () {
  var SALDO_AWAL = 10000000;

  var SEED_TRANSACTIONS = [
    { id: "tx-01", date: "2026-08-01", title: "Gaji pokok Agustus", subtitle: "Transfer payroll perusahaan", category: "Gaji", type: "Pemasukan", amount: 12000000, status: "Sukses", notes: "Gaji reguler awal Agustus." },
    { id: "tx-02", date: "2026-08-08", title: "Dividen reksa dana pasar uang", subtitle: "Distribusi hasil investasi", category: "Lainnya", type: "Pemasukan", amount: 420000, status: "Sukses", notes: "Hasil investasi bulan Agustus." },
    { id: "tx-03", date: "2026-08-12", title: "Belanja sayur bulanan", subtitle: "Supermarket terdekat", category: "Belanja", type: "Pengeluaran", amount: 850000, status: "Sukses", notes: "Belanja dapur untuk dua minggu." },
    { id: "tx-04", date: "2026-08-14", title: "Bensin dan e-toll", subtitle: "Perjalanan kerja", category: "Transportasi", type: "Pengeluaran", amount: 420000, status: "Sukses", notes: "Bahan bakar dan tol selama Agustus." },
    { id: "tx-05", date: "2026-08-18", title: "Makan siang tim", subtitle: "Rumah makan dekat kantor", category: "Makanan", type: "Pengeluaran", amount: 230000, status: "Sukses", notes: "Makan bersama empat rekan kerja." },
    { id: "tx-06", date: "2026-08-21", title: "Langganan streaming", subtitle: "Autodebit bulanan", category: "Hiburan", type: "Pengeluaran", amount: 189000, status: "Sukses", notes: "Paket premium keluarga." },
    { id: "tx-07", date: "2026-08-25", title: "Tagihan listrik", subtitle: "Token dan tagihan PLN", category: "Tagihan", type: "Pengeluaran", amount: 650000, status: "Sukses", notes: "Tagihan listrik Agustus." },
    { id: "tx-08", date: "2026-08-28", title: "Kopi dan camilan", subtitle: "Kedai kopi", category: "Makanan", type: "Pengeluaran", amount: 145000, status: "Sukses", notes: "Belanja kecil akhir Agustus." },
    { id: "tx-09", date: "2026-09-01", title: "Gaji pokok September", subtitle: "Transfer payroll perusahaan", category: "Gaji", type: "Pemasukan", amount: 12000000, status: "Sukses", notes: "Gaji reguler awal September." },
    { id: "tx-10", date: "2026-09-03", title: "Belanja sayur dan kebutuhan rumah", subtitle: "Supermarket terdekat", category: "Belanja", type: "Pengeluaran", amount: 750000, status: "Sukses", notes: "Bahan pangan dan perlengkapan rumah." },
    { id: "tx-11", date: "2026-09-05", title: "Bensin dan top up e-toll", subtitle: "SPBU dan gerbang tol", category: "Transportasi", type: "Pengeluaran", amount: 250000, status: "Sukses", notes: "Perjalanan dalam kota awal September." },
    { id: "tx-12", date: "2026-09-08", title: "Streaming premium", subtitle: "Autodebit bulanan", category: "Hiburan", type: "Pengeluaran", amount: 189000, status: "Sukses", notes: "Paket premium keluarga." },
    { id: "tx-13", date: "2026-09-10", title: "Proyek freelance dibayar", subtitle: "Klien proyek desain", category: "Lainnya", type: "Pemasukan", amount: 1500000, status: "Sukses", notes: "Termin kedua proyek freelance." },
    { id: "tx-14", date: "2026-09-12", title: "Internet fiber 100 Mbps", subtitle: "Tagihan internet bulanan", category: "Tagihan", type: "Pengeluaran", amount: 350000, status: "Sukses", notes: "Pembayaran internet September." },
    { id: "tx-15", date: "2026-09-14", title: "Makan siang dan kopi tim", subtitle: "Rumah makan", category: "Makanan", type: "Pengeluaran", amount: 125000, status: "Sukses", notes: "Makan siang berdua dengan rekan kerja." },
    { id: "tx-16", date: "2026-09-15", title: "Makan malam keluarga", subtitle: "Restoran keluarga", category: "Makanan", type: "Pengeluaran", amount: 275000, status: "Sukses", notes: "Makan malam bersama keluarga." },
    { id: "tx-17", date: "2026-09-16", title: "Obat dan vitamin", subtitle: "Apotek", category: "Kesehatan", type: "Pengeluaran", amount: 400000, status: "Sukses", notes: "Obat rutin dan vitamin." }
  ];

  var SEED_BUDGETS = [
    { id: "b-1", name: "Belanja bulanan", categoryKey: "Belanja", limit: 1000000 },
    { id: "b-2", name: "Makanan dan minuman", categoryKey: "Makanan", limit: 1500000 },
    { id: "b-3", name: "Tagihan dan utilitas", categoryKey: "Tagihan", limit: 1200000 },
    { id: "b-4", name: "Transportasi", categoryKey: "Transportasi", limit: 800000 },
    { id: "b-5", name: "Hiburan dan rekreasi", categoryKey: "Hiburan", limit: 500000 },
    { id: "b-6", name: "Kesehatan", categoryKey: "Kesehatan", limit: 600000 },
    { id: "b-7", name: "Lainnya", categoryKey: "Lainnya", limit: 1500000 }
  ];

  var SEED_GOALS = [
    { id: "goal-1", name: "Dana darurat 6 bulan", category: "Keamanan Finansial", targetAmount: 30000000, currentAmount: 24000000, deadlineText: "Nov 2026", monthlyDeposit: 3000000 },
    { id: "goal-2", name: "Uang muka rumah impian", category: "Properti dan Aset", targetAmount: 60000000, currentAmount: 35000000, deadlineText: "Des 2027", monthlyDeposit: 2500000 },
    { id: "goal-3", name: "Liburan ke Jepang", category: "Wisata dan Hiburan", targetAmount: 20000000, currentAmount: 13450000, deadlineText: "Des 2026", monthlyDeposit: 2200000 },
    { id: "goal-4", name: "Upgrade workstation", category: "Produktivitas", targetAmount: 15000000, currentAmount: 6000000, deadlineText: "Jan 2027", monthlyDeposit: 1500000 }
  ];

  var DEFAULT_SETTINGS = {
    name: "Admin Oleona",
    email: "admin@oleona.id",
    currency: "IDR",
    threshold: 85,
    notifyBudget: true,
    notifyDaily: false,
    autoSave: false
  };

  window.OLEONA_SEED = {
    saldoAwal: SALDO_AWAL,
    transactions: SEED_TRANSACTIONS,
    budgets: SEED_BUDGETS,
    goals: SEED_GOALS,
    settings: DEFAULT_SETTINGS
  };
})();
