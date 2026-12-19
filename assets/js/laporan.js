/* Laporan: rekap kategori, rekap bulanan, grafik, cetak, dan unduh CSV. */
(function () {
  "use strict";
  var O = window.Oleona;
  var COLORS = ["#8083ff", "#7bd0ff", "#ddb7ff", "#ffb4ab", "#f6c177", "#8be9c9", "#9ccfd8", "#c4a7e7"];

  function setText(id, v) { var el = document.getElementById(id); if (el) el.textContent = v; }

  function init() {
    if (!document.getElementById("report-in")) return;
    var txs = O.getTransactions();
    var inflow = O.sumFor(txs, null, "Pemasukan");
    var outflow = O.sumFor(txs, null, "Pengeluaran");
    var surplus = inflow - outflow;
    var balance = O.saldoAwal() + surplus;

    var minDate = txs.length ? txs[txs.length - 1].date : null;
    var maxDate = txs.length ? txs[0].date : null;
    setText("report-period", txs.length
      ? "Periode data " + O.formatDate(minDate) + " sampai " + O.formatDate(maxDate) + ", dari " + txs.length + " transaksi."
      : "Belum ada transaksi untuk dilaporkan.");
    setText("report-in", O.formatMoney(inflow));
    setText("report-out", O.formatMoney(outflow));
    setText("report-surplus", (surplus < 0 ? "-" : "") + O.formatMoney(Math.abs(surplus)));
    setText("report-balance", "Saldo akhir (saldo awal Rp" + O.formatMoney(O.saldoAwal()).replace(/^Rp/, "") + " ditambah surplus): " + O.formatMoney(balance));

    var catBody = document.getElementById("report-category-rows");
    var cats = O.byCategory(txs).sort(function (a, b) { return b.out - a.out || b.in - a.in; });
    if (catBody) {
      catBody.innerHTML = cats.length ? cats.map(function (c) {
        return "<tr><td>" + O.escapeHtml(c.category) + "</td>"
          + "<td class=\"num\">" + O.escapeHtml(O.formatMoney(c.in)) + "</td>"
          + "<td class=\"num\">" + O.escapeHtml(O.formatMoney(c.out)) + "</td>"
          + "<td class=\"num " + (c.net >= 0 ? "amount-in" : "amount-out") + "\">" + (c.net < 0 ? "-" : "") + O.escapeHtml(O.formatMoney(Math.abs(c.net))) + "</td></tr>";
      }).join("") : '<tr><td colspan="4">Belum ada data kategori.</td></tr>';
    }

    var monthBody = document.getElementById("report-monthly-rows");
    var series = O.monthlySeries(txs);
    if (monthBody) {
      monthBody.innerHTML = series.length ? series.map(function (s) {
        return "<tr><td>" + O.escapeHtml(s.label) + "</td>"
          + "<td class=\"num\">" + O.escapeHtml(O.formatMoney(s.in)) + "</td>"
          + "<td class=\"num\">" + O.escapeHtml(O.formatMoney(s.out)) + "</td>"
          + "<td class=\"num " + (s.surplus >= 0 ? "amount-in" : "amount-out") + "\">" + (s.surplus < 0 ? "-" : "") + O.escapeHtml(O.formatMoney(Math.abs(s.surplus))) + "</td>"
          + "<td class=\"num\">" + s.count + "</td></tr>";
      }).join("") : '<tr><td colspan="5">Belum ada data bulanan.</td></tr>';
    }

    var canvas = document.getElementById("chart-report");
    if (typeof window.Chart === "undefined") {
      if (canvas && cats.length) {
        drawFallbackReportChart(canvas, cats);
      } else {
        var fb = document.getElementById("chart-fallback-report");
        if (fb) fb.hidden = false;
      }
    } else if (canvas && cats.length) {
      window.Chart.defaults.color = "#c6c9dc";
      window.Chart.defaults.font.family = "Inter, sans-serif";
      new window.Chart(canvas, {
        type: "bar",
        data: {
          labels: cats.map(function (c) { return c.category; }),
          datasets: [
            { label: "Masuk", data: cats.map(function (c) { return c.in; }), backgroundColor: "rgba(123,208,255,0.82)", borderRadius: 6 },
            { label: "Keluar", data: cats.map(function (c) { return c.out; }), backgroundColor: "rgba(128,131,255,0.88)", borderRadius: 6 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { labels: { usePointStyle: true, boxWidth: 8 } },
            tooltip: { callbacks: { label: function (ctx) { return ctx.dataset.label + ": " + O.formatMoney(ctx.parsed.y); } } }
          },
          scales: {
            y: { beginAtZero: true, ticks: { callback: function (v) { return O.formatMoney(v); } }, grid: { color: "rgba(255,255,255,0.07)" } },
            x: { grid: { display: false }, ticks: { maxRotation: 0, autoSkip: true } }
          }
        }
      });
    }

    var printBtn = document.getElementById("btn-print");
    if (printBtn) printBtn.addEventListener("click", function () { window.print(); });

    var csvBtn = document.getElementById("btn-export-csv");
    if (csvBtn) {
      csvBtn.addEventListener("click", function () {
        var header = ["Tanggal", "Transaksi", "Keterangan", "Kategori", "Tipe", "Nominal", "Status", "Catatan"].map(O.csvEscape).join(",");
        var lines = txs.map(function (t) {
          return [t.date, t.title, t.subtitle || "", t.category, t.type, t.amount, t.status || "Sukses", t.notes || ""].map(O.csvEscape).join(",");
        });
        O.downloadText("laporan-transaksi.csv", "\ufeff" + header + "\n" + lines.join("\n"), "text/csv;charset=utf-8");
        O.showToast("Berkas CSV laporan diunduh.");
      });
    }
  }

  function drawFallbackReportChart(canvas, cats) {
    var box = canvas.parentElement;
    var w = Math.max(260, box ? box.clientWidth : 640);
    var h = Math.max(200, box ? box.clientHeight : 260);
    var dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var pad = { top: 28, right: 16, bottom: 38, left: 92 };
    var cw = w - pad.left - pad.right;
    var ch = h - pad.top - pad.bottom;
    var maxVal = Math.max(1, cats.reduce(function (m, c) { return Math.max(m, c.in, c.out); }, 0));

    ctx.clearRect(0, 0, w, h);
    ctx.font = "12px Inter, sans-serif";
    for (var i = 0; i <= 4; i++) {
      var y = pad.top + (ch * i) / 4;
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = "#a9adc4";
      ctx.textAlign = "right";
      ctx.fillText(O.formatMoney(Math.round(maxVal * (1 - i / 4))), pad.left - 8, y + 4);
    }

    var groupW = cw / cats.length;
    var barW = Math.min(26, Math.max(8, groupW * 0.3));
    cats.forEach(function (c, idx) {
      var cx = pad.left + groupW * idx + groupW / 2;
      var inH = (c.in / maxVal) * ch;
      var outH = (c.out / maxVal) * ch;
      ctx.fillStyle = "rgba(123,208,255,0.85)";
      ctx.beginPath();
      ctx.roundRect(cx - barW - 2, pad.top + ch - inH, barW, inH, [5, 5, 0, 0]);
      ctx.fill();
      ctx.fillStyle = "rgba(128,131,255,0.9)";
      ctx.beginPath();
      ctx.roundRect(cx + 2, pad.top + ch - outH, barW, outH, [5, 5, 0, 0]);
      ctx.fill();
      ctx.fillStyle = "#c6c9dc";
      ctx.textAlign = "center";
      ctx.fillText(c.category.slice(0, 10), cx, h - 14);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
