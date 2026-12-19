/* Target finansial: setoran cepat, tambah target, hapus dengan konfirmasi, simulasi alokasi. */
(function () {
  "use strict";
  var O = window.Oleona;
  var activeDepositId = null;

  function setText(id, v) { var el = document.getElementById(id); if (el) el.textContent = v; }

  function setError(inputId, errorId, message) {
    var input = document.getElementById(inputId);
    var box = document.getElementById(errorId);
    if (box) { box.textContent = message || ""; box.hidden = !message; }
    if (input) input.setAttribute("aria-invalid", message ? "true" : "false");
    return !message;
  }

  function ring(pct) {
    var c = 264;
    var offset = c - (Math.min(100, pct) / 100) * c;
    return '<svg viewBox="0 0 100 100" aria-hidden="true">'
      + '<circle cx="50" cy="50" r="42" stroke="#262a37" stroke-width="9" fill="transparent"/>'
      + '<circle cx="50" cy="50" r="42" stroke="#7bd0ff" stroke-width="9" fill="transparent" stroke-dasharray="264" stroke-dashoffset="' + offset + '" stroke-linecap="round"/>'
      + "</svg>";
  }

  function init() {
    var container = document.getElementById("goals-container");
    if (!container) return;

    function renderGoals() {
      var goals = O.getGoals();
      var totalTarget = goals.reduce(function (a, g) { return a + Number(g.targetAmount || 0); }, 0);
      var totalSaved = goals.reduce(function (a, g) { return a + Number(g.currentAmount || 0); }, 0);
      var pct = totalTarget ? O.percent(totalSaved, totalTarget) : 0;

      setText("total-goal-amount", O.formatMoney(totalTarget));
      setText("total-saved-amount", O.formatMoney(totalSaved));
      setText("overall-goal-pct", pct.toLocaleString("id-ID") + "%");
      setText("active-goal-count", goals.length + " target aktif");
      var bar = document.getElementById("overall-goal-bar");
      if (bar) bar.style.width = Math.min(100, pct) + "%";

      var sortedByRemaining = goals.slice().sort(function (a, b) {
        return (Number(a.targetAmount) - Number(a.currentAmount)) - (Number(b.targetAmount) - Number(b.currentAmount));
      });
      var nearest = sortedByRemaining[0];
      if (nearest) {
        var rem = Math.max(0, Number(nearest.targetAmount) - Number(nearest.currentAmount));
        setText("nearest-goal-name", nearest.name);
        setText("nearest-goal-text", rem === 0 ? "Sudah tercapai" : "Sisa " + O.formatMoney(rem) + " · tenggat " + (nearest.deadlineText || "-"));
      } else {
        setText("nearest-goal-name", "-");
        setText("nearest-goal-text", "Belum ada target.");
      }

      var empty = document.getElementById("goals-empty");
      if (empty) empty.hidden = goals.length > 0;

      container.innerHTML = goals.map(function (g) {
        var target = Number(g.targetAmount || 0);
        var current = Number(g.currentAmount || 0);
        var p = target ? Math.min(100, O.percent(current, target)) : 0;
        var rem = Math.max(0, target - current);
        return "<article class=\"card entity-card\">"
          + "<div class=\"entity-card__head\"><div class=\"entity-card__id\">"
          + "<span class=\"entity-tile\">" + O.escapeHtml(O.initials(g.name)) + "</span>"
          + "<div><h3 class=\"entity-card__name\">" + O.escapeHtml(g.name) + "</h3>"
          + "<p class=\"entity-card__meta\">" + O.escapeHtml(g.category || "-") + "</p></div></div>"
          + "<span class=\"entity-card__actions\">"
          + "<span class=\"badge badge--muted\">" + O.escapeHtml(g.deadlineText || "-") + "</span>"
          + "<button class=\"icon-btn icon-btn--danger\" type=\"button\" data-action=\"delete-goal\" data-id=\"" + O.escapeHtml(g.id) + "\" aria-label=\"Hapus " + O.escapeHtml(g.name) + "\" title=\"Hapus target\">"
          + '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14M10 11v6M14 11v6"/></svg>'
          + "</button></span></div>"
          + "<div class=\"goal-main\"><div class=\"goal-ring\">" + ring(p)
          + "<span class=\"goal-ring__center\"><span class=\"goal-ring__pct\">" + p.toLocaleString("id-ID") + "%</span><span class=\"goal-ring__cap\">Tercapai</span></span></div>"
          + "<dl class=\"stat-list goal-numbers\">"
          + "<div><dt>Terkumpul</dt><dd>" + O.escapeHtml(O.formatMoney(current)) + "</dd></div>"
          + "<div><dt>Target</dt><dd>" + O.escapeHtml(O.formatMoney(target)) + "</dd></div>"
          + "<div><dt>Sisa kebutuhan</dt><dd class=\"" + (rem === 0 ? "amount-in" : "amount-out") + "\">" + (rem === 0 ? "Tercapai" : O.escapeHtml(O.formatMoney(rem))) + "</dd></div>"
          + "</dl></div>"
          + "<div class=\"progress progress--thin\" role=\"progressbar\" aria-label=\"Progres " + O.escapeHtml(g.name) + "\" aria-valuemin=\"0\" aria-valuemax=\"100\" aria-valuenow=\"" + Math.round(p) + "\"><span class=\"progress__fill\" style=\"width:" + p + "%\"></span></div>"
          + "<div class=\"entity-card__foot\"><span>Rutin <strong>" + O.escapeHtml(O.formatMoney(g.monthlyDeposit || 0)) + "</strong> per bulan</span>"
          + "<button class=\"btn btn--ghost btn--sm\" type=\"button\" data-action=\"deposit\" data-id=\"" + O.escapeHtml(g.id) + "\">Setor tabungan</button>"
          + "</div></article>";
      }).join("");

      updateCalc();
    }

    function openDeposit(id) {
      var goal = O.getGoals().find(function (g) { return g.id === id; });
      if (!goal) return;
      activeDepositId = id;
      setText("deposit-goal-name", "Target: " + goal.name + " · sisa " + O.formatMoney(Math.max(0, Number(goal.targetAmount) - Number(goal.currentAmount))));
      document.getElementById("deposit-custom-val").value = "1000000";
      setError("deposit-custom-val", "err-deposit", "");
      O.openModal(document.getElementById("deposit-modal"));
    }

    container.addEventListener("click", function (event) {
      var btn = event.target.closest("[data-action]");
      if (!btn) return;
      var id = btn.getAttribute("data-id");
      var goal = O.getGoals().find(function (g) { return g.id === id; });
      if (!goal) return;
      if (btn.getAttribute("data-action") === "deposit") {
        openDeposit(id);
      } else if (btn.getAttribute("data-action") === "delete-goal") {
        O.openConfirm({
          title: "Hapus target?",
          message: "Target \"" + goal.name + "\" dengan dana terkumpul " + O.formatMoney(goal.currentAmount) + " akan dihapus. Tindakan ini tidak bisa dibatalkan.",
          okLabel: "Hapus target",
          onConfirm: function () {
            O.saveGoals(O.getGoals().filter(function (g) { return g.id !== id; }));
            renderGoals();
            O.showToast("Target \"" + goal.name + "\" dihapus.");
          }
        });
      }
    });

    document.querySelectorAll("[data-quick-amount]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.getElementById("deposit-custom-val").value = btn.getAttribute("data-quick-amount");
        setError("deposit-custom-val", "err-deposit", "");
      });
    });

    var confirmBtn = document.getElementById("deposit-confirm");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", function () {
        var input = document.getElementById("deposit-custom-val");
        var val = Number(input.value);
        if (!(val > 0)) {
          setError("deposit-custom-val", "err-deposit", "Isi nominal setoran lebih dari 0.");
          input.focus();
          return;
        }
        setError("deposit-custom-val", "err-deposit", "");
        var next = O.getGoals().map(function (g) {
          if (g.id !== activeDepositId) return g;
          return Object.assign({}, g, { currentAmount: Math.min(Number(g.targetAmount || 0), Number(g.currentAmount || 0) + val) });
        });
        O.saveGoals(next);
        O.closeModal(document.getElementById("deposit-modal"));
        renderGoals();
        O.showToast("Setoran " + O.formatMoney(val) + " disimpan.");
      });
    }

    function openNewGoal() {
      document.getElementById("goal-form").reset();
      document.getElementById("goal-deadline").value = "Des 2027";
      document.getElementById("goal-target").value = "25000000";
      document.getElementById("goal-monthly").value = "2000000";
      setError("goal-name", "err-goal-name", "");
      setError("goal-target", "err-goal-target", "");
      O.openModal(document.getElementById("new-goal-modal"));
      window.setTimeout(function () { document.getElementById("goal-name").focus(); }, 30);
    }

    ["open-new-goal", "open-new-goal-empty"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.addEventListener("click", openNewGoal);
    });

    document.getElementById("goal-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var nameEl = document.getElementById("goal-name");
      var targetEl = document.getElementById("goal-target");
      var name = nameEl.value.trim();
      var target = Number(targetEl.value);
      var okName = setError("goal-name", "err-goal-name", !name ? "Isi nama target. Contoh: Modal usaha" : name.length < 3 ? "Nama target minimal 3 karakter." : "");
      var okTarget = setError("goal-target", "err-goal-target", !(target > 0) ? "Isi target nominal lebih dari 0." : "");
      if (!okName || !okTarget) { (!okName ? nameEl : targetEl).focus(); return; }
      var monthly = Number(document.getElementById("goal-monthly").value);
      if (!(monthly > 0)) monthly = Math.round(target / 12);
      var goals = O.getGoals();
      goals.push({
        id: "goal-" + Date.now(),
        name: name,
        category: document.getElementById("goal-category").value,
        targetAmount: target,
        currentAmount: 0,
        deadlineText: document.getElementById("goal-deadline").value.trim() || "Des 2027",
        monthlyDeposit: monthly
      });
      O.saveGoals(goals);
      O.closeModal(document.getElementById("new-goal-modal"));
      renderGoals();
      O.showToast("Target \"" + name + "\" disimpan.");
    });

    function updateCalc() {
      var salaryEl = document.getElementById("calc-salary");
      var slider = document.getElementById("calc-slider");
      var list = document.getElementById("projection-list");
      if (!salaryEl || !slider || !list) return;
      var salary = Number(salaryEl.value || 0);
      var pct = Number(slider.value || 20);
      var monthlySave = Math.round((salary * pct) / 100);
      setText("calc-pct-label", pct + "%");
      setText("calc-monthly-save", O.formatMoney(monthlySave) + " / bulan");

      var goals = O.getGoals().slice().sort(function (a, b) {
        return (Number(a.targetAmount) - Number(a.currentAmount)) - (Number(b.targetAmount) - Number(b.currentAmount));
      }).slice(0, 2);

      if (!goals.length || monthlySave <= 0) {
        list.innerHTML = '<li><span>Belum ada perkiraan. Isi pendapatan dan tambah target dulu.</span><span class="sim-list__months">-</span></li>';
        return;
      }
      list.innerHTML = goals.map(function (g) {
        var rem = Math.max(0, Number(g.targetAmount) - Number(g.currentAmount));
        var months = rem === 0 ? 0 : rem / monthlySave;
        var label = rem === 0 ? "Tercapai" : months.toLocaleString("id-ID", { maximumFractionDigits: 1 }) + " bulan";
        return "<li><span><strong>" + O.escapeHtml(g.name) + "</strong><br><small>Sisa " + O.escapeHtml(O.formatMoney(rem)) + "</small></span>"
          + "<span class=\"sim-list__months\">" + O.escapeHtml(label) + "</span></li>";
      }).join("");
    }

    var salaryEl = document.getElementById("calc-salary");
    var slider = document.getElementById("calc-slider");
    if (salaryEl) salaryEl.addEventListener("input", updateCalc);
    if (slider) slider.addEventListener("input", updateCalc);

    renderGoals();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
