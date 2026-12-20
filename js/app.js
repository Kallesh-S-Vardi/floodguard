// FloodGuard app: shows simulator readings on the dashboard

const TICK_MS = 2000; // update every 2 seconds

function show(reading) {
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

function update() {
  show(Simulator.tick());
}

update();
setInterval(update, TICK_MS);

document.getElementById("stormBtn").addEventListener("click", function () {
  Simulator.startStorm();
});