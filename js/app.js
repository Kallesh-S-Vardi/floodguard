// FloodGuard app: readings, risk, river, alerts, graphs, saved history,
// locations and the admin panel

const TICK_MS = 2000; // update every 2 seconds

const card = document.querySelector(".status-card");
const badge = document.querySelector(".badge");
const scoreEl = document.querySelector(".risk-score");
const statusText = document.querySelector(".status-text");

// Small line that explains WHY the risk is what it is
const why = document.createElement("p");
why.className = "why";
card.appendChild(why);

const MESSAGES = {
  safe: "Safe – river is within normal level",
  warning: "Warning – water is rising, stay alert",
  danger: "Danger – flood risk is high, take action now"
};

const LABELS = { safe: "SAFE", warning: "WARNING", danger: "DANGER" };

function showReading(reading) {
  document.getElementById("waterLevel").textContent =
    reading.level.toFixed(2) + " m";
  document.getElementById("rain3h").textContent =
    reading.rain3h.toFixed(1) + " mm";
  const sign = reading.rate >= 0 ? "+" : "";
  document.getElementById("rateRise").textContent =
    sign + reading.rate.toFixed(2) + " m/h";
  document.getElementById("updated").textContent =
    "Source: " + reading.source + " • updated " +
    reading.time.toLocaleTimeString();
}

function showRisk(risk) {
  scoreEl.innerHTML = risk.score + "<span>/100</span>";
  statusText.textContent = MESSAGES[risk.status];
  badge.textContent = LABELS[risk.status];
  card.className = "card status-card " + risk.status;
  badge.className = "badge badge-" + risk.status;
  why.textContent =
    "Why: water level " + risk.parts.level +
    " • rate of rise " + risk.parts.rate +
    " • rainfall " + risk.parts.rain + " (each out of 100)";
}

function update() {
  const reading = Simulator.tick();
  const risk = RiskEngine.calculate(reading);
  reading.score = risk.score;   // keep the score for the history graph
  showReading(reading);
  showRisk(risk);
  River.update(reading, risk);
  Alerts.check(risk);
  Graphs.refresh();
  Locations.update(reading, risk);
  Admin.update();
  Store.save();
}

// Needed for phone notifications (does nothing in the Spck preview)
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(function () {});
}

// Start-up: bring back saved history (if any), then start everything
Store.load();
Alerts.init();
if (Alerts.current !== "safe") {
  Alerts.showBanner(Alerts.current, Alerts.TEXT[Alerts.current]);
}
Graphs.init("historyChart");
River.level = Simulator.level;
River.targetLevel = Simulator.level;
River.init("riverCanvas");
Locations.init();
Admin.init();
update();
setInterval(update, TICK_MS);

document.getElementById("stormBtn").addEventListener("click", function () {
  Simulator.startStorm();
});

// Testing button: jumps the SIMULATED river close to the bank
document.getElementById("floodBtn").addEventListener("click", function () {
  Simulator.level = 5.2;
  Simulator.startStorm();
  Simulator.rainTarget = 45;
  Simulator.stormTicksLeft = 40;
});

// Deletes saved history and starts fresh
document.getElementById("clearBtn").addEventListener("click", function () {
  Store.clear();
  location.reload();
});