// FloodGuard Storage
// Saves SIMULATED history on this phone so it survives a page reload.

const Store = {
  KEY: "floodguard_data_v1",
  MAX_SAVED: 200,
  disabled: false,

  save() {
    if (this.disabled) return;
    try {
      const data = {
        history: Simulator.history.slice(-this.MAX_SAVED),
        level: Simulator.level,
        rainNow: Simulator.rainNow,
        rainTarget: Simulator.rainTarget,
        stormTicksLeft: Simulator.stormTicksLeft,
        rainWindow: Simulator.rainWindow,
        alerts: Alerts.log,
        alertLevel: Alerts.current
      };
      localStorage.setItem(this.KEY, JSON.stringify(data));
    } catch (e) {}
  },

  load() {
    try {
      const text = localStorage.getItem(this.KEY);
      if (!text) return false;
      const d = JSON.parse(text);

      if (!Array.isArray(d.history) || typeof d.level !== "number") return false;

      d.history.forEach(function (r) { r.time = new Date(r.time); });
      Simulator.history = d.history;
      Simulator.level = d.level;
      Simulator.rainNow = d.rainNow || 0;
      Simulator.rainTarget = d.rainTarget || 0;
      Simulator.stormTicksLeft = d.stormTicksLeft || 0;
      Simulator.rainWindow = Array.isArray(d.rainWindow) ? d.rainWindow : [];

      if (Array.isArray(d.alerts)) {
        d.alerts.forEach(function (e) { e.time = new Date(e.time); });
        Alerts.log = d.alerts;
      }
      if (d.alertLevel) Alerts.current = d.alertLevel;
      return true;
    } catch (e) {
      return false;
    }
  },

  clear() {
    this.disabled = true;
    try { localStorage.removeItem(this.KEY); } catch (e) {}
  }
};