/* Anggaran: total pagu terhitung, kartu per kategori, modal ubah dan buat baru. */
(function () {
  "use strict";
  var O = window.Oleona;

  function monogram(name) {
    var parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    var a = parts[0] ? parts[0].charAt(0) : "?";
    var b = parts.length > 1 ? parts[1].charAt(0) : (parts[0] ? parts[0].charAt(1) || "" : "");
    return (a + b).toUpperCase();
  }

  function setText(id, v) { var el = document.getElementById(id); if (el) el.textContent = v; }

  function setError(inputId, errorId, message) {
    var input = document.getElementById(inputId);
    var box = document.getElementById(errorId);
    if (box) { box.textContent = message || ""; box.hidden = !message; }
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
    return !message;
  }

  function init() {
    var grid = document.getElementById("budget-cards-grid");
    if (!grid) return;
    var threshold = O.getSettings().threshold;
    setText("threshold-text", "Ambang peringatan " + threshold + "% dari pengaturan.");

    function totals() {
      var txs = O.getTransactions();
      var latest = O.latestMonthKey(txs);
      var budgets = O.getBudgets();
      var totalLimit = budgets.reduce(function (a, b) { return a + Number(b.limit || 0); }, 0);
      var totalSpent = budgets.reduce(function (a, b) { return a + O.spentForBudget(b, txs, latest); }, 0);
      return { txs: txs, latest: latest, budgets: budgets, totalLimit: totalLimit, totalSpent: totalSpent };
    }

    function render() {
      var d = totals();
      var remaining = Math.max(0, d.totalLimit - d.totalSpent);
      var rate = d.totalLimit ? O.percent(d.totalSpent, d.totalLimit) : 0;

      setText("total-budget-val", O.formatMoney(d.totalLimit));
      setText("total-spent-val", O.formatMoney(d.totalSpent));
      setText("total-remaining-val", O.formatMoney(remaining));
      setText("category-count", d.budgets.length + " kategori aktif");
      setText("absorption-rate", rate.toLocaleString("id-ID") + "%");
      setText("remaining-note", d.totalLimit ? ("Sisa " + O.percent(remaining, d.totalLimit).toLocaleString("id-ID") + "% dari total pagu") : "Belum ada pagu.");
      var bar = document.getElementById("absorption-bar");
      if (bar) { bar.style.width = Math.min(100, rate) + "%"; bar.classList.toggle("is-warn", rate >= threshold); }

      var warnNames = [];
      var cards = d.budgets.map(function (b) {
        var spent = O.spentForBudget(b, d.txs, d.latest);
        var limit = Number(b.limit || 0);
        var pct = limit ? Math.min(100, O.percent(spent, limit)) : 0;
        var warn = pct >= threshold;
        if (warn) warnNames.push(b.name + " (" + pct.toLocaleString("id-ID") + "%)");
        var rem = Math.max(0, limit - spent);
        return "<article class=\"card entity-card\">"
          + "<div class=\"entity-card__head\"><div class=\"entity-card__id\">"
          + "<span class=\"entity-tile\" aria-hidden=\"true\">" + O.escapeHtml(monogram(b.name)) + "</span>"
          + "<div><h3 class=\"entity-card__name\">" + O.escapeHtml(b.name) + "</h3>"
          + "<p class=\"entity-card__meta\">Pagu " + O.escapeHtml(O.formatMoney(limit)) + "</p></div></div>"
          + "<span class=\"badge " + (warn ? "badge--warn" : "badge--cyan") + "\">" + pct.toLocaleString("id-ID") + "%</span></div>"
          + "<dl class=\"entity-card__body\">"
          + "<div class=\"entity-card__row\"><dt>Terpakai</dt><dd>" + O.escapeHtml(O.formatMoney(spent)) + "</dd></div>"
          + "<div class=\"entity-card__row\"><dt>Sisa</dt><dd>" + O.escapeHtml(O.formatMoney(rem)) + "</dd></div>"
          + "</dl>"
          + "<div class=\"progress progress--thin\" role=\"progressbar\" aria-label=\"Pagu " + O.escapeHtml(b.name) + "\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"" + Math.round(pct) + "\"><span class=\"progress__fill" + (warn ? " is-warn" : "") + "\" style=\"width:" + pct + "%\"></span></div>"
          + "<div class=\"entity-card__foot\"><span>Bulan: " + O.escapeHtml(O.formatMonth(d.latest)) + "</span>"
          + "<button class=\"text-link-btn\" type=\"button\" data-action=\"edit-budget\" data-id=\"" + O.escapeHtml(b.id) + "\">Ubah pagu</button>"
          + "</div></article>";
      }).join("");

      grid.innerHTML = cards
        + "<button class=\"card entity-card entity-card--new\" type=\"button\" id=\"add-budget-card\">"
        + "<span class=\"entity-card__add-title\">Tambah kategori anggaran</span>"
        + "<span class=\"entity-card__meta\">Buat batas pos baru</span></button>";

      var addCard = document.getElementById("add-budget-card");
      if (addCard) addCard.addEventListener("click", openNewBudget);

      var latestDate = O.latestTransactionDate(d.txs);
      setText("status-title", warnNames.length ? "Ada kategori mendekati batas" : "Status anggaran terkendali");
      setText("status-text", warnNames.length
        ? "Perhatikan: " + warnNames.join(", ") + ". Kategori ini sudah melewati ambang " + threshold + "%."
        : "Semua kategori masih di bawah ambang peringatan " + threshold + "%.");
      setText("status-period-text", latestDate ? "Data terakhir " + O.formatDate(latestDate) + ". Realisasi memakai bulan tersebut." : "");

      /* Perkiraan sederhana dari rata-rata harian bulan berjalan. */
      var outMonth = O.sumFor(d.txs, d.latest, "Pengeluaran");
      var lastDay = latestDate ? O.parseLocalDate(latestDate).getDate() : 1;
      var daysInMonth = latestDate ? new Date(O.parseLocalDate(latestDate).getFullYear(), O.parseLocalDate(latestDate).getMonth() + 1, 0).getDate() : 30;
      var avgDay = lastDay > 0 ? outMonth / lastDay : 0;
      var leftDays = Math.max(0, daysInMonth - lastDay);
      var projected = avgDay * leftDays;
      setText("advisor-text", "Rata-rata pengeluaran " + (latestDate ? O.formatMonth(d.latest) : "bulan ini") + " adalah "
        + O.formatMoney(Math.round(avgDay)) + " per hari dari " + lastDay + " hari data. "
        + "Dengan sisa " + leftDays + " hari, perkiraan pengeluaran tambahan sekitar " + O.formatMoney(Math.round(projected))
        + ". Sisa pagu saat ini " + O.formatMoney(remaining) + ".");
    }

    function openNewBudget() {
      fillCategoryList();
      document.getElementById("nb-name").value = "";
      document.getElementById("nb-category").value = "";
      document.getElementById("nb-limit").value = "1000000";
      setError("nb-name", "err-nb-name", "");
      setError("nb-limit", "err-nb-limit", "");
      O.openModal(document.getElementById("new-budget-modal"));
      window.setTimeout(function () { document.getElementById("nb-name").focus(); }, 30);
    }

    function fillCategoryList() {
      var list = document.getElementById("cat-list");
      if (!list) return;
      var names = {};
      O.getTransactions().forEach(function (t) { if (t.category) names[t.category] = true; });
      list.innerHTML = Object.keys(names).sort().map(function (c) {
        return '<option value="' + O.escapeHtml(c) + '">';
      }).join("");
    }

    var openBtn = document.getElementById("open-new-budget");
    if (openBtn) openBtn.addEventListener("click", openNewBudget);

    grid.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-action='edit-budget']");
      if (!btn) return;
      var budget = O.getBudgets().find(function (b) { return b.id === btn.getAttribute("data-id"); });
      if (!budget) return;
      document.getElementById("budget-id").value = budget.id;
      document.getElementById("budget-modal-title").textContent = "Ubah pagu: " + budget.name;
      document.getElementById("budget-modal-text").textContent = "Atur batas bulanan " + budget.name + ".";
      document.getElementById("budget-limit").value = String(budget.limit || "");
      setError("budget-limit", "err-budget-limit", "");
      O.openModal(document.getElementById("budget-modal"));
    });

    document.getElementById("budget-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var id = document.getElementById("budget-id").value;
      var limitEl = document.getElementById("budget-limit");
      var limit = Number(limitEl.value);
      if (!(limit > 0)) { setError("budget-limit", "err-budget-limit", "Isi batas pagu lebih dari 0."); limitEl.focus(); return; }
      setError("budget-limit", "err-budget-limit", "");
      O.saveBudgets(O.getBudgets().map(function (b) { return b.id === id ? Object.assign({}, b, { limit: limit }) : b; }));
      O.closeModal(document.getElementById("budget-modal"));
      render();
      O.showToast("Pagu anggaran diperbarui.");
    });

    document.getElementById("new-budget-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var nameEl = document.getElementById("nb-name");
      var catEl = document.getElementById("nb-category");
      var limitEl = document.getElementById("nb-limit");
      var name = nameEl.value.trim();
      var limit = Number(limitEl.value);
      var ok = true;
      ok = setError("nb-name", "err-nb-name", !name ? "Isi nama anggaran dulu." : "") && ok;
      ok = setError("nb-limit", "err-nb-limit", !(limit > 0) ? "Isi batas pagu lebih dari 0." : "") && ok;
      if (!ok) { (!name ? nameEl : limitEl).focus(); return; }
      var key = catEl.value.trim() || name;
      var budgets = O.getBudgets();
      budgets.push({ id: "b-" + Date.now(), name: name, categoryKey: key, limit: limit });
      O.saveBudgets(budgets);
      O.closeModal(document.getElementById("new-budget-modal"));
      render();
      O.showToast("Anggaran \"" + name + "\" disimpan.");
    });

    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
