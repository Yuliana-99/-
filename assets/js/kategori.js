/* Kategori: kartu pagu dengan realisasi terhitung, tambah kategori, ubah pagu, hapus pagu. */
(function () {
  "use strict";
  var O = window.Oleona;

  function monogram(name) {
    var parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    var a = parts[0] ? parts[0].charAt(0) : "?";
    var b = parts.length > 1 ? parts[1].charAt(0) : (parts[0] ? parts[0].charAt(1) || "" : "");
    return (a + b).toUpperCase();
  }

  function setError(inputId, errorId, message) {
    var input = document.getElementById(inputId);
    var box = document.getElementById(errorId);
    if (box) { box.textContent = message || ""; box.hidden = !message; }
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
    return !message;
  }

  function init() {
    var grid = document.getElementById("category-grid");
    if (!grid) return;
    var empty = document.getElementById("category-empty");
    var settings = O.getSettings();
    var threshold = settings.threshold;

    function render() {
      var txs = O.getTransactions();
      var latest = O.latestMonthKey(txs);
      var budgets = O.getBudgets();
      if (empty) empty.hidden = budgets.length > 0;

      grid.innerHTML = budgets.map(function (b) {
        var spent = O.spentForBudget(b, txs, latest);
        var limit = Number(b.limit || 0);
        var pct = limit ? Math.min(100, O.percent(spent, limit)) : 0;
        var warn = pct >= threshold;
        var countAll = txs.filter(function (t) { return t.category === b.categoryKey; }).length;
        var remaining = Math.max(0, limit - spent);
        return "<article class=\"card entity-card\">"
          + "<div class=\"entity-card__head\"><div class=\"entity-card__id\">"
          + "<span class=\"entity-tile\" aria-hidden=\"true\">" + O.escapeHtml(monogram(b.name)) + "</span>"
          + "<div><h3 class=\"entity-card__name\">" + O.escapeHtml(b.name) + "</h3>"
          + "<p class=\"entity-card__meta\">" + countAll + " transaksi tercatat · " + O.escapeHtml(O.formatMonth(latest)) + "</p></div></div>"
          + "<span class=\"badge " + (warn ? "badge--warn" : "badge--ok") + "\">" + (warn ? "Mendekati batas" : "Aktif") + "</span></div>"
          + "<dl class=\"entity-card__body\">"
          + "<div class=\"entity-card__row\"><dt>Batas pagu</dt><dd>" + O.escapeHtml(O.formatMoney(limit)) + "</dd></div>"
          + "<div class=\"entity-card__row\"><dt>Realisasi bulan ini</dt><dd>" + O.escapeHtml(O.formatMoney(spent)) + "</dd></div>"
          + "<div class=\"entity-card__row\"><dt>Persentase</dt><dd>" + pct.toLocaleString("id-ID") + "%</dd></div>"
          + "</dl>"
          + "<div class=\"progress progress--thin\" role=\"progressbar\" aria-label=\"Pagu " + O.escapeHtml(b.name) + "\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"" + Math.round(pct) + "\"><span class=\"progress__fill" + (warn ? " is-warn" : "") + "\" style=\"width:" + pct + "%\"></span></div>"
          + "<div class=\"entity-card__foot\"><span>Sisa kuota<br><strong>" + O.escapeHtml(O.formatMoney(remaining)) + "</strong></span>"
          + "<span class=\"entity-card__actions\">"
          + "<button class=\"text-link-btn\" type=\"button\" data-action=\"edit-budget\" data-id=\"" + O.escapeHtml(b.id) + "\">Ubah pagu</button>"
          + "<button class=\"text-link-btn text-link-btn--danger\" type=\"button\" data-action=\"delete-budget\" data-id=\"" + O.escapeHtml(b.id) + "\">Hapus</button>"
          + "</span></div></article>";
      }).join("");
    }

    document.querySelectorAll(".js-open-category").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.getElementById("cat-name").value = "";
        document.getElementById("cat-limit").value = "1000000";
        setError("cat-name", "err-cat-name", "");
        setError("cat-limit", "err-cat-limit", "");
        O.openModal(document.getElementById("category-modal"));
        window.setTimeout(function () { document.getElementById("cat-name").focus(); }, 30);
      });
    });

    var catForm = document.getElementById("category-form");
    catForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var nameEl = document.getElementById("cat-name");
      var limitEl = document.getElementById("cat-limit");
      var name = nameEl.value.trim();
      var limit = Number(limitEl.value);
      var okName = setError("cat-name", "err-cat-name", !name ? "Isi nama kategori. Contoh: Donasi" : name.length < 2 ? "Nama kategori minimal 2 karakter." : "");
      var okLimit = setError("cat-limit", "err-cat-limit", limitEl.value.trim() && !(limit > 0) ? "Batas pagu harus lebih dari 0, atau kosongkan." : "");
      if (!okName || !okLimit) { (okName ? limitEl : nameEl).focus(); return; }
      var budgets = O.getBudgets();
      if (budgets.some(function (b) { return b.categoryKey.toLowerCase() === name.toLowerCase(); })) {
        setError("cat-name", "err-cat-name", "Kategori \"" + name + "\" sudah ada. Pilih nama lain.");
        nameEl.focus();
        return;
      }
      budgets.push({ id: "b-" + Date.now(), name: name, categoryKey: name, limit: limit > 0 ? limit : 1000000 });
      O.saveBudgets(budgets);
      O.closeModal(document.getElementById("category-modal"));
      render();
      O.showToast("Kategori \"" + name + "\" disimpan.");
    });

    var budgetForm = document.getElementById("budget-form");
    budgetForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var id = document.getElementById("budget-id").value;
      var limitEl = document.getElementById("budget-limit");
      var limit = Number(limitEl.value);
      if (!(limit > 0)) {
        setError("budget-limit", "err-budget-limit", "Isi batas pagu lebih dari 0.");
        limitEl.focus();
        return;
      }
      setError("budget-limit", "err-budget-limit", "");
      var next = O.getBudgets().map(function (b) { return b.id === id ? Object.assign({}, b, { limit: limit }) : b; });
      O.saveBudgets(next);
      O.closeModal(document.getElementById("budget-modal"));
      render();
      O.showToast("Pagu anggaran diperbarui.");
    });

    grid.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-action]");
      if (!btn) return;
      var budget = O.getBudgets().find(function (b) { return b.id === btn.getAttribute("data-id"); });
      if (!budget) return;
      var action = btn.getAttribute("data-action");
      if (action === "edit-budget") {
        document.getElementById("budget-id").value = budget.id;
        document.getElementById("budget-modal-title").textContent = "Ubah pagu: " + budget.name;
        document.getElementById("budget-limit").value = String(budget.limit || "");
        setError("budget-limit", "err-budget-limit", "");
        O.openModal(document.getElementById("budget-modal"));
      } else if (action === "delete-budget") {
        var used = O.getTransactions().some(function (t) { return t.category === budget.categoryKey; });
        O.openConfirm({
          title: "Hapus pagu kategori?",
          message: "Pagu \"" + budget.name + "\" akan dihapus." + (used ? " Transaksinya tetap tersimpan dan tetap bisa dipilih di form." : " Kategori ini belum dipakai transaksi."),
          okLabel: "Hapus pagu",
          onConfirm: function () {
            O.saveBudgets(O.getBudgets().filter(function (b) { return b.id !== budget.id; }));
            render();
            O.showToast("Pagu \"" + budget.name + "\" dihapus.");
          }
        });
      }
    });

    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
