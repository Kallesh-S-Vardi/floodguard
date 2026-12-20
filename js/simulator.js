// FloodGuard Simulator
// This makes FAKE (simulated) river data. Nothing here is real sensor data.

const Simulator = {
  BASE_LEVEL: 1.5,    // normal river level in metres
  BANK_HEIGHT: 6.0,   // level at the top of the riverbank
  STEP_HOURS: 1 / 6,  // each update = 10 simulated minutes

  level: 2.0,         // current water level (m)
  rainNow: 0,         // current rain intensity (mm per hour)
  rainTarget: 1,      // rain intensity we are moving towards
  stormTicksLeft: 0,  // how many updates the storm will last
  history: [],        // all readings so far
  rainWindow: [],     // rain from the last 3 simulated hours

  startStorm() {
    this.stormTicksLeft = 18 + Math.floor(Math.random() * 18); // 3 to 6 hours
    this.rainTarget = 20 + Math.random() * 25;                 // 20 to 45 mm/h
  },

  tick() {
    // 1. Decide the rain
    if (this.stormTicksLeft > 0) {
      this.stormTicksLeft--;
      if (this.stormTicksLeft === 0) {
        this.rainTarget = Math.random() * 2;
      }
    } else if (Math.random() < 0.03) {
      this.startStorm();
    } else if (Math.random() < 0.2) {
      this.rainTarget = Math.random() * 3;
    }
    this.rainNow += (this.rainTarget - this.rainNow) * 0.3;

    // 2. Move the water level
    const oldLevel = this.level;
    const inflow = this.rainNow * 0.025;
    const drainage = (this.level - this.BASE_LEVEL) * 0.15;
    const noise = (Math.random() - 0.5) * 0.02;
    this.level += (inflow - drainage) * this.STEP_HOURS + noise;
    this.level = Math.max(0.3, Math.min(7.0, this.level));

    // 3. Work out rate of rise and 3-hour rainfall
    const rate = (this.level - oldLevel) / this.STEP_HOURS;
    this.rainWindow.push(this.rainNow * this.STEP_HOURS);
    if (this.rainWindow.length > 18) this.rainWindow.shift();
    const rain3h = this.rainWindow.reduce((a, b) => a + b, 0);

    // 4. Make one reading and remember it
    const reading = {
      time: new Date(),
      level: this.level,
      rainNow: this.rainNow,
      rain3h: rain3h,
      rate: rate,
      source: "SIMULATED"
    };
    this.history.push(reading);
    if (this.history.length > 500) this.history.shift();
    return reading;
  }
};