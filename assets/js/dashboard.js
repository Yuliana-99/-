/* Dashboard: semua angka dihitung dari transaksi, lalu digambar dengan Chart.js bila tersedia (atau Canvas 2D saat offline). */
(function () {
  "use strict";
  var O = window.Oleona;
  var CHART_COLORS = ["#8083ff", "#7bd0ff", "#ddb7ff", "#ffb4ab", "#f6c177", "#8be9c9", "#9ccfd8"];

  function setText(id, value) {
    var el = document.getElementById(id);
    if (el) el.textContent = value;
  }

  function moneySigned(value) {
    var sign = value < 0 ? "-" : "";
    return sign + O.formatMoney(Math.abs(value));
  }

  function renderKpis(txs) {
    var latest = O.latestMonthKey(txs);
    var prev = O.shiftMonth(latest, -1);
    var inNow = O.sumFor(txs, latest, "Pemasukan");
    var outNow = O.sumFor(txs, latest, "Pengeluaran");
    var surplusNow = inNow - outNow;
    var inPrev = O.sumFor(txs, prev, "Pemasukan");
    var outPrev = O.sumFor(txs, prev, "Pengeluaran");
    var saldoNow = O.saldoAwal() + O.netThrough(txs, null);
    var saldoPrev = O.saldoAwal() + O.netThrough(txs, prev);

    setText("dash-period-text", "Periode data terakhir: " + O.formatMonth(latest) + ". Semua kartu dihitung dari transaksi tersimpan.");
    setText("kpi-saldo", O.formatMoney(saldoNow));
    setText("kpi-in", O.formatMoney(inNow));
    setText("kpi-out", O.formatMoney(outNow));
    setText("kpi-surplus", moneySigned(surplusNow));
    setText("kpi-saldo-delta", O.deltaText(saldoNow, saldoPrev, false));
    setText("kpi-in-delta", O.deltaText(inNow, inPrev, false));
    setText("kpi-out-delta", O.deltaText(outNow, outPrev, true));
    setText("kpi-surplus-delta", surplusNow >= 0 ? "Surplus positif pada bulan ini." : "Pengeluaran melebihi pemasukan pada bulan ini.");
    return { latest: latest, inNow: inNow, outNow: outNow };
  }

  function renderBudgetSnapshot(txs, latest) {
    var budgets = O.getBudgets();
    var totalLimit = budgets.reduce(function (a, b) { return a + Number(b.limit || 0); }, 0);
    var totalSpent = budgets.reduce(function (a, b) { return a + O.spentForBudget(b, txs, latest); }, 0);
    var pct = totalLimit ? Math.min(100, O.percent(totalSpent, totalLimit)) : 0;
    setText("budget-snapshot-pct", pct.toLocaleString("id-ID") + "% terpakai");
    setText("budget-snapshot-text", "Realisasi " + O.formatMonth(latest) + " dari " + budgets.length + " pagu kategori.");
    setText("budget-snapshot-used", O.formatMoney(totalSpent));
    setText("budget-snapshot-left", O.formatMoney(Math.max(0, totalLimit - totalSpent)));
    var bar = document.getElementById("budget-snapshot-bar");
    if (bar) {
      bar.style.width = pct + "%";
      bar.classList.toggle("is-warn", pct >= O.getSettings().threshold);
    }
    var wrap = document.getElementById("budget-snapshot-bar-wrap");
    if (wrap) wrap.setAttribute("aria-valuenow", String(Math.round(pct)));
  }

  function moneyTick(value) {
    return O.formatMoney(value);
  }

  function setupHiDpiCanvas(canvas) {
    var box = canvas.parentElement;
    var w = Math.max(260, box ? box.clientWidth : 480);
    var h = Math.max(200, box ? box.clientHeight : 260);
    var dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    var ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx: ctx, w: w, h: h };
  }

  function drawFallbackCashflow(canvas, series) {
    var setup = setupHiDpiCanvas(canvas);
    var ctx = setup.ctx, w = setup.w, h = setup.h;
    var pad = { top: 32, right: 20, bottom: 38, left: 92 };
    var cw = w - pad.left - pad.right;
    var ch = h - pad.top - pad.bottom;
    var maxVal = Math.max(1, series.reduce(function (m, s) { return Math.max(m, s.in, s.out, s.surplus); }, 0));

    ctx.clearRect(0, 0, w, h);
    ctx.font = "12px Inter, sans-serif";

    /* Legenda */
    var legends = [
      { label: "Pemasukan", color: "#7bd0ff" },
      { label: "Pengeluaran", color: "#8083ff" },
      { label: "Surplus", color: "#ddb7ff" }
    ];
    var lx = pad.left;
    legends.forEach(function (lg) {
      ctx.fillStyle = lg.color;
      ctx.beginPath();
      ctx.arc(lx + 4, 14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c6c9dc";
      ctx.textAlign = "left";
      ctx.fillText(lg.label, lx + 13, 18);
      lx += ctx.measureText(lg.label).width + 32;
    });

    /* Grid horizontal */
    for (var i = 0; i <= 4; i++) {
      var y = pad.top + (ch * i) / 4;
      var val = Math.round(maxVal * (1 - i / 4));
      ctx.strokeStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillStyle = "#a9adc4";
      ctx.textAlign = "right";
      ctx.fillText(O.formatMoney(val), pad.left - 8, y + 4);
    }

    var groupW = cw / series.length;
    var barW = Math.min(34, Math.max(14, groupW * 0.24));
    var surplusPts = [];

    series.forEach(function (s, idx) {
      var cx = pad.left + groupW * idx + groupW / 2;
      var inH = (s.in / maxVal) * ch;
      var outH = (s.out / maxVal) * ch;
      var surY = pad.top + ch - (Math.max(0, s.surplus) / maxVal) * ch;
      surplusPts.push({ x: cx, y: surY });

      ctx.fillStyle = "rgba(123,208,255,0.85)";
      ctx.beginPath();
      ctx.roundRect(cx - barW - 3, pad.top + ch - inH, barW, inH, [6, 6, 0, 0]);
      ctx.fill();

      ctx.fillStyle = "rgba(128,131,255,0.9)";
      ctx.beginPath();
      ctx.roundRect(cx + 3, pad.top + ch - outH, barW, outH, [6, 6, 0, 0]);
      ctx.fill();

      ctx.fillStyle = "#c6c9dc";
      ctx.textAlign = "center";
      ctx.fillText(s.label, cx, h - 14);
    });

    if (surplusPts.length > 1) {
      ctx.strokeStyle = "#ddb7ff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      surplusPts.forEach(function (p, idx) {
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.stroke();
    }
    surplusPts.forEach(function (p) {
      ctx.fillStyle = "#ddb7ff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    });
  }

  function drawFallbackDoughnut(canvas, expenseCats) {
    var setup = setupHiDpiCanvas(canvas);
    var ctx = setup.ctx, w = setup.w, h = setup.h;
    ctx.clearRect(0, 0, w, h);
    var total = expenseCats.reduce(function (a, c) { return a + c.out; }, 0);
    if (!total) return;

    var radius = Math.min(w * 0.34, h * 0.32, 82);
    var cx = w / 2;
    var cy = radius + 16;
    var angle = -Math.PI / 2;

    expenseCats.forEach(function (c, i) {
      var slice = (c.out / total) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, angle, angle + slice);
      ctx.arc(cx, cy, radius * 0.62, angle + slice, angle, true);
      ctx.closePath();
      ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
      ctx.fill();
      ctx.strokeStyle = "#171b28";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      angle += slice;
    });

    ctx.fillStyle = "#ffffff";
    ctx.font = "600 13px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(O.formatMoney(total), cx, cy + 5);

    /* Legenda ringkas di bawah */
    ctx.font = "11.5px Inter, sans-serif";
    var ly = cy + radius + 24;
    var colW = w / 2;
    expenseCats.slice(0, 6).forEach(function (c, i) {
      var col = i % 2;
      var row = Math.floor(i / 2);
      var x = 14 + col * colW;
      var y = ly + row * 19;
      if (y > h - 6) return;
      ctx.fillStyle = CHART_COLORS[i % CHART_COLORS.length];
      ctx.beginPath();
      ctx.arc(x + 4, y - 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c6c9dc";
      ctx.textAlign = "left";
      ctx.fillText(c.category, x + 13, y);
    });
  }

  function renderCharts(txs, latest) {
    var cashCanvas = document.getElementById("chart-cashflow");
    var catCanvas = document.getElementById("chart-category");
    var series = O.monthlySeries(txs);
    var expenseCats = O.byCategory(txs.filter(function (t) { return O.monthKey(t.date) === latest && t.type === "Pengeluaran"; }))
      .filter(function (c) { return c.out > 0; })
      .sort(function (a, b) { return b.out - a.out; });

    setText("chart-category-hint", "Pengeluaran " + O.formatMonth(latest) + " per kategori.");

    if (typeof window.Chart === "undefined") {
      if (cashCanvas && series.length) drawFallbackCashflow(cashCanvas, series);
      if (catCanvas && expenseCats.length) drawFallbackDoughnut(catCanvas, expenseCats);
      else if (catCanvas) {
        var elFb = document.getElementById("chart-fallback-category");
        if (elFb) { elFb.hidden = false; elFb.textContent = "Belum ada pengeluaran pada bulan ini untuk digambar."; }
      }
      return;
    }

    window.Chart.defaults.color = "#c6c9dc";
    window.Chart.defaults.font.family = "Inter, sans-serif";
    window.Chart.defaults.borderColor = "rgba(255,255,255,0.08)";

    if (cashCanvas && series.length) {
      new window.Chart(cashCanvas, {
        type: "bar",
        data: {
          labels: series.map(function (s) { return s.label; }),
          datasets: [
            { label: "Pemasukan", data: series.map(function (s) { return s.in; }), backgroundColor: "rgba(123,208,255,0.82)", borderRadius: 6, maxBarThickness: 34 },
            { label: "Pengeluaran", data: series.map(function (s) { return s.out; }), backgroundColor: "rgba(128,131,255,0.88)", borderRadius: 6, maxBarThickness: 34 },
            { label: "Surplus", type: "line", data: series.map(function (s) { return s.surplus; }), borderColor: "#ddb7ff", backgroundColor: "#ddb7ff", tension: 0.35, pointRadius: 4, pointBackgroundColor: "#ddb7ff" }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          plugins: {
            legend: { labels: { usePointStyle: true, boxWidth: 8 } },
            tooltip: { callbacks: { label: function (ctx) { return ctx.dataset.label + ": " + O.formatMoney(ctx.parsed.y); } } }
          },
          scales: {
            y: { beginAtZero: true, ticks: { callback: moneyTick }, grid: { color: "rgba(255,255,255,0.07)" } },
            x: { grid: { display: false } }
          }
        }
      });
    }

    if (catCanvas && expenseCats.length) {
      new window.Chart(catCanvas, {
        type: "doughnut",
        data: {
          labels: expenseCats.map(function (c) { return c.category; }),
          datasets: [{
            data: expenseCats.map(function (c) { return c.out; }),
            backgroundColor: CHART_COLORS,
            borderColor: "#171b28",
            borderWidth: 3
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "62%",
          plugins: {
            legend: { position: "bottom", labels: { usePointStyle: true, boxWidth: 8, padding: 14 } },
            tooltip: { callbacks: { label: function (ctx) { return ctx.label + ": " + O.formatMoney(ctx.parsed); } } }
          }
        }
      });
    } else if (catCanvas) {
      var el2 = document.getElementById("chart-fallback-category");
      if (el2) { el2.hidden = false; el2.textContent = "Belum ada pengeluaran pada bulan ini untuk digambar."; }
    }
  }

  function renderLatest(txs) {
    var list = document.getElementById("latest-list");
    var empty = document.getElementById("latest-empty");
    if (!list) return;
    if (!txs.length) {
      list.innerHTML = "";
      if (empty) empty.hidden = false;
      return;
    }
    if (empty) empty.hidden = true;
    list.innerHTML = txs.slice(0, 5).map(function (t) {
      var isIn = t.type === "Pemasukan";
      return "<li><span><span class=\"recent__title\">" + O.escapeHtml(t.title) + "</span>"
        + "<span class=\"recent__meta\">" + O.escapeHtml(O.formatDate(t.date)) + " · " + O.escapeHtml(t.category) + "</span></span>"
        + "<span class=\"recent__amount " + (isIn ? "amount-in" : "amount-out") + "\">"
        + (isIn ? "+" : "-") + O.escapeHtml(O.formatMoney(t.amount)) + "</span></li>";
    }).join("");
  }

  function init() {
    if (!document.getElementById("kpi-saldo")) return;
    var txs = O.getTransactions();
    var info = renderKpis(txs);
    renderBudgetSnapshot(txs, info.latest);
    renderCharts(txs, info.latest);
    renderLatest(txs);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
