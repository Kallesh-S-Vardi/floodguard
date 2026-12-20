// FloodGuard River Animation
// Draws a side view of the river on a canvas. All data is SIMULATED.

const River = {
  canvas: null,
  ctx: null,
  HEIGHT: 260,
  GROUND_Y: 105,       // y position of the top of the riverbank
  level: 2.0,          // water level being drawn (follows the target smoothly)
  targetLevel: 2.0,
  rain: 0,
  score: 0,
  phase: 0,            // moves the waves
  drops: [],

  init(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.ctx = this.canvas.getContext("2d");
    this.canvas.height = this.HEIGHT;
    for (let i = 0; i < 120; i++) {
      this.drops.push({
        x: Math.random() * 600,
        y: Math.random() * this.HEIGHT,
        speed: 6 + Math.random() * 5
      });
    }
    const loop = () => {
      this.draw();
      requestAnimationFrame(loop);
    };
    loop();
  },

  // Called by app.js every time there is a new reading
  update(reading, risk) {
    this.targetLevel = reading.level;
    this.rain = reading.rainNow;
    this.score = risk.score;
  },

  // Mix two colours. t = 0 gives colour a, t = 1 gives colour b
  mix(a, b, t, alpha) {
    t = Math.max(0, Math.min(1, t));
    const r = Math.round(a[0] + (b[0] - a[0]) * t);
    const g = Math.round(a[1] + (b[1] - a[1]) * t);
    const bl = Math.round(a[2] + (b[2] - a[2]) * t);
    const al = alpha === undefined ? 1 : alpha;
    return "rgba(" + r + "," + g + "," + bl + "," + al + ")";
  },

  // Draws a wavy water shape from the surface down to "bottom"
  wavePath(W, y, bottom, amp) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(0, bottom);
    for (let x = 0; x <= W; x += 6) {
      const wave =
        Math.sin(x * 0.04 + this.phase) * amp +
        Math.sin(x * 0.09 - this.phase * 1.3) * amp * 0.5;
      ctx.lineTo(x, Math.min(bottom, y + wave));
    }
    ctx.lineTo(W, bottom);
    ctx.closePath();
  },

  cloud(x, y, size, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    const parts = [[0, 0, 1], [0.9, 0.2, 0.8], [-0.9, 0.2, 0.8], [0.4, -0.5, 0.7]];
    for (let i = 0; i < parts.length; i++) {
      ctx.beginPath();
      ctx.arc(x + parts[i][0] * size, y + parts[i][1] * size,
              size * parts[i][2], 0, Math.PI * 2);
      ctx.fill();
    }
  },

  house(x, groundY) {
    const ctx = this.ctx;
    ctx.fillStyle = "#e8d5b0";
    ctx.fillRect(x, groundY - 22, 26, 22);
    ctx.fillStyle = "#a33a3a";
    ctx.beginPath();
    ctx.moveTo(x - 3, groundY - 22);
    ctx.lineTo(x + 13, groundY - 36);
    ctx.lineTo(x + 29, groundY - 22);
    ctx.closePath();
    ctx.fill();
  },

  draw() {
    const c = this.canvas;
    const ctx = this.ctx;
    if (c.width !== c.clientWidth) c.width = c.clientWidth;
    const W = c.width;
    const H = this.HEIGHT;
    const groundY = this.GROUND_Y;
    const bedY = H - 22;
    const pxPerMetre = (bedY - groundY) / Simulator.BANK_HEIGHT;
    const chL = W * 0.30;      // left edge of the river channel
    const chR = W * 0.70;      // right edge of the river channel
    const slope = 22;

    // Move the drawn level smoothly towards the real level
    this.level += (this.targetLevel - this.level) * 0.04;
    this.phase += 0.06;
    const waterY = bedY - this.level * pxPerMetre;
    const rainK = Math.min(1, this.rain / 30);   // 0 = dry, 1 = heavy rain

    // 1. Sky (gets darker when it rains)
    const sky = ctx.createLinearGradient(0, 0, 0, groundY + 40);
    sky.addColorStop(0, this.mix([126, 200, 255], [40, 50, 70], rainK));
    sky.addColorStop(1, this.mix([223, 241, 255], [90, 100, 120], rainK));
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // 2. Clouds
    const cloudColor = this.mix([255, 255, 255], [70, 78, 95], rainK, 0.9);
    const drift = this.phase * 6;
    this.cloud(((40 + drift) % (W + 160)) - 60, 30, 16, cloudColor);
    this.cloud(((W * 0.6 + drift * 0.7) % (W + 160)) - 60, 58, 20, cloudColor);

    // 3. Land (left bank, right bank, river bed)
    ctx.fillStyle = "#6b4f35";
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(chL, groundY);
    ctx.lineTo(chL + slope, bedY);
    ctx.lineTo(0, bedY);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(W, groundY);
    ctx.lineTo(chR, groundY);
    ctx.lineTo(chR - slope, bedY);
    ctx.lineTo(W, bedY);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(0, bedY, W, H - bedY);
    ctx.fillStyle = "#3f7d3a";                 // grass on top of the banks
    ctx.fillRect(0, groundY, chL, 6);
    ctx.fillRect(chR, groundY, W - chR, 6);

    // 4. Houses (they get flooded when the river overflows)
    this.house(W * 0.06, groundY);
    this.house(W * 0.16, groundY);
    this.house(W * 0.78, groundY);
    this.house(W * 0.88, groundY);

    // 5. Water inside the river channel
    const amp = 2 + rainK * 4;
    const waterColor = this.mix([43, 125, 224], [150, 95, 50], this.score / 100, 0.9);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(chL, groundY);
    ctx.lineTo(chR, groundY);
    ctx.lineTo(chR - slope, bedY);
    ctx.lineTo(chL + slope, bedY);
    ctx.closePath();
    ctx.clip();
    this.wavePath(W, waterY, bedY, amp);
    ctx.fillStyle = waterColor;
    ctx.fill();
    ctx.restore();

    // 6. Overflow: water spreads over the land when above the bank
    const overflow = waterY < groundY - 1;
    if (overflow) {
      this.wavePath(W, waterY, groundY, amp);
      ctx.fillStyle = waterColor;
      ctx.fill();
    }

    // 7. Bank-top line and labels
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = "rgba(255,255,255,0.8)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(W, groundY);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = "bold 11px Arial";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(0,0,0,0.8)";
    ctx.shadowBlur = 3;
    ctx.fillStyle = "#ffffff";
      ctx.fillText("Bank top", chR + 8, groundY + 16);
    ctx.shadowBlur = 0;

    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(8, 8, 130, 24);
    ctx.font = "bold 12px Arial";
    ctx.fillStyle = "#ffffff";
    ctx.fillText("Level " + this.level.toFixed(2) + " m", 16, 20);

    if (overflow) {
      const a = 0.7 + 0.3 * Math.sin(this.phase * 3);
      ctx.fillStyle = "rgba(239,68,68," + a + ")";
      ctx.fillRect(8, 38, 180, 24);
      ctx.fillStyle = "#ffffff";
      ctx.fillText("⚠ RIVERBANK OVERFLOW", 16, 50);
    }

    // 8. Rain
    const count = Math.round(rainK * this.drops.length);
    ctx.strokeStyle = "rgba(220,235,255,0.7)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const d = this.drops[i];
      d.y += d.speed;
      d.x -= 1;
      const limit = (d.x > chL && d.x < chR) ? waterY : groundY;
      if (d.y > limit || d.x < 0) {
        d.y = -10;
        d.x = Math.random() * W;
      }
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - 2, d.y + 9);
    }
    ctx.stroke();
  }
};