// FloodGuard History Graphs (uses Chart.js)
// All values shown are SIMULATED.

const Graphs = {
  canvas: null,
  chart: null,
  mode: "level",
  MAX_POINTS: 60,   // 60 readings = 10 simulated hours

  CONFIG: {
    level: {
      type: "line", key: "level", label: "Water level (m)",
      color: "#38bdf8", max: 7,
      lines: [
        { y: Simulator.BANK_HEIGHT, label: "Bank top", color: "#ef4444" },
        { y: Simulator.BASE_LEVEL, label: "Normal level", color: "#22c55e" }
      ]
    },
    rain: {
      type: "bar", key: "rainNow", label: "Rainfall (mm per hour)",
      color: "#60a5fa", max: 50,
      lines: []
    },
    risk: {
      type: "line", key: "score", label: "Risk score (0-100)",
      color: "#a78bfa", max: 100,
      lines: [
        { y: 40, label: "Warning (40)", color: "#f59e0b" },
        { y: 70, label: "Danger (70)", color: "#ef4444" }
      ]
    }
  },

  init(canvasId) {
    const note = document.getElementById("graphNote");
    this.canvas = document.getElementById(canvasId);

    if (typeof Chart === "undefined") {
      note.textContent =
        "Graphs could not load. Check your internet connection and reload.";
      return;
    }

    note.textContent =
      "Time axis is simulated: each reading = 10 minutes. History is saved on this phone.";
    this.build();

    const self = this;
    document.querySelectorAll(".tab").forEach(function (btn) {
      btn.addEventListener("click", function () {
        self.setMode(btn.getAttribute("data-mode"));
      });
    });
  },

  setMode(mode) {
    this.mode = mode;
    document.querySelectorAll(".tab").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-mode") === mode);
    });
    this.build();
    this.refresh();
  },

  build() {
    const cfg = this.CONFIG[this.mode];
    if (this.chart) this.chart.destroy();

    const datasets = [{
      label: cfg.label,
      data: [],
      borderColor: cfg.color,
      backgroundColor: cfg.type === "bar" ? cfg.color : cfg.color + "33",
      fill: cfg.type === "line",
      tension: 0.3,
      pointRadius: 0,
      borderWidth: 2
    }];

    cfg.lines.forEach(function (l) {
      datasets.push({
        label: l.label,
        data: [],
        type: "line",
        borderColor: l.color,
        borderDash: [6, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        fill: false
      });
    });

    this.chart = new Chart(this.canvas, {
      type: cfg.type,
      data: { labels: [], datasets: datasets },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            labels: { color: "#8fa0c0", boxWidth: 12, font: { size: 11 } }
          }
        },
        scales: {
          x: {
            ticks: { color: "#8fa0c0", maxTicksLimit: 6, maxRotation: 0 },
            grid: { color: "rgba(255,255,255,0.05)" }
          },
          y: {
            beginAtZero: true,
            suggestedMax: cfg.max,
            ticks: { color: "#8fa0c0" },
            grid: { color: "rgba(255,255,255,0.08)" }
          }
        }
      }
    });
  },

  refresh() {
    this.showStats();
    if (!this.chart) return;

    const cfg = this.CONFIG[this.mode];
    const data = Simulator.history.slice(-this.MAX_POINTS);
    const n = data.length;

    this.chart.data.labels = data.map(function (r, i) {
      if (i === n - 1) return "now";
      const hoursAgo = (n - 1 - i) * Simulator.STEP_HOURS;
      return "-" + hoursAgo.toFixed(1) + "h";
    });

    this.chart.data.datasets[0].data = data.map(function (r) {
      return r[cfg.key];
    });
    for (let i = 1; i < this.chart.data.datasets.length; i++) {
      const y = cfg.lines[i - 1].y;
      this.chart.data.datasets[i].data = data.map(function () { return y; });
    }

    this.chart.update("none");
  },

  showStats() {
    const all = Simulator.history;
    let peakLevel = 0, peakRain = 0, peakRisk = 0;
    all.forEach(function (r) {
      if (r.level > peakLevel) peakLevel = r.level;
      if (r.rainNow > peakRain) peakRain = r.rainNow;
      if ((r.score || 0) > peakRisk) peakRisk = r.score;
    });
    const hours = (all.length * Simulator.STEP_HOURS).toFixed(1);
    document.getElementById("graphStats").textContent =
      "Readings: " + all.length + " (" + hours + " simulated hours) • " +
      "Peak level " + peakLevel.toFixed(2) + " m • " +
      "Peak rain " + peakRain.toFixed(1) + " mm/h • " +
      "Peak risk " + peakRisk + "/100";
  }
};