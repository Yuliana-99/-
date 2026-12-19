/* Formulir tambah dan ubah transaksi dengan validasi JavaScript. */
(function () {
  "use strict";
  var O = window.Oleona;

  function init() {
    var form = document.getElementById("tx-form");
    if (!form) return;
    var title = document.getElementById("tx-title");
    var merchant = document.getElementById("tx-merchant");
    var amount = document.getElementById("tx-amount");
    var date = document.getElementById("tx-date");
    var category = document.getElementById("tx-category");
    var status = document.getElementById("tx-status");
    var notes = document.getElementById("tx-notes");
    var notesCount = document.getElementById("notes-count");
    var alertBox = document.getElementById("form-alert");
    var submitBtn = document.getElementById("submit-btn");
    var params = new URLSearchParams(window.location.search);
    var editId = params.get("id");
    var editing = null;

    function categoryNames() {
      var names = {};
      O.getBudgets().forEach(function (b) { if (b.categoryKey) names[b.categoryKey] = true; });
      O.getTransactions().forEach(function (t) { if (t.category) names[t.category] = true; });
      ["Makanan", "Tagihan", "Transportasi", "Belanja", "Hiburan", "Kesehatan", "Gaji", "Lainnya"].forEach(function (c) { names[c] = true; });
      return Object.keys(names).sort();
    }

    function fillCategories(selected) {
      category.innerHTML = '<option value="">Pilih kategori</option>' + categoryNames().map(function (c) {
        return '<option value="' + O.escapeHtml(c) + '"' + (c === selected ? " selected" : "") + ">" + O.escapeHtml(c) + "</option>";
      }).join("");
    }

    function setError(input, errorId, message) {
      var box = document.getElementById(errorId);
      if (box) {
        box.textContent = message || "";
        box.hidden = !message;
      }
      if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
      return !message;
    }

    function validateTitle() {
      var v = title.value.trim();
      if (!v) return "Isi nama transaksi. Contoh: Makan siang tim";
      if (v.length < 3) return "Nama transaksi minimal 3 karakter.";
      return "";
    }

    function validateAmount() {
      var raw = amount.value.trim();
      if (!raw) return "Isi nominal dulu. Contoh: 150000";
      var n = Number(raw);
      if (isNaN(n)) return "Nominal harus berupa angka. Isi tanpa titik atau koma.";
      if (n <= 0) return "Nominal harus lebih dari 0.";
      if (!Number.isInteger(n)) return "Nominal harus bilangan bulat rupiah.";
      return "";
    }

    function todayIso() {
      var d = new Date();
      var p = function (n) { return String(n).padStart(2, "0"); };
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
    }

    function validateDate() {
      if (!date.value) return "Pilih tanggal transaksi dulu.";
      if (date.value > todayIso()) return "Tanggal tidak boleh di masa depan. Pilih hari ini atau sebelumnya.";
      return "";
    }

    function validateCategory() {
      if (!category.value) return "Pilih kategori agar laporan per kategori tetap rapi.";
      return "";
    }

    function validateAll(focusFirst) {
      var results = [
        { ok: setError(title, "err-title", validateTitle()), el: title },
        { ok: setError(amount, "err-amount", validateAmount()), el: amount },
        { ok: setError(date, "err-date", validateDate()), el: date },
        { ok: setError(category, "err-category", validateCategory()), el: category }
      ];
      var firstBad = results.find(function (r) { return !r.ok; });
      if (firstBad && focusFirst) firstBad.el.focus();
      return !firstBad;
    }

    title.addEventListener("blur", function () { setError(title, "err-title", validateTitle()); });
    amount.addEventListener("blur", function () { setError(amount, "err-amount", validateAmount()); });
    date.addEventListener("blur", function () { setError(date, "err-date", validateDate()); });
    category.addEventListener("change", function () { setError(category, "err-category", validateCategory()); });
    notes.addEventListener("input", function () {
      if (notesCount) notesCount.textContent = String(notes.value.length);
    });

    if (editId) {
      editing = O.getTransactions().find(function (t) { return t.id === editId; }) || null;
      if (!editing) {
        alertBox.hidden = false;
        submitBtn.disabled = true;
        fillCategories("");
        date.value = todayIso();
        date.max = todayIso();
        return;
      }
      document.getElementById("form-title").textContent = "Ubah transaksi";
      document.getElementById("form-subtitle").textContent = "Perbarui isian, lalu simpan. Dashboard dan laporan ikut berubah.";
      document.getElementById("submit-label").textContent = "Simpan perubahan";
      document.title = "Ubah transaksi | Oleona Finance Tracking";
      title.value = editing.title || "";
      merchant.value = editing.subtitle || "";
      amount.value = String(editing.amount || "");
      date.value = editing.date || "";
      status.value = editing.status || "Sukses";
      notes.value = editing.notes || "";
      if (notesCount) notesCount.textContent = String(notes.value.length);
      var radio = form.querySelector('input[name="tx_type"][value="' + editing.type + '"]');
      if (radio) radio.checked = true;
      fillCategories(editing.category || "");
    } else {
      fillCategories("");
      date.value = todayIso();
    }
    date.max = todayIso();

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (!validateAll(true)) {
        O.showToast("Periksa kembali formulir. Ada isian yang belum valid.");
        return;
      }
      var typeEl = form.querySelector('input[name="tx_type"]:checked');
      var now = new Date();
      var timeText = new window.Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(now) + " WIB";
      var record = {
        id: editing ? editing.id : "tx-" + Date.now(),
        date: date.value,
        time: timeText,
        title: title.value.trim(),
        subtitle: merchant.value.trim(),
        category: category.value,
        type: typeEl ? typeEl.value : "Pengeluaran",
        amount: Math.round(Number(amount.value)),
        status: status.value,
        notes: notes.value.trim()
      };

      var all = O.getTransactions();
      if (editing) {
        all = all.map(function (t) { return t.id === editing.id ? record : t; });
        O.saveTransactions(all);
        O.showToast("Perubahan transaksi disimpan.");
      } else {
        all.unshift(record);
        O.saveTransactions(all);
        O.showToast("Transaksi \"" + record.title + "\" disimpan.");
      }
      window.setTimeout(function () { window.location.href = "../pages/data-master.html"; }, 650);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
