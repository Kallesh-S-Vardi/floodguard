// FloodGuard Admin Dashboard (demo)
// There is no real login. Secure login is future scope.

const Admin = {
  KEY: "floodguard_admin_v1",
  DEFAULT_WARNING: 40,
  DEFAULT_DANGER: 70,
  startedAt: Date.now(),

  init() {
    const self = this;
    const saved = this.loadSettings();
    this.setLimits(saved.warning, saved.danger, false);

    // Show or hide the panel
    document.getElementById("adminToggle").addEventListener("click", function () {
      const panel = document.getElementById("adminPanel");
      const hidden = panel.classList.toggle("hidden");
      this.textContent = hidden ? "⚙ Show Admin Panel" : "⚙ Hide Admin Panel";
      if (!hidden) self.update();
    });

    // Warning slider: keep Danger at least 10 points higher
    document.getElementById("warnRange").addEventListener("input", function () {
      let w = Number(this.value);
      let d = Number(document.getElementById("dangerRange").value);
      if (d < w + 10) d = w + 10;
      self.setLimits(w, d, true);
    });

    // Danger slider: keep Warning at least 10 points lower
    document.getElementById("dangerRange").addEventListener("input", function () {
      let d = Number(this.value);
      let w = Number(document.getElementById("warnRange").value);
      if (w > d - 10) w = d - 10;
      self.setLimits(w, d, true);
    });

    document.getElementById("resetLimitsBtn").addEventListener("click", function () {
      self.setLimits(self.DEFAULT_WARNING, self.DEFAULT_DANGER, true);
    });

    // Scenario buttons
    document.querySelectorAll("[data-scenario]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        self.scenario(btn.getAttribute("data-scenario"));
      });
    });

    document.getElementById("exportBtn").addEventListener("click", function () {
      self.exportCsv();
    });
  },

  loadSettings() {
    try {
      const text = localStorage.getItem(this.KEY);
      if (text) {
        const s = JSON.parse(text);
        if (typeof s.warning === "number" && typeof s.danger === "number" &&
            s.warning >= 20 && s.warning <= 60 &&
            s.danger >= 50 && s.danger <= 95 &&
            s.danger - s.warning >= 10) {
          return s;
        }
      }
    } catch (e) {}
    return { warning: this.DEFAULT_WARNING, danger: this.DEFAULT_DANGER };
  },

  saveSettings(w, d) {
    try {
      localStorage.setItem(this.KEY, JSON.stringify({ warning: w, danger: d }));
    } catch (e) {}
  },

  setLimits(w, d, save) {
    RiskEngine.WARNING_AT = w;
    RiskEngine.DANGER_AT = d;

    document.getElementById("warnRange").value = w;
    document.getElementById("dangerRange").value = d;
    document.getElementById("warnVal").textContent = w;
    document.getElementById("dangerVal").textContent = d;

    // Update the dashed lines on the Risk graph
    const lines = Graphs.CONFIG.risk.lines;
    lines[0].y = w;
    lines[0].label = "Warning (" + w + ")";
    lines[1].y = d;
    lines[1].label = "Danger (" + d + ")";
    if (Graphs.chart && Graphs.mode === "risk") {
      Graphs.build();
      Graphs.refresh();
    }

    if (save) this.saveSettings(w, d);
  },

  scenario(name) {
    const S = Simulator;

    if (name === "calm") {
      S.level = 1.6;
      S.rainNow = 0;
      S.rainTarget = 0;
      S.stormTicksLeft = 0;
      S.rainWindow = [];
      Locations.stations.forEach(function (s) {
        if (!s.main) {
          s.level = s.base + 0.3;
          s.rainWindow = [];
        }
      });
    }
    if (name === "moderate") {
      S.stormTicksLeft = 30;
      S.rainTarget = 15;
    }
    if (name === "heavy") {
      S.startStorm();
    }
    if (name === "flood") {
      S.level = 5.2;
      S.startStorm();
      S.rainTarget = 45;
      S.stormTicksLeft = 40;
    }
  },

  // Called every update. Does nothing while the panel is hidden.
  update() {
    if (document.getElementById("adminPanel").classList.contains("hidden")) return;
    this.updateTable();
    this.updateStatus();
  },

  updateTable() {
    const body = document.getElementById("adminTable");
    body.innerHTML = "";

    Locations.stations.forEach(function (s) {
      const row = document.createElement("tr");
      const cells = [
        s.name,
        s.level.toFixed(2) + " m",
        s.score + "/100",
        Locations.LABELS[s.status]
      ];
      cells.forEach(function (text, i) {
        const td = document.createElement("td");
        td.textContent = text;
        if (i === 3) td.className = "st-" + s.status;
        row.appendChild(td);
      });
      body.appendChild(row);
    });
  },

  updateStatus() {
    let size = "n/a";
    try {
      const t = localStorage.getItem(Store.KEY);
      size = t ? (t.length / 1024).toFixed(1) + " KB" : "0 KB";
    } catch (e) {}

    let notif = "not supported";
    if ("Notification" in window) notif = Notification.permission;

    const sw = navigator.serviceWorker && navigator.serviceWorker.controller
      ? "Active" : "Not active";

    const secs = Math.floor((Date.now() - this.startedAt) / 1000);
    const mm = Math.floor(secs / 60);
    const ss = String(secs % 60).padStart(2, "0");

    const rows = [
      ["Data source", "SIMULATED (software simulator)"],
      ["Simulator", "Running, update every 2 s"],
      ["Readings stored", String(Simulator.history.length)],
      ["Alerts in log", String(Alerts.log.length)],
      ["Alert level now", Alerts.current.toUpperCase()],
      ["Limits", "Warning " + RiskEngine.WARNING_AT +
        " • Danger " + RiskEngine.DANGER_AT],
      ["Saved data size", size],
      ["Notifications", notif],
      ["Service worker", sw],
      ["Internet", navigator.onLine ? "Online" : "Offline"],
      ["Graph library", typeof Chart !== "undefined" ? "Loaded" : "Not loaded"],
      ["Map library", typeof L !== "undefined" ? "Loaded" : "Not loaded"],
      ["Session time", mm + ":" + ss]
    ];

    const box = document.getElementById("adminStatus");
    box.innerHTML = "";
    rows.forEach(function (r) {
      const row = document.createElement("div");
      row.className = "admin-row";
      const a = document.createElement("span");
      a.textContent = r[0];
      const b = document.createElement("span");
      b.textContent = r[1];
      row.appendChild(a);
      row.appendChild(b);
      box.appendChild(row);
    });
  },

  // Downloads the SIMULATED history as a CSV file (opens in Excel or Sheets)
  exportCsv() {
    const rows = [
      "time,sim_hours,water_level_m,rain_now_mm_per_h,rain_3h_mm," +
      "rate_of_rise_m_per_h,risk_score,source"
    ];
    Simulator.history.forEach(function (r, i) {
      rows.push([
        new Date(r.time).toISOString(),
        (i * Simulator.STEP_HOURS).toFixed(2),
        r.level.toFixed(3),
        r.rainNow.toFixed(2),
        r.rain3h.toFixed(2),
        r.rate.toFixed(3),
        r.score === undefined ? "" : r.score,
        r.source
      ].join(","));
    });

    const blob = new Blob([rows.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "floodguard_simulated_data.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
};