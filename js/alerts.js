// FloodGuard Early Warning System
// Raises alerts when the SIMULATED risk level changes.

const Alerts = {
  current: "safe",     // the alert level we are in now
  soundOn: false,      // alerts ON or muted
  audioCtx: null,
  log: [],             // list of past alerts (newest first)

  TEXT: {
    warning: {
      title: "WARNING – Flood risk is rising",
      message: "Water level, rainfall or rate of rise has crossed the warning limit.",
      action: "Stay alert. Keep away from the riverbank. Keep emergency items ready."
    },
    danger: {
      title: "DANGER – Severe flood risk",
      message: "The river may overflow soon.",
      action: "Move to higher ground now. Do not cross flooded roads. Follow official instructions."
    },
    easing: {
      title: "Risk is easing – still Warning",
      message: "Flood risk has dropped from Danger but is still high.",
      action: "Stay alert and keep away from the river."
    },
    safe: {
      title: "ALL CLEAR – River is back to normal",
      message: "Flood risk is back in the Safe range.",
      action: "No action needed. Monitoring continues."
    },
    test: {
      title: "TEST – Sample alert",
      message: "This is only a test of the alert system.",
      action: "No action needed."
    }
  },

  init() {
    const self = this;
    document.getElementById("enableAlertsBtn").addEventListener("click", function () {
      self.toggle();
    });
    document.getElementById("testAlertBtn").addEventListener("click", function () {
      self.raise("warning", self.TEXT.test, 0);
    });
    document.getElementById("alertBanner").addEventListener("click", function () {
      this.className = "alert-banner hidden";
    });
    this.updateStatus();
    this.render();
  },

  // Called every update with the latest risk result
  check(risk) {
    let next = risk.status;

    // Buffer of 5 points so alerts do not flicker near a limit
        if (this.current === "danger" && next === "warning" && risk.score >= RiskEngine.DANGER_AT - 5)  {
      next = "danger";
    }
    if (this.current === "warning" && next === "safe" && risk.score >= RiskEngine.WARNING_AT - 5) {
      next = "warning";
    }

    if (next === this.current) return;

    const previous = this.current;
    this.current = next;

    let key = next;
    if (previous === "danger" && next === "warning") key = "easing";
    this.raise(next, this.TEXT[key], risk.score);
  },

  raise(level, text, score) {
    this.log.unshift({
      time: new Date(),
      level: level,
      title: text.title,
      message: text.message,
      action: text.action,
      score: score
    });
    if (this.log.length > 20) this.log.pop();

    this.render();
    this.showBanner(level, text);

    if (level !== "safe") {
      this.beep(level);
      this.vibrate(level);
      this.notify(text, level);
    }
  },

  showBanner(level, text) {
    const b = document.getElementById("alertBanner");
    if (level === "safe") {
      b.className = "alert-banner hidden";
      return;
    }
    b.className = "alert-banner " + level;
    b.textContent = (level === "danger" ? "🚨 " : "⚠️ ") +
      text.title + " (SIMULATED)";
  },

  render() {
    const list = document.getElementById("alertList");
    list.innerHTML = "";

    if (this.log.length === 0) {
      const p = document.createElement("p");
      p.className = "none";
      p.textContent = "No alerts yet – all readings normal (simulated).";
      list.appendChild(p);
      return;
    }

    this.log.forEach(function (e) {
      const item = document.createElement("div");
      item.className = "alert-item " + e.level;

      const title = document.createElement("div");
      title.className = "alert-title";
      title.textContent = e.title;

      const time = document.createElement("div");
      time.className = "alert-time";
      time.textContent = e.time.toLocaleTimeString() +
        " • risk " + e.score + "/100 • SIMULATED";

      const msg = document.createElement("p");
      msg.textContent = e.message;

      const act = document.createElement("p");
      act.className = "alert-action";
      act.textContent = "What to do: " + e.action;

      item.appendChild(title);
      item.appendChild(time);
      item.appendChild(msg);
      item.appendChild(act);
      list.appendChild(item);
    });
  },

  // Turn alerts ON or mute them. The first tap also asks for permission.
  async toggle() {
    const btn = document.getElementById("enableAlertsBtn");

    if (this.soundOn) {
      this.soundOn = false;
      btn.textContent = "🔕 Alerts muted – tap to turn on";
      return;
    }

    this.soundOn = true;
    btn.textContent = "🔔 Alerts ON – tap to mute";

    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!this.audioCtx) this.audioCtx = new Ctx();
      await this.audioCtx.resume();
    } catch (e) {}

    try {
      if ("Notification" in window && Notification.permission === "default") {
        await Notification.requestPermission();
      }
    } catch (e) {}

    this.updateStatus();
    this.beep("warning"); // short confirmation sound
  },

  updateStatus() {
    let text;
    if (!("Notification" in window)) {
      text = "Phone notifications: not supported in this browser";
    } else if (Notification.permission === "granted") {
      text = "Phone notifications: allowed";
    } else if (Notification.permission === "denied") {
      text = "Phone notifications: blocked in browser settings";
    } else {
      text = "Phone notifications: not asked yet";
    }
    document.getElementById("alertStatus").textContent = text;
  },

  beep(level) {
    if (!this.soundOn || !this.audioCtx) return;
    const ctx = this.audioCtx;
    const count = level === "danger" ? 3 : 2;
    const freq = level === "danger" ? 880 : 620;

    for (let i = 0; i < count; i++) {
      const start = ctx.currentTime + i * 0.35;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = level === "danger" ? "square" : "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    }
  },

  vibrate(level) {
    if (!this.soundOn || !navigator.vibrate) return;
    if (level === "danger") {
      navigator.vibrate([500, 150, 500, 150, 500]);
    } else {
      navigator.vibrate([300, 100, 300]);
    }
  },

  notify(text, level) {
    if (!this.soundOn) return;
    if (!("Notification" in window)) return;
    if (Notification.permission !== "granted") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.ready.then(function (reg) {
      reg.showNotification("FloodGuard (SIMULATED)", {
        body: text.title + ". " + text.action,
        tag: "floodguard-" + level,
        vibrate: [300, 100, 300]
      });
    }).catch(function () {});
  }
};