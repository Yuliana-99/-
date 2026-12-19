/* Inti sisi klien Oleona Finance Tracking.
   Berisi penyimpanan localStorage, perhitungan dari satu sumber data,
   modal dan toast bersama, toggle sidebar, dan proteksi sesi login. */
(function () {
  "use strict";

  var KEYS = {
    transactions: "oleona_transactions",
    budgets: "oleona_budgets",
    goals: "oleona_goals",
    settings: "oleona_settings",
    session: "oleona_session",
    email: "oleona_remembered_email",
    collapsed: "oleona_nav_collapsed"
  };

  var CURRENCIES = {
    IDR: { symbol: "Rp", rate: 1, locale: "id-ID" },
    USD: { symbol: "$", rate: 16000, locale: "en-US" },
    SGD: { symbol: "S$", rate: 12000, locale: "en-SG" }
  };

  function load(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch (err) {
      return fallback;
    }
  }

  function save(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* Penyimpanan penuh atau mode privat: aplikasi tetap tampil dengan data memori. */
    }
  }

  function seedIfEmpty() {
    var seed = window.OLEONA_SEED;
    if (!seed) return;
    if (!window.localStorage.getItem(KEYS.transactions)) save(KEYS.transactions, seed.transactions);
    if (!window.localStorage.getItem(KEYS.budgets)) save(KEYS.budgets, seed.budgets);
    if (!window.localStorage.getItem(KEYS.goals)) save(KEYS.goals, seed.goals);
    if (!window.localStorage.getItem(KEYS.settings)) save(KEYS.settings, seed.settings);
  }

  function getSettings() {
    var seed = window.OLEONA_SEED ? window.OLEONA_SEED.settings : {};
    var stored = load(KEYS.settings, {});
    var merged = {};
    for (var k in seed) merged[k] = seed[k];
    for (var k2 in stored) merged[k2] = stored[k2];
    if (!CURRENCIES[merged.currency]) merged.currency = "IDR";
    var t = Number(merged.threshold);
    merged.threshold = t >= 50 && t <= 100 ? t : 85;
    return merged;
  }

  function saveSettings(patch) {
    var next = getSettings();
    for (var k in patch) next[k] = patch[k];
    save(KEYS.settings, next);
    applyUserLabels(next);
    return next;
  }

  function getTransactions() {
    var data = load(KEYS.transactions, []);
    if (!Array.isArray(data)) return [];
    return data.slice().sort(function (a, b) {
      return String(b.date || "").localeCompare(String(a.date || ""));
    });
  }

  function getBudgets() {
    var data = load(KEYS.budgets, []);
    return Array.isArray(data) ? data : [];
  }

  function getGoals() {
    var data = load(KEYS.goals, []);
    return Array.isArray(data) ? data : [];
  }

  function formatMoney(amount) {
    var settings = getSettings();
    var cur = CURRENCIES[settings.currency] || CURRENCIES.IDR;
    var value = Math.round(Number(amount || 0) / cur.rate);
    var formatted = new window.Intl.NumberFormat(cur.locale, { maximumFractionDigits: 0 }).format(value);
    return cur.symbol + formatted;
  }

  function parseLocalDate(iso) {
    var parts = String(iso || "").split("-");
    if (parts.length !== 3) return null;
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return isNaN(d.getTime()) ? null : d;
  }

  function formatDate(iso) {
    var d = parseLocalDate(iso);
    if (!d) return String(iso || "-");
    return new window.Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(d);
  }

  function monthKey(iso) {
    return String(iso || "").slice(0, 7);
  }

  function formatMonth(key) {
    var d = parseLocalDate(key + "-01");
    if (!d) return key || "-";
    return new window.Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric" }).format(d);
  }

  function shiftMonth(key, delta) {
    var parts = String(key).split("-");
    var d = new Date(Number(parts[0]), Number(parts[1]) - 1 + delta, 1);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, "0");
    return y + "-" + m;
  }

  function latestMonthKey(txs) {
    var list = txs && txs.length ? txs : getTransactions();
    var keys = list.map(function (t) { return monthKey(t.date); }).filter(Boolean).sort();
    return keys.length ? keys[keys.length - 1] : monthKey(new Date().toISOString().slice(0, 10));
  }

  function latestTransactionDate(txs) {
    var list = txs && txs.length ? txs : getTransactions();
    if (!list.length) return null;
    return list[0].date;
  }

  function sumFor(txs, month, type) {
    return txs.reduce(function (acc, t) {
      if (month && monthKey(t.date) !== month) return acc;
      if (type && t.type !== type) return acc;
      return acc + Number(t.amount || 0);
    }, 0);
  }

  function netThrough(txs, month) {
    return txs.reduce(function (acc, t) {
      if (month && monthKey(t.date) > month) return acc;
      return acc + (t.type === "Pemasukan" ? Number(t.amount || 0) : -Number(t.amount || 0));
    }, 0);
  }

  function saldoAwal() {
    return window.OLEONA_SEED ? Number(window.OLEONA_SEED.saldoAwal || 0) : 0;
  }

  function monthlySeries(txs) {
    var map = {};
    txs.forEach(function (t) {
      var k = monthKey(t.date);
      if (!k) return;
      if (!map[k]) map[k] = { key: k, label: formatMonth(k), in: 0, out: 0, surplus: 0, count: 0 };
      if (t.type === "Pemasukan") map[k].in += Number(t.amount || 0);
      else map[k].out += Number(t.amount || 0);
      map[k].count += 1;
    });
    return Object.keys(map).sort().map(function (k) {
      map[k].surplus = map[k].in - map[k].out;
      return map[k];
    });
  }

  function byCategory(txs) {
    var map = {};
    txs.forEach(function (t) {
      var cat = t.category || "Lainnya";
      if (!map[cat]) map[cat] = { category: cat, in: 0, out: 0, net: 0, count: 0 };
      if (t.type === "Pemasukan") map[cat].in += Number(t.amount || 0);
      else map[cat].out += Number(t.amount || 0);
      map[cat].count += 1;
      map[cat].net = map[cat].in - map[cat].out;
    });
    return Object.keys(map).sort().map(function (k) { return map[k]; });
  }

  function spentForBudget(budget, txs, month) {
    var list = txs || getTransactions();
    var m = month || latestMonthKey(list);
    return list.reduce(function (acc, t) {
      if (t.type !== "Pengeluaran") return acc;
      if (t.category !== budget.categoryKey) return acc;
      if (monthKey(t.date) !== m) return acc;
      return acc + Number(t.amount || 0);
    }, 0);
  }

  function escapeHtml(value) {
    return String(value === null || value === undefined ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function percent(part, whole) {
    if (!whole) return 0;
    return Math.round((Number(part) / Number(whole)) * 1000) / 10;
  }

  function deltaText(current, previous, lowerIsBetter) {
    if (!previous) return "Tidak ada data bulan sebelumnya.";
    var pct = percent(current - previous, Math.abs(previous));
    var arrow = pct > 0 ? "Naik" : pct < 0 ? "Turun" : "Tetap";
    var sentence = arrow + " " + Math.abs(pct).toLocaleString("id-ID") + "% dari bulan lalu";
    if (pct === 0) return sentence + ".";
    var good = lowerIsBetter ? pct < 0 : pct > 0;
    return sentence + (good ? " (lebih baik)" : " (perlu diperhatikan)") + ".";
  }

  function initials(name) {
    var parts = String(name || "Admin Oleona").trim().split(/\s+/).filter(Boolean);
    var a = parts[0] ? parts[0].charAt(0) : "A";
    var b = parts.length > 1 ? parts[1].charAt(0) : (parts[0] ? parts[0].charAt(1) || "" : "");
    return (a + b).toUpperCase();
  }

  function applyUserLabels(settings) {
    var s = settings || getSettings();
    var userName = s.name || "Admin Oleona";
    var avatarSrc = rootPrefix() + "assets/img/avatar.jpg";
    document.querySelectorAll(".js-user-name").forEach(function (el) { el.textContent = userName; });
    document.querySelectorAll(".js-user-email").forEach(function (el) { el.textContent = s.email || ""; });
    document.querySelectorAll(".avatar").forEach(function (el) {
      var img = el.querySelector("img");
      if (!img) {
        el.innerHTML = '<img src="' + escapeHtml(avatarSrc) + '" alt="' + escapeHtml(userName) + '">';
      } else {
        img.alt = userName;
      }
    });
  }

  /* Toast */
  var toastTimer = null;
  function showToast(message) {
    var toast = document.getElementById("toast");
    var text = document.getElementById("toast-message");
    if (!toast || !text) return;
    text.textContent = message;
    toast.hidden = false;
    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toast.hidden = true; }, 3200);
  }

  /* Modal dengan jebakan fokus dasar dan pengembalian fokus */
  var lastFocused = null;
  var modalKeyHandler = null;

  function focusables(container) {
    return Array.prototype.slice.call(
      container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (el) { return el.offsetParent !== null || el === document.activeElement; });
  }

  function openModal(backdrop) {
    if (!backdrop) return;
    lastFocused = document.activeElement;
    backdrop.hidden = false;
    document.body.style.overflow = "hidden";
    if (modalKeyHandler) document.removeEventListener("keydown", modalKeyHandler, true);
    modalKeyHandler = function (event) {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal(backdrop);
      } else if (event.key === "Tab") {
        var items = focusables(backdrop);
        if (!items.length) return;
        var first = items[0];
        var last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", modalKeyHandler, true);
    backdrop.addEventListener("mousedown", backdropClick);
    window.setTimeout(function () {
      var items = focusables(backdrop);
      var target = backdrop.querySelector("[data-autofocus]") || items[0];
      if (target) target.focus();
    }, 0);
  }

  function backdropClick(event) {
    if (event.target === event.currentTarget) closeModal(event.currentTarget);
  }

  function closeModal(backdrop) {
    if (!backdrop) return;
    backdrop.hidden = true;
    backdrop.removeEventListener("mousedown", backdropClick);
    if (modalKeyHandler) {
      document.removeEventListener("keydown", modalKeyHandler, true);
      modalKeyHandler = null;
    }
    document.body.style.overflow = "";
    if (lastFocused && typeof lastFocused.focus === "function") lastFocused.focus();
  }

  function bindModalCloseButtons(root) {
    (root || document).querySelectorAll("[data-close-modal]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var backdrop = btn.closest(".modal-backdrop");
        if (backdrop) closeModal(backdrop);
      });
    });
  }

  /* Modal konfirmasi bersama */
  var confirmCallback = null;
  function openConfirm(options) {
    var modal = document.getElementById("confirm-modal");
    if (!modal) {
      if (window.confirm(options.message || options.title) && options.onConfirm) options.onConfirm();
      return;
    }
    document.getElementById("confirm-title").textContent = options.title || "Konfirmasi";
    document.getElementById("confirm-message").textContent = options.message || "";
    var ok = document.getElementById("confirm-ok");
    ok.textContent = options.okLabel || "Hapus";
    confirmCallback = options.onConfirm || null;
    openModal(modal);
    var cancel = document.getElementById("confirm-cancel");
    if (cancel) window.setTimeout(function () { cancel.focus(); }, 0);
  }

  function bindConfirm() {
    var ok = document.getElementById("confirm-ok");
    var cancel = document.getElementById("confirm-cancel");
    var modal = document.getElementById("confirm-modal");
    if (cancel && modal) cancel.addEventListener("click", function () { closeModal(modal); });
    if (ok && modal) {
      ok.addEventListener("click", function () {
        var cb = confirmCallback;
        confirmCallback = null;
        closeModal(modal);
        if (cb) cb();
      });
    }
  }

  function downloadText(filename, content, type) {
    var blob = new Blob([content], { type: type || "text/plain;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 500);
  }

  function csvEscape(value) {
    var s = String(value === null || value === undefined ? "" : value);
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function rootPrefix() {
    return window.location.pathname.indexOf("/pages/") !== -1 ? "../" : "";
  }

  function requireSession() {
    var page = document.body.getAttribute("data-page");
    if (page !== "admin") return;
    if (!load(KEYS.session, null)) {
      window.location.href = rootPrefix() + "index.html";
    }
  }

  function bindLogout() {
    document.querySelectorAll(".js-logout").forEach(function (btn) {
      btn.addEventListener("click", function () {
        try { window.localStorage.removeItem(KEYS.session); } catch (err) {}
        window.location.href = rootPrefix() + "index.html";
      });
    });
  }

  function bindSidebar() {
    var toggle = document.getElementById("nav-toggle");
    var sidebarEl = document.getElementById("sidebar");
    var scrim = document.getElementById("nav-scrim");
    if (!toggle || !sidebarEl) return;

    var mobile = window.matchMedia("(max-width: 1023px)");
    try {
      if (window.localStorage.getItem(KEYS.collapsed) === "1" && !mobile.matches) {
        document.body.classList.add("nav-collapsed");
      }
    } catch (err) {}

    function syncScrim() {
      if (scrim) scrim.hidden = !document.body.classList.contains("nav-open");
      toggle.setAttribute("aria-expanded", mobile.matches
        ? String(document.body.classList.contains("nav-open"))
        : "true");
    }

    toggle.addEventListener("click", function () {
      if (mobile.matches) {
        document.body.classList.toggle("nav-open");
      } else {
        var collapsed = document.body.classList.toggle("nav-collapsed");
        try { window.localStorage.setItem(KEYS.collapsed, collapsed ? "1" : "0"); } catch (err) {}
      }
      syncScrim();
    });

    if (scrim) {
      scrim.addEventListener("click", function () {
        document.body.classList.remove("nav-open");
        syncScrim();
      });
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && document.body.classList.contains("nav-open")) {
        document.body.classList.remove("nav-open");
        syncScrim();
        toggle.focus();
      }
    });

    mobile.addEventListener("change", function () {
      document.body.classList.remove("nav-open");
      syncScrim();
    });

    syncScrim();
  }

  function bindPeriodLabel() {
    var el = document.getElementById("period-label");
    if (!el) return;
    var txs = getTransactions();
    el.textContent = txs.length ? "Data terakhir: " + formatMonth(latestMonthKey(txs)) : "Belum ada data";
  }

  function bindYear() {
    document.querySelectorAll(".js-year").forEach(function (el) {
      el.textContent = String(new Date().getFullYear());
    });
  }

  function resetAllData() {
    [KEYS.transactions, KEYS.budgets, KEYS.goals, KEYS.settings].forEach(function (k) {
      try { window.localStorage.removeItem(k); } catch (err) {}
    });
    seedIfEmpty();
  }

  function exportBackup() {
    var payload = {
      exportedAt: new Date().toISOString(),
      saldoAwal: saldoAwal(),
      transactions: getTransactions(),
      budgets: getBudgets(),
      goals: getGoals(),
      settings: getSettings()
    };
    downloadText("oleona-cadangan.json", JSON.stringify(payload, null, 2), "application/json;charset=utf-8");
  }

  function initCommon() {
    seedIfEmpty();
    requireSession();
    applyUserLabels();
    bindModalCloseButtons(document);
    bindConfirm();
    bindSidebar();
    bindLogout();
    bindPeriodLabel();
    bindYear();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCommon);
  } else {
    initCommon();
  }

  window.Oleona = {
    keys: KEYS,
    load: load,
    save: save,
    seedIfEmpty: seedIfEmpty,
    resetAllData: resetAllData,
    exportBackup: exportBackup,
    getSettings: getSettings,
    saveSettings: saveSettings,
    getTransactions: getTransactions,
    getBudgets: getBudgets,
    getGoals: getGoals,
    saveTransactions: function (v) { save(KEYS.transactions, v); },
    saveBudgets: function (v) { save(KEYS.budgets, v); },
    saveGoals: function (v) { save(KEYS.goals, v); },
    setSession: function (v) { save(KEYS.session, v); },
    getSession: function () { return load(KEYS.session, null); },
    clearSession: function () { try { window.localStorage.removeItem(KEYS.session); } catch (e) {} },
    rememberEmail: function (v) { try { window.localStorage.setItem(KEYS.email, v); } catch (e) {} },
    rememberedEmail: function () { try { return window.localStorage.getItem(KEYS.email) || ""; } catch (e) { return ""; } },
    formatMoney: formatMoney,
    formatDate: formatDate,
    formatMonth: formatMonth,
    monthKey: monthKey,
    shiftMonth: shiftMonth,
    parseLocalDate: parseLocalDate,
    latestMonthKey: latestMonthKey,
    latestTransactionDate: latestTransactionDate,
    sumFor: sumFor,
    netThrough: netThrough,
    saldoAwal: saldoAwal,
    monthlySeries: monthlySeries,
    byCategory: byCategory,
    spentForBudget: spentForBudget,
    escapeHtml: escapeHtml,
    percent: percent,
    deltaText: deltaText,
    initials: initials,
    applyUserLabels: applyUserLabels,
    showToast: showToast,
    openModal: openModal,
    closeModal: closeModal,
    openConfirm: openConfirm,
    downloadText: downloadText,
    csvEscape: csvEscape
  };
})();
