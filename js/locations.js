// FloodGuard Location Monitoring
// Several SIMULATED river points shown on a map.
// These are demo points, NOT real gauging stations.

const Locations = {
  map: null,
  stations: [],
  youMarker: null,

  CENTER: [13.3392, 77.1140],   // map starts here (change if you like)

  COLORS: { safe: "#22c55e", warning: "#f59e0b", danger: "#ef4444" },
  LABELS: { safe: "SAFE", warning: "WARNING", danger: "DANGER" },

  // Each point reacts differently to the same storm
  DEFS: [
    { name: "Point A – Main demo point", lat: 13.3392, lng: 77.1140, main: true },
    { name: "Point B – Upstream (slow)", lat: 13.3650, lng: 77.0880,
      base: 1.2, bank: 5.0, rainFactor: 0.8, gain: 1.0, drain: 0.12 },
    { name: "Point C – Downstream", lat: 13.3150, lng: 77.1450,
      base: 1.8, bank: 6.5, rainFactor: 1.1, gain: 1.0, drain: 0.18 },
    { name: "Point D – Tributary (fast)", lat: 13.3500, lng: 77.1500,
      base: 0.8, bank: 3.5, rainFactor: 1.1, gain: 1.0, drain: 0.25 }
  ],

  init() {
    this.stations = this.DEFS.map(function (d) {
      const s = Object.assign({}, d);
      s.status = "safe";
      s.score = 0;
      s.rate = 0;
      s.rain3h = 0;
      s.rainWindow = [];
      if (s.main) {
        s.level = Simulator.level;
        s.base = Simulator.BASE_LEVEL;
        s.bank = Simulator.BANK_HEIGHT;
      } else {
        // Start where the river would settle for the current rain
        const settle = s.base +
          (Simulator.rainNow * s.rainFactor * 0.025 * s.gain) / s.drain;
        s.level = Math.min(s.bank, settle);
      }
      return s;
    });

    this.buildMap();
    this.buildList();

    document.getElementById("locateBtn").addEventListener("click", function () {
      Locations.locateMe();
    });
  },

  buildMap() {
    const note = document.getElementById("locNote");
    if (typeof L === "undefined") {
      note.textContent =
        "Map could not load (it needs internet). The location cards below still work.";
      return;
    }

    this.map = L.map("map").setView(this.CENTER, 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      attribution: "© OpenStreetMap contributors"
    }).addTo(this.map);

    this.stations.forEach(function (s) {
      s.marker = L.circleMarker([s.lat, s.lng], {
        radius: 11,
        color: "#ffffff",
        weight: 2,
        fillColor: "#22c55e",
        fillOpacity: 0.9
      }).addTo(Locations.map);
      s.marker.bindPopup("");
    });
  },

  buildList() {
    const list = document.getElementById("locList");
    list.innerHTML = "";

    this.stations.forEach(function (s) {
      const item = document.createElement("div");
      item.className = "loc-item safe";

      const left = document.createElement("div");
      const name = document.createElement("div");
      name.className = "loc-name";
      name.textContent = s.name;
      const info = document.createElement("div");
      info.className = "loc-info";
      left.appendChild(name);
      left.appendChild(info);

      const score = document.createElement("div");
      score.className = "loc-score";

      item.appendChild(left);
      item.appendChild(score);
      list.appendChild(item);

      s.el = item;
      s.infoEl = info;
      s.scoreEl = score;

      item.addEventListener("click", function () {
        if (Locations.map) {
          Locations.map.flyTo([s.lat, s.lng], 14);
          s.marker.openPopup();
        }
      });
    });
  },

  // Called every update with the main point's reading and risk
  update(reading, risk) {
    this.stations.forEach(function (s) {
      if (s.main) {
        s.level = reading.level;
        s.rate = reading.rate;
        s.rain3h = reading.rain3h;
        s.score = risk.score;
        s.status = risk.status;
      } else {
        Locations.tickStation(s);
      }
    });
    this.render();
  },

  // Simple model for the other points (same idea as the main simulator)
  tickStation(s) {
    const rain = Math.max(0,
      Simulator.rainNow * s.rainFactor * (0.9 + Math.random() * 0.2));
    const old = s.level;

    const inflow = rain * 0.025 * s.gain;
    const drainage = (s.level - s.base) * s.drain;
    const noise = (Math.random() - 0.5) * 0.02;

    s.level += (inflow - drainage) * Simulator.STEP_HOURS + noise;
    s.level = Math.max(0.3, Math.min(s.bank + 1.0, s.level));
    s.rate = (s.level - old) / Simulator.STEP_HOURS;

    s.rainWindow.push(rain * Simulator.STEP_HOURS);
    if (s.rainWindow.length > 18) s.rainWindow.shift();
    s.rain3h = s.rainWindow.reduce(function (a, b) { return a + b; }, 0);

    const r = RiskEngine.calculate(
      { level: s.level, rate: s.rate, rain3h: s.rain3h },
      { base: s.base, bank: s.bank }
    );
    s.score = r.score;
    s.status = r.status;
  },

  render() {
    let top = this.stations[0];

    this.stations.forEach(function (s) {
      if (s.score > top.score) top = s;

      s.el.className = "loc-item " + s.status;
      s.infoEl.textContent =
        "Level " + s.level.toFixed(2) + " m (bank " + s.bank.toFixed(1) +
        " m) • " + Locations.LABELS[s.status];
      s.scoreEl.textContent = s.score + "/100";

      if (s.marker) {
        s.marker.setStyle({ fillColor: Locations.COLORS[s.status] });
        s.marker.setPopupContent(
          "<b>" + s.name + "</b><br>" +
          "Level: " + s.level.toFixed(2) + " m<br>" +
          "Risk: " + s.score + "/100 (" + Locations.LABELS[s.status] + ")<br>" +
          "<i>SIMULATED</i>"
        );
      }
    });

    document.getElementById("locSummary").textContent =
      "Highest risk now: " + top.name + " – " + top.score + "/100 (" +
      this.LABELS[top.status] + ")";
  },

  // Finds the demo point closest to this phone. Nothing is saved or sent.
  locateMe() {
    const note = document.getElementById("locNote");

    if (!navigator.geolocation) {
      note.textContent = "Location is not supported on this device.";
      return;
    }
    note.textContent = "Finding your location…";

    navigator.geolocation.getCurrentPosition(function (pos) {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      let nearest = null;
      let best = Infinity;
      Locations.stations.forEach(function (s) {
        const d = Locations.distanceKm(lat, lng, s.lat, s.lng);
        if (d < best) {
          best = d;
          nearest = s;
        }
      });

      if (Locations.map) {
        if (Locations.youMarker) Locations.map.removeLayer(Locations.youMarker);
        Locations.youMarker = L.circleMarker([lat, lng], {
          radius: 7,
          color: "#ffffff",
          weight: 2,
          fillColor: "#2563eb",
          fillOpacity: 1
        }).addTo(Locations.map).bindPopup("You are here");

        const points = Locations.stations.map(function (s) {
          return [s.lat, s.lng];
        });
        points.push([lat, lng]);
        Locations.map.fitBounds(L.latLngBounds(points).pad(0.2), { maxZoom: 14 });
      }

      note.textContent =
        "Nearest demo point: " + nearest.name + " – " + best.toFixed(1) +
        " km away (" + Locations.LABELS[nearest.status] + " now). " +
        "Your location stays on this phone.";
    }, function () {
      note.textContent =
        "Could not get your location. Allow location access for this site in Chrome and try again.";
    }, { enableHighAccuracy: false, timeout: 10000 });
  },

  // Distance between two coordinates in km
  distanceKm(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLng = (lng2 - lng1) * rad;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * rad) * Math.cos(lat2 * rad) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(a));
  }
};