/* Pengaturan: profil dan preferensi tersimpan, cadangan JSON, reset data contoh. */
(function () {
  "use strict";
  var O = window.Oleona;

  function setError(inputId, errorId, message) {
    var input = document.getElementById(inputId);
    var box = document.getElementById(errorId);
    if (box) { box.textContent = message || ""; box.hidden = !message; }
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
    return !message;
  }

  function init() {
    var form = document.getElementById("settings-form");
    if (!form) return;
    var name = document.getElementById("set-name");
    var email = document.getElementById("set-email");
    var currency = document.getElementById("set-currency");
    var threshold = document.getElementById("set-threshold");
    var preview = document.getElementById("currency-preview");

    function fill() {
      var s = O.getSettings();
      name.value = s.name || "";
      email.value = s.email || "";
      currency.value = s.currency || "IDR";
      threshold.value = String(s.threshold || 85);
      document.getElementById("set-notify-budget").checked = Boolean(s.notifyBudget);
      document.getElementById("set-notify-daily").checked = Boolean(s.notifyDaily);
      document.getElementById("set-auto-save").checked = Boolean(s.autoSave);
      updatePreview();
    }

    function updatePreview() {
      if (!preview) return;
      var saved = O.getSettings();
      var testCurrency = currency.value;
      /* Hitung pratinjau dengan mata uang terpilih tanpa menyimpan dulu. */
      var rates = { IDR: 1, USD: 16000, SGD: 12000 };
      var symbols = { IDR: "Rp", USD: "$", SGD: "S$" };
      var locales = { IDR: "id-ID", USD: "en-US", SGD: "en-SG" };
      var rate = rates[testCurrency] || 1;
      preview.textContent = (symbols[testCurrency] || "Rp")
        + new window.Intl.NumberFormat(locales[testCurrency] || "id-ID", { maximumFractionDigits: 0 }).format(Math.round(13500000 / rate))
        + " (dari Rp13.500.000)";
      void saved;
    }

    currency.addEventListener("change", updatePreview);

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var okName = setError("set-name", "err-set-name", name.value.trim().length < 2 ? "Isi nama pengguna minimal 2 karakter." : "");
      var emailVal = email.value.trim();
      var okEmail = setError("set-email", "err-set-email", !emailVal ? "Isi email dulu." : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal) ? "Email belum lengkap. Gunakan format nama@domain.id" : "");
      var t = Number(threshold.value);
      var okT = setError("set-threshold", "err-set-threshold", !(t >= 50 && t <= 100) ? "Ambang harus antara 50 sampai 100." : "");
      if (!okName || !okEmail || !okT) {
        (!okName ? name : !okEmail ? email : threshold).focus();
        return;
      }
      O.saveSettings({
        name: name.value.trim(),
        email: emailVal,
        currency: currency.value,
        threshold: Math.round(t),
        notifyBudget: document.getElementById("set-notify-budget").checked,
        notifyDaily: document.getElementById("set-notify-daily").checked,
        autoSave: document.getElementById("set-auto-save").checked
      });
      updatePreview();
      O.showToast("Pengaturan disimpan.");
    });

    ["set-notify-budget", "set-notify-daily", "set-auto-save"].forEach(function (id) {
      document.getElementById(id).addEventListener("change", function () {
        fillFromToggleOnly();
      });
    });

    function fillFromToggleOnly() {
      /* Toggle langsung disimpan agar pilihan tidak hilang saat pindah halaman. */
      O.saveSettings({
        notifyBudget: document.getElementById("set-notify-budget").checked,
        notifyDaily: document.getElementById("set-notify-daily").checked,
        autoSave: document.getElementById("set-auto-save").checked
      });
    }

    var exportBtn = document.getElementById("btn-export-backup");
    if (exportBtn) {
      exportBtn.addEventListener("click", function () {
        O.exportBackup();
        O.showToast("Cadangan JSON diunduh.");
      });
    }

    var resetBtn = document.getElementById("btn-reset-data");
    if (resetBtn) {
      resetBtn.addEventListener("click", function () {
        O.openConfirm({
          title: "Kembalikan data contoh?",
          message: "Seluruh transaksi, anggaran, target, dan pengaturan saat ini akan diganti dengan data contoh bawaan. Tindakan ini tidak bisa dibatalkan.",
          okLabel: "Ya, kembalikan",
          onConfirm: function () {
            O.resetAllData();
            O.showToast("Data contoh dikembalikan. Memuat ulang halaman…");
            window.setTimeout(function () { window.location.reload(); }, 600);
          }
        });
      });
    }

    fill();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
