/* Data master: cari, saring, detail, ubah, dan hapus transaksi. */
(function () {
  "use strict";
  var O = window.Oleona;

  function init() {
    var tbody = document.getElementById("tx-rows");
    if (!tbody) return;
    var search = document.getElementById("search-input");
    var typeFilter = document.getElementById("filter-type");
    var catFilter = document.getElementById("filter-category");
    var resetBtn = document.getElementById("filter-reset");
    var resultCount = document.getElementById("result-count");
    var empty = document.getElementById("table-empty");
    var emptyTitle = document.getElementById("empty-title");
    var emptyMessage = document.getElementById("empty-message");
    var printBtn = document.getElementById("btn-print");
    var params = new URLSearchParams(window.location.search);

    function categoryNames() {
      var names = {};
      O.getBudgets().forEach(function (b) { if (b.categoryKey) names[b.categoryKey] = true; });
      O.getTransactions().forEach(function (t) { if (t.category) names[t.category] = true; });
      return Object.keys(names).sort();
    }

    function fillCategories(selected) {
      if (!catFilter) return;
      var keep = selected || catFilter.value || "";
      catFilter.innerHTML = '<option value="">Semua kategori</option>' + categoryNames().map(function (c) {
        return '<option value="' + O.escapeHtml(c) + '"' + (c === keep ? " selected" : "") + ">" + O.escapeHtml(c) + "</option>";
      }).join("");
    }

    function getFiltered(all) {
      var q = (search.value || "").trim().toLowerCase();
      var type = typeFilter.value || "";
      var cat = catFilter.value || "";
      return all.filter(function (t) {
        if (type && t.type !== type) return false;
        if (cat && t.category !== cat) return false;
        if (q) {
          var hay = [t.title, t.subtitle, t.category, t.notes, t.status].join(" ").toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        }
        return true;
      });
    }

    function isFiltered() {
      return Boolean(search.value.trim() || typeFilter.value || catFilter.value);
    }

    function render() {
      var all = O.getTransactions();
      var filtered = getFiltered(all);
      resetBtn.hidden = !isFiltered();
      resultCount.textContent = "Menampilkan " + filtered.length + " dari " + all.length + " transaksi.";

      if (!filtered.length) {
        tbody.innerHTML = "";
        empty.hidden = false;
        if (!all.length) {
          emptyTitle.textContent = "Belum ada transaksi";
          emptyMessage.textContent = "Transaksi yang kamu catat akan muncul di tabel ini. Mulai dari tombol tambah transaksi.";
        } else {
          emptyTitle.textContent = "Tidak ada hasil untuk filter ini";
          emptyMessage.textContent = "Coba kata kunci lain, atau atur ulang filter untuk melihat semua transaksi.";
        }
        return;
      }
      empty.hidden = true;

      tbody.innerHTML = filtered.map(function (t) {
        var isIn = t.type === "Pemasukan";
        var statusClass = t.status === "Sukses" ? "badge--ok" : t.status === "Pending" ? "badge--violet" : "badge--warn";
        return "<tr>"
          + "<td>" + O.escapeHtml(O.formatDate(t.date)) + "</td>"
          + "<td><span class=\"tx-cell__title\">" + O.escapeHtml(t.title) + "</span>"
          + (t.subtitle ? "<span class=\"tx-cell__sub\">" + O.escapeHtml(t.subtitle) + "</span>" : "")
          + "</td>"
          + "<td><span class=\"badge badge--muted\">" + O.escapeHtml(t.category) + "</span></td>"
          + "<td><span class=\"badge " + (isIn ? "badge--income" : "badge--expense") + "\">" + O.escapeHtml(t.type) + "</span></td>"
          + "<td class=\"tx-amount " + (isIn ? "amount-in" : "amount-out") + "\">" + (isIn ? "+" : "-") + O.escapeHtml(O.formatMoney(t.amount)) + "</td>"
          + "<td><span class=\"badge " + statusClass + "\">" + O.escapeHtml(t.status || "Sukses") + "</span></td>"
          + "<td class=\"no-print\"><span class=\"table-actions\">"
          + "<button class=\"icon-btn\" type=\"button\" data-action=\"detail\" data-id=\"" + O.escapeHtml(t.id) + "\" aria-label=\"Lihat detail " + O.escapeHtml(t.title) + "\" title=\"Detail\">" + eyeIcon() + "</button>"
          + "<a class=\"icon-btn\" href=\"../pages/form.html?id=" + encodeURIComponent(t.id) + "\" aria-label=\"Ubah " + O.escapeHtml(t.title) + "\" title=\"Ubah\">" + pencilIcon() + "</a>"
          + "<button class=\"icon-btn icon-btn--danger\" type=\"button\" data-action=\"delete\" data-id=\"" + O.escapeHtml(t.id) + "\" aria-label=\"Hapus " + O.escapeHtml(t.title) + "\" title=\"Hapus\">" + trashIcon() + "</button>"
          + "</span></td></tr>";
      }).join("");
    }

    function iconSvg(paths) {
      return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths + "</svg>";
    }
    function eyeIcon() { return iconSvg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'); }
    function pencilIcon() { return iconSvg('<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'); }
    function trashIcon() { return iconSvg('<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14M10 11v6M14 11v6"/>'); }

    function openDetail(tx) {
      var modal = document.getElementById("detail-modal");
      if (!modal || !tx) return;
      var isIn = tx.type === "Pemasukan";
      document.getElementById("detail-title").textContent = tx.title || "Detail transaksi";
      document.getElementById("detail-sub").textContent = tx.subtitle || "Rincian satu transaksi dari buku kas.";
      document.getElementById("detail-date").textContent = O.formatDate(tx.date);
      var amountEl = document.getElementById("detail-amount");
      amountEl.textContent = (isIn ? "+" : "-") + O.formatMoney(tx.amount);
      amountEl.className = isIn ? "amount-in" : "amount-out";
      document.getElementById("detail-category").textContent = tx.category || "-";
      document.getElementById("detail-type").textContent = tx.type || "-";
      document.getElementById("detail-status").textContent = tx.status || "Sukses";
      document.getElementById("detail-notes").textContent = tx.notes || "Tidak ada catatan.";
      document.getElementById("detail-edit-link").href = "../pages/form.html?id=" + encodeURIComponent(tx.id);
      O.openModal(modal);
    }

    tbody.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-action]");
      if (!btn) return;
      var tx = O.getTransactions().find(function (t) { return t.id === btn.getAttribute("data-id"); });
      if (!tx) return;
      if (btn.getAttribute("data-action") === "detail") {
        openDetail(tx);
      } else if (btn.getAttribute("data-action") === "delete") {
        O.openConfirm({
          title: "Hapus transaksi?",
          message: "Transaksi \"" + tx.title + "\" sebesar " + O.formatMoney(tx.amount) + " akan dihapus dari buku kas. Tindakan ini tidak bisa dibatalkan.",
          okLabel: "Hapus transaksi",
          onConfirm: function () {
            var next = O.getTransactions().filter(function (t) { return t.id !== tx.id; });
            O.saveTransactions(next);
            fillCategories();
            render();
            O.showToast("Transaksi \"" + tx.title + "\" dihapus.");
          }
        });
      }
    });

    var debounce = null;
    search.addEventListener("input", function () {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(render, 150);
    });
    typeFilter.addEventListener("change", render);
    catFilter.addEventListener("change", render);
    resetBtn.addEventListener("click", function () {
      search.value = "";
      typeFilter.value = "";
      catFilter.value = "";
      render();
      search.focus();
    });
    var form = document.getElementById("filter-form");
    form.addEventListener("submit", function (e) { e.preventDefault(); render(); });
    if (printBtn) printBtn.addEventListener("click", function () { window.print(); });

    if (params.get("q")) search.value = params.get("q");
    if (params.get("type")) typeFilter.value = params.get("type");
    fillCategories(params.get("category") || "");
    render();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
