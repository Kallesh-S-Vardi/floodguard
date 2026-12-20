// FloodGuard Risk Engine
// Turns simulated readings into a risk score from 0 to 100.

const RiskEngine = {
  MAX_RATE: 1.0,       // rate of rise (m/h) that counts as 100
  MAX_RAIN_3H: 60,     // rainfall in 3 hours (mm) that counts as 100

  WEIGHT_LEVEL: 0.50,
  WEIGHT_RATE: 0.25,
  WEIGHT_RAIN: 0.25,

  WARNING_AT: 40,      // score where Warning starts
  DANGER_AT: 70,       // score where Danger starts

  // Convert any value into a 0 to 100 number
  normalize(value, min, max) {
    const percent = ((value - min) / (max - min)) * 100;
    return Math.max(0, Math.min(100, percent));
  },

  // limits is optional: { base, bank } for a different river point
  calculate(reading, limits) {
    const base = limits ? limits.base : Simulator.BASE_LEVEL;
    const bank = limits ? limits.bank : Simulator.BANK_HEIGHT;

    const level = this.normalize(reading.level, base, bank);
    const rate = this.normalize(reading.rate, 0, this.MAX_RATE);
    const rain = this.normalize(reading.rain3h, 0, this.MAX_RAIN_3H);

    const score = Math.round(
      level * this.WEIGHT_LEVEL +
      rate * this.WEIGHT_RATE +
      rain * this.WEIGHT_RAIN
    );

    let status = "safe";
    if (score >= this.DANGER_AT) status = "danger";
    else if (score >= this.WARNING_AT) status = "warning";

    return {
      score: score,
      status: status,
      parts: {
        level: Math.round(level),
        rate: Math.round(rate),
        rain: Math.round(rain)
      }
    };
  }
};