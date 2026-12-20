// FloodGuard Self-Test
// Checks the risk engine with known inputs and shows PASS or FAIL.

const SelfTest = {
  run() {
    // Use the default limits (40 and 70) for the test, then put yours back
    const oldWarn = RiskEngine.WARNING_AT;
    const oldDanger = RiskEngine.DANGER_AT;
    RiskEngine.WARNING_AT = 40;
    RiskEngine.DANGER_AT = 70;

    const B = Simulator.BASE_LEVEL;
    const K = Simulator.BANK_HEIGHT;
    const tests = [];

    function check(name, ok, detail) {
      tests.push({ name: name, ok: ok, detail: detail });
    }
    function risk(level, rate, rain3h, limits) {
      return RiskEngine.calculate(
        { level: level, rate: rate, rain3h: rain3h }, limits);
    }
    function at(fraction) {
      return B + fraction * (K - B);
    }

    let r;

    check("Normalize: 5 in range 0 to 10 gives 50",
      RiskEngine.normalize(5, 0, 10) === 50, "result " + RiskEngine.normalize(5, 0, 10));
    check("Normalize: value below range gives 0",
      RiskEngine.normalize(-3, 0, 10) === 0, "result " + RiskEngine.normalize(-3, 0, 10));
    check("Normalize: value above range gives 100",
      RiskEngine.normalize(15, 0, 10) === 100, "result " + RiskEngine.normalize(15, 0, 10));

    r = risk(B, 0, 0);
    check("Calm river gives score 0 and Safe",
      r.score === 0 && r.status === "safe", "score " + r.score + ", " + r.status);

    r = risk(at(0.5), 0, 0);
    check("Half-full river only gives score 25 and Safe",
      r.score === 25 && r.status === "safe", "score " + r.score + ", " + r.status);

    r = risk(at(0.78), 0, 0);
    check("Score just below 40 stays Safe",
      r.score < 40 && r.status === "safe", "score " + r.score + ", " + r.status);

    r = risk(at(0.8), 0, 0);
    check("Score exactly 40 becomes Warning",
      r.score === 40 && r.status === "warning", "score " + r.score + ", " + r.status);

    r = risk(K, 0.8 * RiskEngine.MAX_RATE, 0);
    check("Score exactly 70 becomes Danger",
      r.score === 70 && r.status === "danger", "score " + r.score + ", " + r.status);

    r = risk(K, RiskEngine.MAX_RATE, RiskEngine.MAX_RAIN_3H);
    check("Worst case gives score 100 and Danger",
      r.score === 100 && r.status === "danger", "score " + r.score + ", " + r.status);

    r = risk(K + 5, 5, 500);
    check("Extreme values never go above 100",
      r.score === 100, "score " + r.score);

    r = risk(B, -2, 0);
    check("A falling river adds no rate risk",
      r.score === 0 && r.parts.rate === 0, "score " + r.score);

    r = risk(2, 0, 0, { base: 1, bank: 3 });
    check("Other river point uses its own limits (score 25)",
      r.score === 25, "score " + r.score);

    check("Risk weights add up to 100%",
      Math.abs(RiskEngine.WEIGHT_LEVEL + RiskEngine.WEIGHT_RATE +
        RiskEngine.WEIGHT_RAIN - 1) < 0.000001, "sum " +
        (RiskEngine.WEIGHT_LEVEL + RiskEngine.WEIGHT_RATE + RiskEngine.WEIGHT_RAIN));

    const last = Simulator.history[Simulator.history.length - 1];
    check("Latest reading is labelled SIMULATED",
      !!last && last.source === "SIMULATED", last ? last.source : "no reading yet");

    let saved = false;
    try {
      localStorage.setItem("floodguard_test", "ok");
      saved = localStorage.getItem("floodguard_test") === "ok";
      localStorage.removeItem("floodguard_test");
    } catch (e) {}
    check("Phone storage works (needed for saved history)", saved,
      saved ? "ok" : "blocked");

    RiskEngine.WARNING_AT = oldWarn;
    RiskEngine.DANGER_AT = oldDanger;

    this.show(tests);
  },

  show(tests) {
    const box = document.getElementById("selfTestResult");
    box.innerHTML = "";

    let passed = 0;
    tests.forEach(function (t) {
      if (t.ok) passed++;
      const row = document.createElement("div");
      row.className = "test-row " + (t.ok ? "pass" : "fail");
      row.textContent = (t.ok ? "PASS  " : "FAIL  ") + t.name + " (" + t.detail + ")";
      box.appendChild(row);
    });

    const sum = document.createElement("div");
    sum.className = "test-sum " + (passed === tests.length ? "pass" : "fail");
    sum.textContent = passed + " of " + tests.length +
      " tests passed (tests use the default limits 40 and 70)";
    box.insertBefore(sum, box.firstChild);
  }
};

document.getElementById("selfTestBtn").addEventListener("click", function () {
  SelfTest.run();
});