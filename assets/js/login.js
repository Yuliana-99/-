/* Login contoh sisi klien. Tidak ada server, jadi sesi hanya penanda di browser. */
(function () {
  "use strict";
  var O = window.Oleona;

  function setError(inputId, errorId, message) {
    var input = document.getElementById(inputId);
    var box = document.getElementById(errorId);
    if (box) {
      box.textContent = message || "";
      box.hidden = !message;
    }
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
    return !message;
  }

  function init() {
    var form = document.getElementById("login-form");
    if (!form) return;
    var email = document.getElementById("login-email");
    var password = document.getElementById("login-password");
    var show = document.getElementById("show-password");
    var remember = document.getElementById("remember-me");
    var summary = document.getElementById("login-error");
    var summaryText = document.getElementById("login-error-text");

    var remembered = O.rememberedEmail();
    if (remembered && email) {
      email.value = remembered;
      if (remember) remember.checked = true;
    }

    if (show) {
      show.addEventListener("change", function () {
        password.type = show.checked ? "text" : "password";
      });
    }

    var demoBtn = document.getElementById("btn-demo-fill");
    if (demoBtn) {
      demoBtn.addEventListener("click", function () {
        email.value = "admin@oleona.id";
        password.value = "admin123";
        setError("login-email", "err-email", "");
        setError("login-password", "err-password", "");
        summary.hidden = true;
        password.focus();
      });
    }

    function validateField(input, kind) {
      if (kind === "email") {
        var v = input.value.trim();
        if (!v) return "Isi email dulu. Contoh: admin@oleona.id";
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return "Email belum lengkap. Gunakan format nama@domain.id";
        return "";
      }
      if (!input.value) return "Isi kata sandi dulu.";
      if (input.value.length < 6) return "Kata sandi minimal 6 karakter. Tambahkan beberapa karakter lagi.";
      return "";
    }

    email.addEventListener("blur", function () { setError("login-email", "err-email", validateField(email, "email")); });
    password.addEventListener("blur", function () { setError("login-password", "err-password", validateField(password, "password")); });

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var okEmail = setError("login-email", "err-email", validateField(email, "email"));
      var okPass = setError("login-password", "err-password", validateField(password, "password"));
      if (!okEmail || !okPass) {
        summaryText.textContent = "Periksa email dan kata sandi, lalu coba lagi.";
        summary.hidden = false;
        (okEmail ? password : email).focus();
        return;
      }
      summary.hidden = true;
      if (remember && remember.checked) O.rememberEmail(email.value.trim());
      else O.rememberEmail("");
      O.setSession({ email: email.value.trim(), loginAt: new Date().toISOString(), mode: "demo-client-side" });
      O.showToast("Berhasil masuk. Membuka dashboard…");
      window.setTimeout(function () { window.location.href = "pages/dashboard.html"; }, 350);
    });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
