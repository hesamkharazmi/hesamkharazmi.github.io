'use strict';

/* ==========================================================================
   Mini Dino Runner — lightweight Canvas 2D edition
   core.js: math and color helpers, drawing primitives, difficulty balance,
   and the procedural audio engine. A direct port of the Godot GDScript.
   ========================================================================== */

const TAU = Math.PI * 2;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, b) => ((a % b) + b) % b;
const randRange = (a, b) => a + Math.random() * (b - a);
const moveToward = (cur, target, delta) =>
  cur < target ? Math.min(cur + delta, target) : Math.max(cur - delta, target);
const toast = (arr) => arr[Math.floor(Math.random() * arr.length)];
const smoothstep = (x) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

/* ---------- colors ---------- */
const _hexCache = new Map();
function hex(h) {
  let c = _hexCache.get(h);
  if (c) return c;
  let s = h.replace('#', '');
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  c = {
    r: parseInt(s.slice(0, 2), 16) / 255,
    g: parseInt(s.slice(2, 4), 16) / 255,
    b: parseInt(s.slice(4, 6), 16) / 255,
  };
  _hexCache.set(h, c);
  return c;
}
function C(h, a = 1) {
  const c = hex(h);
  return { r: c.r, g: c.g, b: c.b, a };
}
const WHITE = C('#FFFFFF');

let activeTint = { r: 1, g: 1, b: 1 };
function css(c, alpha) {
  const a = alpha === undefined ? c.a : alpha;
  const r = Math.round(clamp(c.r * activeTint.r, 0, 1) * 255);
  const g = Math.round(clamp(c.g * activeTint.g, 0, 1) * 255);
  const b = Math.round(clamp(c.b * activeTint.b, 0, 1) * 255);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
}
function lerpC(a, b, t) {
  return { r: lerp(a.r, b.r, t), g: lerp(a.g, b.g, t), b: lerp(a.b, b.b, t), a: lerp(a.a, b.a, t) };
}
function setAlpha(c, a) { return { r: c.r, g: c.g, b: c.b, a: a }; }
function lightenC(c, amt) {
  return { r: lerp(c.r, 1, amt), g: lerp(c.g, 1, amt), b: lerp(c.b, 1, amt), a: c.a };
}
function darkenC(c, amt) {
  return { r: c.r * (1 - amt), g: c.g * (1 - amt), b: c.b * (1 - amt), a: c.a };
}
function mulC(a, b) {
  return { r: a.r * b.r, g: a.g * b.g, b: a.b * b.b, a: a.a * b.a };
}

/* ---------- drawing helpers (shapes.gd) ---------- */
const Shapes = {
  dot(ctx, center, radius, color) {
    if (radius <= 0) return;
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius, 0, TAU);
    ctx.fillStyle = css(color);
    ctx.fill();
  },

  oval(ctx, center, size, color) {
    if (size.x <= 0 || size.y <= 0) return;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, size.x, size.y, 0, 0, TAU);
    ctx.fillStyle = css(color);
    ctx.fill();
    if (color.a < 0.3) return;
    ctx.strokeStyle = css(color);
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  },

  pill(ctx, from, to, radius, color) {
    // A round-capped stroke already includes the circles at both ends, so the
    // two extra dots are only needed to match the double-painted look of a
    // translucent pill.
    ctx.strokeStyle = css(color);
    ctx.lineWidth = radius * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
    if (color.a < 1) {
      this.dot(ctx, from, radius, color);
      this.dot(ctx, to, radius, color);
    }
  },

  blob(ctx, points, color) {
    if (!points.length) return;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.fillStyle = css(color);
    ctx.fill();
    if (color.a < 0.3) return;
    ctx.strokeStyle = css(color);
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.lineTo(points[0].x, points[0].y);
    ctx.stroke();
  },

  star(ctx, center, radius, fill, line, tilt = 0) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = tilt - Math.PI / 2 + TAU * i / 10;
      const reach = i % 2 === 0 ? radius : radius * 0.55;
      pts.push({ x: center.x + Math.cos(a) * reach, y: center.y + Math.sin(a) * reach });
    }
    for (let i = 0; i < 10; i++) {
      this.pill(ctx, pts[i], pts[(i + 1) % 10], radius * 0.26, line);
    }
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = css(fill);
    ctx.fill();
    for (let i = 0; i < 10; i++) {
      this.pill(ctx, pts[i], pts[(i + 1) % 10], radius * 0.1, fill);
    }
  },

  sleepyFace(ctx, center, size, line, cheek) {
    for (const side of [-1, 1]) {
      const eye = { x: center.x + side * 9 * size, y: center.y - 1 * size };
      ctx.strokeStyle = css(line);
      ctx.lineWidth = 2 * size;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(eye.x, eye.y, 3.6 * size, Math.PI * 0.1, Math.PI * 0.9);
      ctx.stroke();
      this.oval(ctx, { x: center.x + side * 14 * size, y: center.y + 6 * size },
        { x: 3.6 * size, y: 2.4 * size }, cheek);
    }
    ctx.strokeStyle = css(line);
    ctx.lineWidth = 2 * size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(center.x, center.y + 4 * size, 3 * size, Math.PI * 0.1, Math.PI * 0.9);
    ctx.stroke();
  },

  tiltedOval(ctx, center, size, tilt, color) {
    if (size.x <= 0 || size.y <= 0) return;
    ctx.beginPath();
    ctx.ellipse(center.x, center.y, size.x, size.y, tilt, 0, TAU);
    ctx.fillStyle = css(color);
    ctx.fill();
    if (color.a < 0.3) return;
    ctx.strokeStyle = css(color);
    ctx.lineWidth = 1.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  },
};

/* ---------- difficulty settings (balance.gd) ---------- */
const Balance = {
  START_SPEED: 460.0,
  SPEED_GAIN: 160.0,
  SPEED_WARMUP: 8.0,
  SHORTEST_VIEW_TIME: 0.6,
  BIRD_HURRY: 1.12,
  SHRINK_TIME: 150.0,
  REACTION: [0.38, 0.15],
  REST: [0.85, 0.15],
  WIGGLE: [0.3, 0.1],
  CHANGE_TIME: 0.14,
  SURPRISE_FROM: 300.0,
  LONGEST_SURPRISE: 12,
  TALL_CACTUS_FROM: 5,
  STUMP_FROM: 8,
  CACTUS_GROUP_FROM: 14,
  WIDEST_IN_SECONDS: 0.32,

  PATTERNS: [
    { from: 0, items: ['ground'] },
    { from: 10, items: ['ground', 'ground'] },
    { from: 15, items: ['high'] },
    { from: 22, items: ['low'] },
    { from: 32, items: ['medium'] },
    { from: 45, items: ['high', 'ground'] },
    { from: 55, items: ['ground', 'medium'] },
    { from: 70, items: ['medium', 'ground'] },
    { from: 85, items: ['ground', 'low', 'ground'] },
    { from: 100, items: ['medium', 'high', 'medium'] },
    { from: 125, items: ['low', 'medium'] },
    { from: 150, items: ['ground', 'medium', 'ground'] },
    { from: 180, items: ['medium', 'low', 'medium'] },
    { from: 220, items: ['high', 'ground', 'medium', 'ground'] },
    { from: 270, items: ['ground', 'medium', 'high', 'ground'] },
    { from: 330, items: ['medium', 'ground', 'medium', 'low'] },
    { from: 400, items: ['ground', 'low', 'medium', 'ground', 'medium'] },
  ],

  groundWeight(width, time) {
    return lerp(1.0, Math.pow(width / 70.0, 2.0), time / (time + this.SHRINK_TIME));
  },

  speedAt(time, sight) {
    const wanted = this.START_SPEED + this.SPEED_GAIN * Math.log(1.0 + time / this.SPEED_WARMUP);
    const limit = sight / (this.SHORTEST_VIEW_TIME * this.BIRD_HURRY);
    return wanted / Math.pow(1.0 + Math.pow(wanted / limit, 4.0), 0.25);
  },

  shrink(pair, time) {
    return lerp(pair[0], pair[1], time / (time + this.SHRINK_TIME));
  },

  choosePattern(time, recent) {
    let ready = [];
    for (const p of this.PATTERNS) {
      if (time >= p.from) ready.push(p.items);
    }
    if (ready.length > 2) {
      ready = ready.filter((items) => !recent.includes(items));
    }
    if (time >= this.SURPRISE_FROM) ready.push(this.makeSurprise(time));
    const longBonus = 2.0 * time / (time + 120.0);
    const weights = ready.map((items) => Math.pow(items.length, longBonus));
    let total = 0;
    for (const w of weights) total += w;
    let pick = Math.random() * total;
    for (let i = 0; i < ready.length; i++) {
      pick -= weights[i];
      if (pick <= 0.0) return ready[i];
    }
    return ready[ready.length - 1];
  },

  makeSurprise(time) {
    const length = 4 + Math.floor(Math.log(time / this.SURPRISE_FROM) / Math.log(2.0) * 1.5);
    const items = [];
    const limit = Math.min(length, this.LONGEST_SURPRISE);
    while (items.length < limit) {
      const item = toast(['ground', 'ground', 'medium', 'medium', 'low', 'high']);
      const count = items.length;
      if (count < 2 || items[count - 1] !== item || items[count - 2] !== item) {
        items.push(item);
      }
    }
    return items;
  },
};

/* ---------- procedural audio (audio.gd) ---------- */
class AudioEngine {
  constructor() {
    this.enabled = true;
    this.ctx = null;
    this.buffers = null;
    this.sources = [];
  }

  _ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { this.ctx = new AC(); } catch (e) { return null; }
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  _build(ac) {
    const RATE = 22050;
    const defs = {
      jump: { notes: [[420.0, 780.0, 0.15]], volume: 0.28 },
      star: { notes: [[880.0, 880.0, 0.08], [1318.5, 1318.5, 0.22]], volume: 0.25 },
      over: { notes: [[440.0, 430.0, 0.16], [349.2, 340.0, 0.16], [261.6, 250.0, 0.34]], volume: 0.3 },
      click: { notes: [[620.0, 520.0, 0.06]], volume: 0.22 },
    };
    this.buffers = {};
    for (const name of Object.keys(defs)) {
      const def = defs[name];
      let total = 0;
      for (const n of def.notes) total += Math.floor(RATE * n[2]);
      const buffer = ac.createBuffer(1, total, RATE);
      const data = buffer.getChannelData(0);
      let offset = 0;
      for (const note of def.notes) {
        const count = Math.floor(RATE * note[2]);
        let angle = 0;
        for (let i = 0; i < count; i++) {
          const t = i / count;
          angle += TAU * lerp(note[0], note[1], t) / RATE;
          const shape = Math.min(i / (RATE * 0.006), 1.0) * Math.pow(1.0 - t, 1.6);
          const wave = Math.sin(angle) + 0.2 * Math.sin(angle * 2.0);
          const sample = Math.trunc(wave * shape * def.volume * 26000.0);
          data[offset + i] = clamp(sample / 32768, -1, 1);
        }
        offset += count;
      }
      this.buffers[name] = buffer;
    }
  }

  play(name) {
    if (!this.enabled) return;
    const ac = this._ensure();
    if (!ac) return;
    try {
      if (!this.buffers) this._build(ac);
      const src = ac.createBufferSource();
      src.buffer = this.buffers[name];
      src.connect(ac.destination);
      src.onended = () => {
        const idx = this.sources.indexOf(src);
        if (idx >= 0) this.sources.splice(idx, 1);
      };
      this.sources.push(src);
      src.start();
    } catch (e) { /* audio is non-critical */ }
  }
}
'use strict';

/* ==========================================================================
   dino.js — the dinosaur: movement, physics, animation, and drawing.
   ========================================================================== */

class Dino {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.scale = 1;
    this.groundY = 0;
    this.speedY = 0;
    this.onGround = true;
    this.hurt = false;
    this.lifeTime = 0;
    this.jumpWanted = 0;
    this.happyTime = 0;
    this.blinkTime = 2.0;
    this.squash = 0;
    this.duckHeld = false;
    this.diving = false;
    this.duck = 0;
    this.runPhase = 0;
    this.onJumped = null;
    this.onLanded = null;

    this.GREEN = C('#9CC98B');
    this.LIGHT = C('#B9DDA6');
    this.DARK = C('#4F7253');
    this.CREAM = C('#FFF3DC');
    this.SPIKE = C('#F8C98B');
    this.PINK = C('#F7AFA8');
    this.BLACK = C('#3A3D35');
  }

  reset() {
    this.y = this.groundY;
    this.speedY = 0;
    this.onGround = true;
    this.hurt = false;
    this.jumpWanted = 0;
    this.happyTime = 0;
    this.squash = 0;
    this.duckHeld = false;
    this.diving = false;
    this.duck = 0;
  }

  setGround(newGroundY) {
    this.y += newGroundY - this.groundY;
    this.groundY = newGroundY;
  }

  pressJump() {
    this.jumpWanted = 0.12; // JUMP_MEMORY
  }

  releaseJump() {
    if (this.speedY < -380.0) this.speedY = -380.0; // SHORT_JUMP_SPEED
  }

  holdDuck(held) {
    if (held && !this.duckHeld && !this.onGround) {
      this.diving = true;
    }
    if (!held) this.diving = false;
    this.duckHeld = held;
  }

  beHappy() { this.happyTime = 0.7; }

  beHurt() {
    this.hurt = true;
    this.squash = 0;
  }

  move(delta) {
    this.lifeTime += delta;
    this.runPhase += delta * lerp(17.0, 23.0, this.duck);
    this.happyTime -= delta;
    this.jumpWanted -= delta;
    this.squash = lerp(this.squash, 0.0, 1.0 - Math.exp(-11.0 * delta));
    this.blinkTime -= delta;
    if (this.blinkTime < -0.12) this.blinkTime = randRange(1.8, 4.5);

    if (this.onGround && this.jumpWanted > 0.0) {
      this.speedY = -920.0; // JUMP_SPEED
      this.onGround = false;
      this.jumpWanted = 0;
      this.squash = -0.17;
      if (this.onJumped) this.onJumped();
    }
    if (!this.onGround) {
      const gravity = this.diving ? 6500.0 : 2600.0;
      this.y += this.speedY * delta + 0.5 * gravity * delta * delta;
      this.speedY += gravity * delta;
      if (this.y >= this.groundY) {
        this.y = this.groundY;
        this.speedY = 0;
        this.onGround = true;
        this.diving = false;
        this.squash = 0.17;
        if (this.onLanded) this.onLanded(this.x, this.y);
      }
    }

    const low = this.duckHeld && this.onGround ? 1.0 : 0.0;
    this.duck = moveToward(this.duck, low, delta / 0.1);
  }

  getHitBox() {
    const corner = {
      x: lerp(-16, -16, this.duck),
      y: lerp(-84, -48, this.duck),
    };
    const size = {
      x: lerp(48, 48, this.duck),
      y: lerp(80, 44, this.duck),
    };
    return { x: this.x + corner.x, y: this.y + corner.y, w: size.x, h: size.y };
  }

  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.scale, this.scale);
    this.drawShadow(ctx);

    const low = smoothstep(this.duck);
    ctx.translate(-7, 0);
    ctx.scale(
      (1.0 + this.squash) * (1.0 + 0.06 * low),
      (1.0 - this.squash) * (1.0 - 0.22 * low)
    );

    const step = Math.sin(this.runPhase);
    let leftLift = 3.0;
    let rightLift = 7.0;
    let bob = 0.0;
    if (this.onGround) {
      leftLift = Math.max(step, 0) * 8.0;
      rightLift = Math.max(-step, 0) * 8.0;
      bob = -Math.abs(step) * 2.5;
    }
    const body = { x: -5.0 * low, y: bob };
    const head = {
      x: 0,
      y: this.onGround ? -Math.abs(Math.sin(this.runPhase - 0.6)) * 3.0 : -1.0,
    };
    head.x += 13 * low;
    head.y += 29 * low;

    const headSpikes = [{ x: 6, y: -100 }, { x: -13, y: -92 }, { x: -26, y: -76 }];
    this.drawSpike(ctx, { x: -27 + body.x, y: -36 + body.y });
    for (const sp of headSpikes) {
      this.drawSpike(ctx, { x: sp.x + head.x, y: sp.y + head.y });
    }

    this.drawBody(ctx, 3.0, this.DARK, body, head, leftLift, rightLift);
    this.drawBody(ctx, 0.0, this.GREEN, body, head, leftLift, rightLift);

    Shapes.oval(ctx, { x: -2 + head.x, y: -84 + head.y }, { x: 15, y: 7 }, this.LIGHT);
    Shapes.oval(ctx, { x: 7 + body.x, y: -21 + body.y }, { x: 15, y: 14 }, this.CREAM);
    const swing = this.onGround ? step * 2.0 : -7.0;
    this.drawArm(ctx, { x: -9 + body.x, y: -30 + body.y }, { x: -15 + body.x, y: -22 - swing + body.y });
    this.drawArm(ctx, { x: 21 + body.x, y: -30 + body.y }, { x: 28 + body.x, y: -24 + swing + body.y });
    if (low > 0.0) {
      this.drawHead(ctx, 3.0 * low, this.DARK, head);
      this.drawHead(ctx, 0.0, this.GREEN, head);
      Shapes.oval(ctx, { x: -2 + head.x, y: -84 + head.y }, { x: 15, y: 7 }, this.LIGHT);
    }
    this.drawFace(ctx, head);
    ctx.restore();
  }

  drawShadow(ctx) {
    const height = this.groundY - this.y;
    const size = clamp(1.0 - height / 320.0, 0.4, 1.0);
    ctx.save();
    ctx.translate(-9, height + 1.0);
    Shapes.oval(ctx, { x: 0, y: 0 },
      { x: (38 + 8 * this.duck) * size, y: 6.5 * size },
      { r: 0.36, g: 0.33, b: 0.2, a: 0.2 * size });
    ctx.restore();
  }

  drawSpike(ctx, center) {
    Shapes.dot(ctx, center, 10.0, this.DARK);
    Shapes.dot(ctx, center, 7.0, this.SPIKE);
  }

  drawArm(ctx, shoulder, hand) {
    Shapes.pill(ctx, shoulder, hand, 7.0, this.DARK);
    Shapes.pill(ctx, shoulder, hand, 4.5, this.GREEN);
  }

  drawFace(ctx, up) {
    const left = { x: 9 + up.x, y: -66 + up.y };
    const right = { x: 35 + up.x, y: -66 + up.y };
    Shapes.oval(ctx, { x: -3 + up.x, y: -55 + up.y }, { x: 7, y: 4.5 }, this.PINK);
    Shapes.oval(ctx, { x: 41 + up.x, y: -55 + up.y }, { x: 5, y: 4.5 }, this.PINK);
    Shapes.dot(ctx, { x: 20 + up.x, y: -65 + up.y }, 1.2, this.DARK);
    Shapes.dot(ctx, { x: 26 + up.x, y: -65 + up.y }, 1.2, this.DARK);
    const mouth = { x: 23 + up.x, y: -58 + up.y };

    if (this.hurt) {
      for (const eye of [left, right]) {
        Shapes.dot(ctx, eye, 8.5, this.BLACK);
        Shapes.dot(ctx, eye, 6.5, WHITE);
        Shapes.dot(ctx, eye, 2.8, this.BLACK);
      }
      Shapes.oval(ctx, { x: mouth.x, y: mouth.y + 4 }, { x: 3.5, y: 4.5 }, this.BLACK);
    } else if (this.happyTime > 0.0) {
      ctx.strokeStyle = css(this.BLACK);
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      for (const eye of [left, right]) {
        ctx.beginPath();
        ctx.arc(eye.x, eye.y + 3, 6.0, Math.PI * 1.05, Math.PI * 1.95);
        ctx.stroke();
      }
      const smile = [];
      for (let i = 0; i < 13; i++) {
        const angle = Math.PI * i / 12.0;
        smile.push({ x: mouth.x + Math.cos(angle) * 7.0, y: mouth.y + Math.sin(angle) * 9.0 });
      }
      Shapes.blob(ctx, smile, this.BLACK);
      Shapes.oval(ctx, { x: mouth.x, y: mouth.y + 5.5 }, { x: 3.5, y: 2.5 }, this.PINK);
    } else {
      const open = clamp(Math.abs(this.blinkTime + 0.06) / 0.06, 0.12, 1.0);
      for (const eye of [left, right]) {
        Shapes.oval(ctx, eye, { x: 6.0, y: 7.5 * open }, this.BLACK);
        if (open > 0.8) {
          Shapes.dot(ctx, { x: eye.x + 2, y: eye.y - 3 }, 2.5, WHITE);
          Shapes.dot(ctx, { x: eye.x - 2, y: eye.y + 3 }, 1.2, WHITE);
        }
      }
      ctx.strokeStyle = css(this.BLACK);
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(mouth.x, mouth.y, 5.0, Math.PI * 0.12, Math.PI * 0.88);
      ctx.stroke();
    }
  }

  drawBody(ctx, grow, color, body, head, leftLift, rightLift) {
    const wag = Math.sin(this.lifeTime * 7.0) * 5.0;
    for (let i = 0; i < 24; i++) {
      const t = i / 23.0;
      const tail = {
        x: -12.0 - 41.0 * t + body.x,
        y: -17.0 + 5.0 * Math.sin(t * Math.PI) - 23.0 * t * t + wag * t * t + body.y,
      };
      Shapes.dot(ctx, tail, lerp(14.0, 5.0, t) + grow, color);
    }
    this.drawLeg(ctx, { x: -11 + body.x, y: -12 + body.y }, leftLift, grow, color);
    this.drawLeg(ctx, { x: 11 + body.x, y: -12 + body.y }, rightLift, grow, color);
    Shapes.oval(ctx, { x: 1 + body.x, y: -25 + body.y }, { x: 26 + grow, y: 20 + grow }, color);
    this.drawHead(ctx, grow, color, head);
  }

  drawHead(ctx, grow, color, head) {
    Shapes.oval(ctx, { x: 11 + head.x, y: -69 + head.y }, { x: 36 + grow, y: 30 + grow }, color);
    Shapes.oval(ctx, { x: 15 + head.x, y: -59 + head.y }, { x: 38 + grow, y: 21 + grow }, color);
  }

  drawLeg(ctx, hip, lift, grow, color) {
    const foot = { x: hip.x + 1.0 + lift * 0.5, y: -7.0 - lift };
    Shapes.pill(ctx, hip, foot, 7.0 + grow, color);
    Shapes.oval(ctx, { x: foot.x + 3, y: foot.y + 1 }, { x: 10 + grow, y: 6 + grow }, color);
  }
}
'use strict';

/* ==========================================================================
   world.js — storybook landscape: sky, parallax hills, path, meadow,
   sun, moon, clouds, stars, and little daytime visitors.
   Scrolling layers are pre-painted into small repeating tiles.
   ========================================================================== */

// Total pixels allowed across all scrolling background tiles (about 40 MB of
// canvas memory). It is also used to cap the main canvas density so the tiles
// can always be blitted 1:1 instead of being resampled every frame.
const TILE_PIXEL_BUDGET = 10000000;

class World {
  constructor() {
    this.view = { x: 1152, y: 648 };
    this.groundY = 520;
    this.pixelW = 1152;
    this.pixelH = 648;
    this.sx = 1;
    this.sy = 1;
    this.tileScale = 1;
    this.skyCanvas = null;
    this.skyNight = -1;
    this.travel = 0;
    this.time = 0;
    this.night = 0;
    this.paintedNight = 0;
    this.pending = 0;
    this.turn = 0;
    this.tall = false;
    this.layers = [];

    this.starGroups = [];
    this.starSizes = [1.6, 2.2, 2.8];
    for (let g = 0; g < 3; g++) {
      const spots = [];
      for (let i = 0; i < 12; i++) spots.push({ x: Math.random(), y: randRange(0.04, 0.6) });
      this.starGroups.push(spots);
    }
    this.clouds = [];
    for (let i = 0; i < 5; i++) {
      this.clouds.push({
        x: i / 5.0 + randRange(0.0, 0.08),
        y: [0.36, 0.2, 0.46, 0.28, 0.4][i],
        speed: randRange(0.04, 0.09),
        size: randRange(0.7, 1.1),
      });
    }
    // Scores from world.gd
    this.decorRows = [];
    for (let i = 0; i < 3; i++) this.decorRows.push(this.makeDecor());
  }

  makeDecor() {
    const items = [];
    const kinds = ['grass', 'daisy', 'grass', 'pebbles', 'daisy', 'grass', 'mushroom', 'grass'];
    const colors = [C('#FFFFFF'), C('#FFFFFF'), C('#F7A6A6')];
    for (let i = 0; i < 24; i++) {
      items.push({
        kind: kinds[i % kinds.length],
        x: i * 100.0 + randRange(0.0, 60.0),
        y: randRange(0.3, 0.85),
        color: toast(colors),
      });
    }
    return items;
  }

  setView(viewW, viewH, groundY, pixelW = viewW, pixelH = viewH) {
    this.view = { x: viewW, y: viewH };
    this.groundY = groundY;
    this.pixelW = pixelW;
    this.pixelH = pixelH;
    this.sx = pixelW / viewW;
    this.sy = pixelH / viewH;
    this.tall = viewW < viewH;
    this.buildLayers();
  }

  // Geometry of the scrolling tile layers. Only the rows that can actually be
  // seen are kept: hills are cut where the opaque road takes over, and each
  // meadow row is cut where the next row (painted on top of it) begins. This
  // removes thousands of hidden transparent pixels that would otherwise be
  // blended on every frame.
  layerGeometry(viewW, viewH, groundY) {
    const gy = groundY;
    const depth = viewH - gy;
    const edges = depth < 220.0 ? [28.0, 84.0] : [28.0, 130.0, 270.0];
    const hillBottom = gy - 12.0;
    const geoms = [
      { parallax: 0.05, repeat: 2000, top: gy - 148.0 - 30 * 1.4 - 3, bottom: hillBottom },
      { parallax: 0.12, repeat: 1800, top: gy - 100.0 - 30 * 1.4 - 48 * 0.75 - 4, bottom: hillBottom },
      { parallax: 0.28, repeat: 2200, top: gy - 54.0 - 20 * 1.4 - 48 * 1.1 - 4, bottom: hillBottom },
      { parallax: 1.0, repeat: 2400, top: gy - 21.0 - 2.5 * 1.4 - 12 - 4, bottom: gy + 26 },
    ];
    const meadowParallax = [1.0, 1.14, 1.28];
    for (let row = 0; row < edges.length; row++) {
      const top = gy + edges[row] - 17.0;
      const bottom = row + 1 < edges.length ? gy + edges[row + 1] + 8.0 : viewH + 2.0;
      geoms.push({ parallax: meadowParallax[row], repeat: 2400, row, top, bottom });
    }
    for (const g of geoms) {
      g.top = clamp(g.top, 0, viewH);
      g.bottom = clamp(g.bottom, 0, viewH + 2.0);
      if (g.bottom - g.top < 0.5) g.bottom = g.top;
    }
    return geoms;
  }

  // The largest tile density that keeps all background tiles within the
  // memory budget. main.js uses this before sizing the canvas, so the game
  // canvas and the tiles always share the same pixel density (1:1 blits).
  tileScaleLimit(viewW, viewH, groundY) {
    let area = 0;
    for (const g of this.layerGeometry(viewW, viewH, groundY)) {
      area += g.repeat * Math.max(0, g.bottom - g.top);
    }
    return Math.sqrt(TILE_PIXEL_BUDGET / Math.max(1, area));
  }

  buildLayers() {
    const geoms = this.layerGeometry(this.view.x, this.view.y, this.groundY);
    const paints = [
      this.paintFarHills,
      this.paintMiddleHills,
      this.paintNearHills,
      this.paintRoad,
    ];
    let naturalArea = 0;
    for (const g of geoms) naturalArea += g.repeat * Math.max(0, g.bottom - g.top);

    // Paint the tiles at the screen's real pixel density so each one is
    // blitted 1:1 (no per-frame resampling). main.js already caps the canvas
    // density to tileScaleLimit(), so the fit below is only a safety net.
    const fit = Math.sqrt(TILE_PIXEL_BUDGET / Math.max(1, naturalArea));
    const tileScale = fit >= this.sx ? this.sx : Math.max(0.35, fit);
    this.tileScale = tileScale;

    this.layers = [];
    for (let i = 0; i < geoms.length; i++) {
      const spec = geoms[i];
      const logicalH = spec.bottom - spec.top;
      if (logicalH <= 0.5) continue;
      const paint = spec.row === undefined
        ? paints[i]
        : (ctx, on) => this.paintMeadow(ctx, on, spec.row, this.decorRows[spec.row]);
      const layer = {
        repeat: spec.repeat,
        parallax: spec.parallax,
        viewX: spec.repeat,
        paint,
        scale: tileScale,
        top: spec.top,
        bottom: spec.bottom,
        canvas: document.createElement('canvas'),
      };
      layer.canvas.width = Math.max(1, Math.round(spec.repeat * tileScale));
      layer.canvas.height = Math.max(1, Math.ceil(logicalH * tileScale));
      const tctx = layer.canvas.getContext('2d');
      tctx.setTransform(tileScale, 0, 0, tileScale, 0, -spec.top * tileScale);
      layer.paint.call(this, tctx, layer);
      this.layers.push(layer);
    }
    this.paintedNight = this.night;
    this.pending = 0;
    this.skyCanvas = null;
    this.skyNight = -1;
  }

  repaintOne() {
    const n = this.layers.length;
    if (!n) return;
    const layer = this.layers[this.turn % n];
    this.turn = (this.turn + 1) % n;
    const tctx = layer.canvas.getContext('2d');
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
    tctx.setTransform(layer.scale, 0, 0, layer.scale, 0, -layer.top * layer.scale);
    layer.paint.call(this, tctx, layer);
  }

  move(delta, speed) {
    this.time += delta;
    this.travel += speed * delta;

    if (this.night !== this.paintedNight) {
      this.paintedNight = this.night;
      this.pending = this.layers.length;
    }
    if (this.pending > 0) {
      this.pending--;
      this.repaintOne();
    }
  }

  mix(day, dark) {
    return lerpC(C(day), C(dark), this.night);
  }

  /* ---------- per-frame draw ---------- */
  draw(ctx) {
    this.paintSky(ctx);

    // night stars
    for (let g = 0; g < this.starGroups.length; g++) {
      const alpha = this.night * (0.65 + 0.3 * Math.sin(this.time * 1.3 + g * 2.1));
      if (alpha <= 0.001) continue;
      const color = C('#FFF5D9', alpha);
      for (const spot of this.starGroups[g]) {
        Shapes.dot(ctx, { x: spot.x * this.view.x, y: spot.y * this.groundY }, this.starSizes[g], color);
      }
    }

    const place = { x: this.view.x * 0.78, y: this.groundY * 0.3 };
    if (this.night < 1) {
      ctx.save();
      ctx.translate(place.x, place.y + 90 * this.night);
      ctx.globalAlpha = 1 - this.night;
      this.paintSun(ctx);
      ctx.restore();
    }
    if (this.night > 0) {
      ctx.save();
      ctx.translate(place.x, place.y + 90 * (1 - this.night));
      ctx.globalAlpha = this.night;
      this.paintMoon(ctx);
      ctx.restore();
    }

    // clouds
    const rangeX = this.view.x + 280;
    for (const cloud of this.clouds) {
      const x = mod(cloud.x * rangeX - this.travel * cloud.speed - this.time * 5.0, rangeX) - 140;
      ctx.save();
      ctx.translate(x, cloud.y * this.groundY);
      this.paintCloud(ctx, cloud.size);
      ctx.restore();
    }

    // hills
    this.drawTiles(ctx, 0, 3);
    if (this.night < 1) this.paintVisitors(ctx);
    // path and meadow
    this.drawTiles(ctx, 3, this.layers.length);
  }

  drawTiles(ctx, from, to) {
    // The caller's transform maps logical units to the physical canvas. Tiles
    // are drawn in device pixels instead, so when they were painted at the
    // screen's pixel density every tile is a plain integer-aligned 1:1 blit.
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    for (let i = from; i < to; i++) {
      const layer = this.layers[i];
      if (!layer) continue;
      const canvas = layer.canvas;
      const native = Math.abs(layer.scale - this.sx) < 1e-6;
      const width = canvas.width * this.sx / layer.scale;
      const height = canvas.height * this.sy / layer.scale;
      const period = canvas.width / layer.scale;
      const y = layer.top * this.sy;
      const off = -mod(this.travel * layer.parallax, period) * this.sx;
      if (native) {
        const ix = Math.round(off);
        const iy = Math.round(y);
        for (let x = ix; x < this.pixelW; x += canvas.width) {
          if (x + canvas.width > 0) ctx.drawImage(canvas, x, iy);
        }
      } else {
        for (let x = off; x < this.pixelW; x += width) {
          if (x + width > 0) ctx.drawImage(canvas, x, y, width, height);
        }
      }
    }
    ctx.restore();
  }

  /* ---------- sky, sun, moon, clouds ---------- */
  paintSky(ctx) {
    // A linear gradient over a high-DPI canvas is one of the slowest fills in
    // software-rendered Firefox, so keep the sky in a cached canvas at device
    // resolution and blit it 1:1. It is only re-shaded when the night value
    // changes noticeably (day/night transitions), not every frame.
    const w = this.pixelW;
    const skyH = Math.max(1, Math.ceil(this.groundY * this.sy));
    if (!this.skyCanvas || this.skyCanvas.width !== w || this.skyCanvas.height !== skyH) {
      this.skyCanvas = document.createElement('canvas');
      this.skyCanvas.width = w;
      this.skyCanvas.height = skyH;
      this.skyNight = -1;
    }
    const skyDiff = Math.abs(this.night - this.skyNight);
    if (this.skyNight < 0 || skyDiff >= 0.01 ||
        (skyDiff > 0 && (this.night === 0 || this.night === 1))) {
      this.skyNight = this.night;
      const sctx = this.skyCanvas.getContext('2d', { alpha: false });
      const top = this.mix('#FBDCC4', '#33456B');
      const bottom = this.mix('#FFF4DA', '#5D7096');
      const grad = sctx.createLinearGradient(0, 0, 0, skyH);
      grad.addColorStop(0, css(top));
      grad.addColorStop(1, css(bottom));
      sctx.setTransform(1, 0, 0, 1, 0, 0);
      sctx.fillStyle = grad;
      sctx.fillRect(0, 0, w, skyH);
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.skyCanvas, 0, 0);
    ctx.restore();
  }

  paintSun(ctx) {
    const sun = C('#FCD488');
    const pink = C('#F7B2A9');
    const line = { r: 0.62, g: 0.42, b: 0.25, a: 1 };
    Shapes.dot(ctx, { x: 0, y: 0 }, 76, C('#FFE6AD', 0.35));
    Shapes.dot(ctx, { x: 0, y: 0 }, 60, C('#FFE0A3', 0.5));
    Shapes.dot(ctx, { x: 0, y: 0 }, 44, sun);
    Shapes.sleepyFace(ctx, { x: 0, y: 0 }, 1.25, line, setAlpha(pink, 1));
  }

  paintMoon(ctx) {
    const color = C('#FFF0C7');
    Shapes.dot(ctx, { x: 0, y: 0 }, 62, setAlpha(color, 0.08));
    const pts = [];
    for (let i = 0; i < 33; i++) {
      const angle = lerp(-Math.PI * 0.68, Math.PI * 0.68, i / 32.0) + Math.PI;
      pts.push({ x: Math.cos(angle) * 40, y: Math.sin(angle) * 40 });
    }
    const tip = pts[32];
    const start = pts[0];
    for (let i = 1; i < 20; i++) {
      const t = i / 20.0;
      pts.push({ x: lerp(tip.x, start.x, t) - 38 * Math.sin(t * Math.PI), y: lerp(tip.y, start.y, t) });
    }
    Shapes.blob(ctx, pts, color);
  }

  paintCloud(ctx, size) {
    for (const shift of [{ x: 0, y: 5 }, { x: 0, y: 0 }]) {
      const color = shift.y > 0 ? this.mix('#F9E4D3', '#5F7196') : this.mix('#FFFDF8', '#7486A9');
      const mx = shift.x * size, my = shift.y * size;
      Shapes.pill(ctx, { x: mx - 46 * size, y: my + 10 * size }, { x: mx + 50 * size, y: my + 10 * size }, 15 * size, color);
      Shapes.dot(ctx, { x: mx - 22 * size, y: my - 4 * size }, 23 * size, color);
      Shapes.dot(ctx, { x: mx + 10 * size, y: my - 13 * size }, 30 * size, color);
      Shapes.dot(ctx, { x: mx + 36 * size, y: my }, 19 * size, color);
    }
  }

  /* ---------- hills ---------- */
  paintFarHills(ctx, on) {
    this.paintStrip(ctx, on, this.mix('#F7D9C2', '#46587C'), 148, 30, 2);
  }

  paintMiddleHills(ctx, on) {
    this.paintStrip(ctx, on, this.mix('#E3DDAF', '#4C6580'), 100, 30, 2);
    this.paintTrees(ctx, on, 100, 30, 2, 4, 0.75, this.mix('#CDD49D', '#486279'));
  }

  paintNearHills(ctx, on) {
    this.paintStrip(ctx, on, this.mix('#CBDA9F', '#55748A'), 54, 20, 4);
    this.paintTrees(ctx, on, 54, 20, 4, 3, 1.1, this.mix('#AECB89', '#4B6B80'));
  }

  stripY(x, repeat, height, wave, waves) {
    const angle = TAU * x / repeat;
    const bump = Math.sin(angle * waves) + 0.35 * Math.sin(angle * Math.round(waves * 1.6) + 1.0);
    return this.groundY - height - bump * wave;
  }

  copies(on) {
    // The tile is exactly one repeat wide; anything painted past that is
    // clipped by the canvas anyway.
    return Math.max(1, Math.ceil(on.viewX / on.repeat));
  }

  paintStrip(ctx, on, color, height, wave, waves) {
    const steps = Math.floor(on.repeat / 12.0) + 2;
    const pts = [];
    for (let i = 0; i < steps; i++) {
      const x = i * 12.0;
      pts.push({ x, y: this.stripY(x, on.repeat, height, wave, waves) });
    }
    ctx.strokeStyle = css(color);
    ctx.lineWidth = 2.0;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    const fillPts = pts.concat([
      { x: pts[pts.length - 1].x, y: this.view.y + 2.0 },
      { x: 0, y: this.view.y + 2.0 },
    ]);
    ctx.beginPath();
    ctx.moveTo(fillPts[0].x, fillPts[0].y);
    for (let i = 1; i < fillPts.length; i++) ctx.lineTo(fillPts[i].x, fillPts[i].y);
    ctx.closePath();
    ctx.fillStyle = css(color);
    ctx.fill();
  }

  paintTrees(ctx, on, height, wave, waves, groups, size, leaves) {
    const trunk = this.mix('#C9A98A', '#4A5A70');
    const copies = this.copies(on);
    for (let i = 0; i < groups * copies; i++) {
      const kind = i % groups;
      const x = (i + 0.3 + 0.2 * Math.sin(kind * 2.7)) * on.repeat / groups;
      for (let part = 0; part < 2 + kind % 2; part++) {
        const treeX = x + part * 34.0 * size;
        const treeSize = size * (1.0 - 0.18 * part);
        const base = { x: treeX, y: this.stripY(treeX, on.repeat, height, wave, waves) + 3.0 };
        ctx.strokeStyle = css(trunk);
        ctx.lineWidth = 4.0 * treeSize;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(base.x, base.y);
        ctx.lineTo(base.x, base.y - 20.0 * treeSize);
        ctx.stroke();
        Shapes.oval(ctx, { x: base.x, y: base.y - 30.0 * treeSize }, { x: 14 * treeSize, y: 18 * treeSize }, leaves);
        Shapes.oval(ctx, { x: base.x - 4 * treeSize, y: base.y - 37.0 * treeSize },
          { x: 5 * treeSize, y: 6 * treeSize }, lightenC(leaves, 0.18));
      }
    }
  }

  /* ---------- path and meadow ---------- */
  paintRoad(ctx, on) {
    const backGrass = this.mix('#B5CF8B', '#5C8089');
    this.paintStrip(ctx, on, backGrass, 21.0, 2.5, 17);
    this.paintBlades(ctx, on, backGrass, 21.0, 2.5, 17, 25);
    this.paintStrip(ctx, on, this.mix('#E9CFA0', '#75868F'), 11.0, 1.5, 11);
    this.paintStrip(ctx, on, this.mix('#F6E3BC', '#8998A0'), 7.0, 1.5, 11);
    const speck = this.mix('#E3C898', '#76868F');
    const copies = this.copies(on);
    for (let i = 0; i < 27 * copies; i++) {
      const kind = i % 27;
      const spot = {
        x: i * on.repeat / 27.0 + 30.0 * Math.sin(kind * 1.9),
        y: this.groundY + 12.0 + 5.0 * Math.sin(kind * 2.3),
      };
      Shapes.oval(ctx, spot, { x: 5.0 + 2.0 * Math.sin(kind * 3.1), y: 2.2 }, speck);
    }
  }

  paintMeadow(ctx, on, row, items) {
    const depth = this.view.y - this.groundY;
    const edges = depth < 220.0 ? [28.0, 84.0] : [28.0, 130.0, 270.0];
    if (row >= edges.length) return;
    const colors = [
      this.mix('#A6C97F', '#51757E'),
      this.mix('#94BC72', '#476A73'),
      this.mix('#84AF67', '#3E5F69'),
    ];
    const color = colors[row];
    const top = edges[row];
    const bottom = row + 1 < edges.length ? edges[row + 1] : depth;
    this.paintStrip(ctx, on, color, -top, 4.0, 14 - row * 3);
    this.paintBlades(ctx, on, color, -top, 4.0, 14 - row * 3, 39 - row * 6);
    const copies = this.copies(on);
    for (let copy = 0; copy < copies; copy++) {
      for (const item of items) {
        const base = {
          x: item.x + copy * on.repeat,
          y: this.groundY + lerp(top + 12.0, bottom, item.y),
        };
        this.paintPlant(ctx, item, base, 1.0 + row * 0.18, color);
      }
    }
  }

  paintBlades(ctx, on, color, height, wave, waves, count) {
    const copies = this.copies(on);
    ctx.strokeStyle = css(color);
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < count * copies; i++) {
      const x = i * on.repeat / count + 18.0 * Math.sin((i % count) * 2.1);
      const base = { x, y: this.stripY(x, on.repeat, height, wave, waves) + 3.0 };
      for (const blade of [{ x: -6, y: -8 }, { x: 0, y: -12 }, { x: 6, y: -8 }]) {
        ctx.beginPath();
        ctx.moveTo(base.x + blade.x * 0.4, base.y);
        ctx.lineTo(base.x + blade.x, base.y + blade.y);
        ctx.stroke();
      }
    }
  }

  paintPlant(ctx, item, base, size, grass) {
    if (item.kind === 'grass') {
      const bladeColor = darkenC(grass, 0.14);
      ctx.strokeStyle = css(bladeColor);
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      for (const blade of [{ x: -7, y: -7 }, { x: 0, y: -11 }, { x: 7, y: -7 }]) {
        ctx.beginPath();
        ctx.moveTo(base.x + blade.x * 0.5, base.y);
        ctx.lineTo(base.x + blade.x * size, base.y + blade.y * size);
        ctx.stroke();
      }
    } else if (item.kind === 'pebbles') {
      const stone = this.mix('#E4DCC8', '#8A9AA3');
      Shapes.oval(ctx, base, { x: 8 * size, y: 5 * size }, stone);
      Shapes.oval(ctx, { x: base.x + 12 * size, y: base.y + 2 * size },
        { x: 5 * size, y: 3 * size }, darkenC(stone, 0.08));
    } else if (item.kind === 'daisy') {
      this.paintDaisy(ctx, base, size, item.color, darkenC(grass, 0.2));
    } else if (item.kind === 'mushroom') {
      this.paintMushroom(ctx, base, size);
    }
  }

  paintDaisy(ctx, base, size, color, stem) {
    const tint = this.mix('#FFFFFF', '#C9D4EA');
    const head = { x: base.x, y: base.y - 16.0 * size };
    ctx.strokeStyle = css(stem);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(head.x, head.y);
    ctx.stroke();
    Shapes.oval(ctx, { x: base.x + 5 * size, y: base.y - 5 * size },
      { x: 4.5 * size, y: 2.2 * size }, stem);
    for (let i = 0; i < 7; i++) {
      const a = TAU * i / 7.0;
      Shapes.dot(ctx, { x: head.x + Math.cos(a) * 4.6 * size, y: head.y + Math.sin(a) * 4.6 * size },
        2.7 * size, mulC(color, tint));
    }
    Shapes.dot(ctx, head, 3.0 * size, mulC(C('#F6C45F'), tint));
  }

  paintMushroom(ctx, base, size) {
    const tint = this.mix('#FFFFFF', '#BCC8E0');
    const cream = mulC(C('#FFF1DC'), tint);
    Shapes.pill(ctx, { x: base.x, y: base.y - 2 * size }, { x: base.x, y: base.y - 8 * size }, 3.6 * size, cream);
    const cap = [];
    for (let i = 0; i < 21; i++) {
      const angle = Math.PI + Math.PI * i / 20.0;
      cap.push({ x: base.x + Math.cos(angle) * 10.0 * size, y: base.y + (-8.0 + Math.sin(angle) * 10.0) * size });
    }
    Shapes.blob(ctx, cap, mulC(C('#EE9C8E'), tint));
    Shapes.dot(ctx, { x: base.x - 4 * size, y: base.y - 12 * size }, 1.8 * size, cream);
    Shapes.dot(ctx, { x: base.x + 3 * size, y: base.y - 14 * size }, 2.0 * size, cream);
  }

  /* ---------- daytime visitors ---------- */
  paintVisitors(ctx) {
    this.paintBird(ctx, 300.0);
    this.paintButterfly(ctx, 0.0, 0.66, C('#F7B2A9'));
    this.paintButterfly(ctx, 640.0, 0.56, C('#FCD488'));
  }

  paintButterfly(ctx, offset, height, color) {
    const rangeX = this.view.x + 900.0;
    const x = mod(this.view.x * 0.75 + offset - this.travel * 0.45 + Math.sin(this.time * 0.7) * 40.0, rangeX) - 60.0;
    if (x > this.view.x + 30.0) return;
    const body = { x, y: this.groundY * height + Math.sin(this.time * 2.0 + offset) * 14.0 };
    const flap = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 7.0 + offset));
    const wing = setAlpha(color, 1.0 - this.night);
    for (const side of [-1.0, 1.0]) {
      Shapes.oval(ctx, { x: body.x + 6 * flap * side, y: body.y - 4 }, { x: 7 * flap, y: 7 }, wing);
      Shapes.oval(ctx, { x: body.x + 5 * flap * side, y: body.y + 5 }, { x: 5 * flap, y: 5 }, wing);
    }
    ctx.strokeStyle = css({ r: 0.42, g: 0.4, b: 0.3, a: 1.0 - this.night });
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(body.x, body.y - 6);
    ctx.lineTo(body.x, body.y + 7);
    ctx.stroke();
  }

  paintBird(ctx, offset) {
    const rangeX = this.view.x + 1500.0;
    const x = mod(offset - this.travel * 0.2 - this.time * 22.0, rangeX) - 60.0;
    const lift = Math.sin(this.time * 5.0) * 4.0;
    const color = { r: 0.718, g: 0.612, b: 0.545, a: 1.0 - this.night };
    ctx.strokeStyle = css(color);
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const shift of [{ x: 0, y: 0 }, { x: 34, y: 16 }]) {
      const body = { x: x + shift.x, y: this.groundY * 0.36 + shift.y };
      const wings = [
        { x: body.x - 12, y: body.y - 5 - lift },
        { x: body.x - 5, y: body.y - 6 - lift * 0.4 },
        { x: body.x, y: body.y },
        { x: body.x + 5, y: body.y - 6 - lift * 0.4 },
        { x: body.x + 12, y: body.y - 5 - lift },
      ];
      ctx.beginPath();
      ctx.moveTo(wings[0].x, wings[0].y);
      for (let i = 1; i < wings.length; i++) ctx.lineTo(wings[i].x, wings[i].y);
      ctx.stroke();
    }
  }
}
'use strict';

/* ==========================================================================
   course.js — everything the dinosaur meets on the road: obstacles, birds,
   golden stars, and the small effects (particles and "+50" text).
   A direct port of course.gd.
   ========================================================================== */

class Course {
  constructor() {
    this.GREEN = C('#7DB596');
    this.GREEN_LIGHT = C('#A5D2B4');
    this.DARK = C('#456B58');
    this.TEXT = C('#3F5E42');
    this.GOLD = C('#FBD67C');
    this.GOLD_DARK = C('#D39A45');
    this.PINK = C('#F7A6A6');
    this.STONE = C('#D6CBC6');
    this.STONE_LIGHT = C('#EDE5E0');
    this.STONE_DARK = C('#83767A');
    this.WOOD = C('#D6A67C');
    this.WOOD_LIGHT = C('#F3D5AE');
    this.WOOD_DARK = C('#85604A');
    this.BLACK = C('#3A3D35');
    this.BIRD_LINE = C('#56607F');
    this.BIRD_COLORS = [C('#A9CDE8'), C('#F6B7AE'), C('#CDBBE8'), C('#FBD98F')];
    this.STONE_SHADOW = { r: 0.36, g: 0.33, b: 0.2, a: 0.18 };

    // The sizes match the drawings. Collisions use a slightly smaller box.
    // "from" is the running time at which an obstacle can appear.
    this.OBSTACLES = [
      { kind: 'cactus', width: 52.0, height: 58.0, from: 0 },
      { kind: 'round_cactus', width: 56.0, height: 46.0, from: 0 },
      { kind: 'stones', width: 72.0, height: 38.0, from: 0 },
      { kind: 'log', width: 78.0, height: 34.0, from: 0 },
      { kind: 'cactus', width: 58.0, height: 82.0, from: Balance.TALL_CACTUS_FROM },
      { kind: 'stump', width: 58.0, height: 40.0, from: Balance.STUMP_FROM },
      { kind: 'group', width: 104.0, height: 62.0, from: Balance.CACTUS_GROUP_FROM },
      { kind: 'log', width: 150.0, height: 34.0, from: 40 },
      { kind: 'row', width: 152.0, height: 62.0, from: 60 },
      { kind: 'row', width: 202.0, height: 62.0, from: 90 },
      { kind: 'log', width: 230.0, height: 34.0, from: 90 },
      { kind: 'row', width: 252.0, height: 62.0, from: 180 },
      { kind: 'row', width: 302.0, height: 62.0, from: 300 },
      { kind: 'row', width: 352.0, height: 62.0, from: 900 },
    ];

    // Birds fly at three heights. "levels" is the height of each bird's middle.
    this.BIRDS = [
      { kind: 'bird', name: 'high', action: 'run', width: 44.0, levels: [140.0] },
      { kind: 'bird', name: 'low', action: 'jump', width: 44.0, levels: [30.0] },
      { kind: 'bird', name: 'medium', action: 'duck', width: 60.0, levels: [84.0, 158.0] },
    ];
    this.BIRD_SIZE = { x: 44, y: 32 };
    this.FRIEND_SHIFT = 16.0;

    // The length of one full jump, from the jump numbers in dino.js.
    this.JUMP_TIME = 2.0 * 920.0 / 2600.0;
    this.FORGIVING = 5.0;

    this.viewWidth = 1152.0;
    this.groundY = 520.0;
    this.time = 0.0;
    this.dinoX = 190.0;
    this.distanceToNext = 0.0;
    this.nextOne = null;
    this.pattern = [];
    this.recentPatterns = [];
    this.lastGround = null;

    this.obstacles = [];
    this.stars = [];
    this.particles = [];
    this.texts = [];

    this.onDuckBirdAdded = null;
  }

  reset() {
    this.obstacles.length = 0;
    this.stars.length = 0;
    this.particles.length = 0;
    this.texts.length = 0;
    this.time = 0.0;
    this.distanceToNext = 400.0;
    this.nextOne = null;
    this.pattern = [];
    this.recentPatterns = [];
    this.lastGround = null;
  }

  move(delta, speed, runTime) {
    const step = speed * delta;
    for (const obstacle of this.obstacles) obstacle.x -= step * this.hurry(obstacle);
    for (const star of this.stars) star.x -= step;
    this.obstacles = this.obstacles.filter((o) => o.x > -60.0 - o.width / 2.0);
    this.stars = this.stars.filter((s) => s.x > -60.0);

    this.distanceToNext -= step;
    if (this.distanceToNext <= 0.0) this.addObstacle(speed, runTime);
  }

  // Effects keep moving after a collision, so they have their own function.
  moveEffects(delta) {
    this.time += delta;
    for (const bit of this.particles) {
      bit.life -= delta;
      bit.speed.y += 260.0 * delta;
      bit.place.x += bit.speed.x * delta;
      bit.place.y += bit.speed.y * delta;
    }
    for (const text of this.texts) {
      text.life -= delta;
      text.place.y -= 55.0 * delta;
    }
    this.particles = this.particles.filter((bit) => bit.life > 0.0);
    this.texts = this.texts.filter((text) => text.life > 0.0);
  }

  addObstacle(speed, runTime) {
    const now = this.nextOne || this.nextObstacle(runTime, speed);
    // "distanceToNext" is now zero or a bit less. Using the rest keeps the
    // spacing the same at every frame rate.
    now.x = this.startX(now) + this.distanceToNext;
    this.obstacles.push(now);
    if (now.kind === 'bird' && now.action === 'duck' && this.onDuckBirdAdded) {
      this.onDuckBirdAdded();
    }

    // Choose the next one already, because the safe gap depends on both.
    const rest = this.pattern.length === 0;
    this.nextOne = this.nextObstacle(runTime, speed);
    const extra = Balance.shrink(rest ? Balance.REST : Balance.WIGGLE, runTime);
    const gap = this.safeGap(now, this.nextOne, speed, runTime) + randRange(0.0, extra);
    // The gap counts from arrival to arrival. A bird needs less time to arrive,
    // so it must start a bit later.
    const arrival = this.travelTime(now, speed);
    this.distanceToNext +=
      speed * (gap + arrival - this.travelTime(this.nextOne, speed));

    // Put a star in the middle. High stars need a jump, so they need a wide gap.
    if (Math.random() < 0.36) {
      let height = 70.0;
      if (gap > 1.5) height = toast([70.0, 150.0, 175.0]);
      const starX = this.dinoX + speed * (arrival + gap / 2.0);
      this.stars.push({ x: starX, height });
    }
  }

  nextObstacle(runTime, speed) {
    if (this.pattern.length === 0) {
      const chosen = Balance.choosePattern(runTime, this.recentPatterns);
      this.recentPatterns.push(chosen);
      if (this.recentPatterns.length > 2) this.recentPatterns.shift();
      this.pattern = chosen.slice();
    }
    const wanted = this.pattern.shift();

    let item;
    if (wanted === 'ground') {
      // Never the same ground obstacle twice in a row.
      const ready = this.OBSTACLES.filter((option) => {
        const fits = option.width <= Math.max(speed * Balance.WIDEST_IN_SECONDS, 110.0);
        return runTime >= option.from && fits && option !== this.lastGround;
      });
      this.lastGround = this.pickGround(ready, runTime);
      item = { ...this.lastGround };
    } else {
      const bird = this.BIRDS.find((b) => b.name === wanted);
      item = { ...bird };
    }
    item.flower = Math.random() < 0.6;
    item.color = Math.floor(Math.random() * this.BIRD_COLORS.length);
    item.phase = Math.random() * TAU;
    return item;
  }

  pickGround(options, runTime) {
    let total = 0.0;
    for (const option of options) total += Balance.groundWeight(option.width, runTime);
    let pick = Math.random() * total;
    for (const option of options) {
      pick -= Balance.groundWeight(option.width, runTime);
      if (pick <= 0.0) return option;
    }
    return options[options.length - 1];
  }

  // The shortest fair time between two obstacles: finish one full jump, have
  // time to react, and have a bit more time when the next move is different.
  safeGap(first, second, speed, runTime) {
    let gap = this.JUMP_TIME + Balance.shrink(Balance.REACTION, runTime);
    gap += (first.width + second.width) / 2.0 / speed;
    const firstAction = first.action || 'jump';
    const secondAction = second.action || 'jump';
    if (firstAction !== secondAction) gap += Balance.CHANGE_TIME;
    return gap;
  }

  hurry(obstacle) {
    return obstacle.kind === 'bird' ? Balance.BIRD_HURRY : 1.0;
  }

  // New obstacles start just outside the screen, also the wide ones.
  startX(obstacle) {
    return this.viewWidth + 50.0 + obstacle.width / 2.0;
  }

  // How many seconds a new obstacle needs to reach the dinosaur.
  travelTime(obstacle, speed) {
    return (this.startX(obstacle) - this.dinoX) / (speed * this.hurry(obstacle));
  }

  birdPlace(bird, number) {
    return {
      x: bird.x + number * this.FRIEND_SHIFT,
      y: this.groundY - bird.levels[number],
    };
  }

  // The collision boxes of one obstacle. Two birds have two boxes.
  getBoxes(obstacle) {
    const boxes = [];
    if (obstacle.kind === 'bird') {
      for (let i = 0; i < obstacle.levels.length; i++) {
        const place = this.birdPlace(obstacle, i);
        boxes.push({
          x: place.x - this.BIRD_SIZE.x / 2.0 + this.FORGIVING,
          y: place.y - this.BIRD_SIZE.y / 2.0 + this.FORGIVING,
          w: this.BIRD_SIZE.x - this.FORGIVING * 2.0,
          h: this.BIRD_SIZE.y - this.FORGIVING * 2.0,
        });
      }
    } else {
      boxes.push({
        x: obstacle.x - obstacle.width / 2.0 + this.FORGIVING,
        y: this.groundY - obstacle.height + this.FORGIVING,
        w: obstacle.width - this.FORGIVING * 2.0,
        h: obstacle.height - this.FORGIVING * 2.0,
      });
    }
    return boxes;
  }

  hitsObstacle(dinoBox) {
    for (const obstacle of this.obstacles) {
      for (const box of this.getBoxes(obstacle)) {
        if (rectsIntersect(box, dinoBox)) return true;
      }
    }
    return false;
  }

  // Returns how many stars were picked up in this frame.
  collectStars(dinoBox) {
    let found = 0;
    const reach = growRect(dinoBox, 20.0);
    for (let i = this.stars.length - 1; i >= 0; i--) {
      const place = this.starPlace(this.stars[i]);
      if (rectHasPoint(reach, place)) {
        found += 1;
        const star = this.stars[i];
        this.stars.splice(i, 1);
        this.addSparkles(place);
        this.texts.push({ place: { x: place.x + 34, y: place.y - 38 }, life: 0.9 });
        void star;
      }
    }
    return found;
  }

  starPlace(star) {
    return {
      x: star.x,
      y: this.groundY - star.height + Math.sin(this.time * 3.0 + star.height) * 6.0,
    };
  }

  addSparkles(place) {
    const colors = [this.GOLD, this.PINK, C('#A9D39B'), WHITE];
    for (let i = 0; i < 8; i++) {
      const angle = TAU * i / 8.0;
      const speed = randRange(60.0, 130.0);
      this.particles.push({
        place: { x: place.x, y: place.y },
        speed: { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed },
        life: randRange(0.35, 0.6),
        size: randRange(3.0, 5.0),
        color: colors[i % 4],
      });
    }
  }

  addDust(place) {
    const colors = [C('#FFF3DC'), C('#F8D9C4'), C('#EBD9B4')];
    for (let i = 0; i < 7; i++) {
      this.particles.push({
        place: {
          x: place.x + randRange(-16.0, 16.0),
          y: place.y - 3.0,
        },
        speed: { x: randRange(-110.0, 30.0), y: randRange(-60.0, -20.0) },
        life: randRange(0.2, 0.4),
        size: randRange(3.0, 5.5),
        color: colors[i % 3],
      });
    }
  }

  /* ---------- drawing ---------- */

  draw(ctx) {
    for (const obstacle of this.obstacles) {
      if (obstacle.kind === 'bird') {
        for (let i = 0; i < obstacle.levels.length; i++) {
          this.drawBird(ctx, obstacle, i);
        }
        continue;
      }
      const base = { x: obstacle.x, y: this.groundY };
      const width = obstacle.width;
      const height = obstacle.height;
      Shapes.oval(ctx, { x: base.x, y: base.y + 1 },
        { x: width * 0.56, y: 6 }, this.STONE_SHADOW);
      switch (obstacle.kind) {
        case 'cactus':
          this.drawCactus(ctx, base, width, height, obstacle.flower);
          break;
        case 'round_cactus':
          this.drawRoundCactus(ctx, base, width, height);
          break;
        case 'group':
          this.drawCactus(ctx, { x: base.x - 28, y: base.y }, 46.0, 48.0, false);
          this.drawCactus(ctx, { x: base.x + 26, y: base.y }, 52.0, 62.0, obstacle.flower);
          break;
        case 'row': {
          // Small and bigger cacti in turns, with a flower in the middle.
          const count = Math.round(width / 50.0);
          for (let i = 0; i < count; i++) {
            const x = (i - (count - 1) / 2.0) * 50.0;
            this.drawCactus(
              ctx,
              { x: base.x + x, y: base.y },
              48.0,
              i % 2 === 1 ? 62.0 : 52.0,
              i === Math.floor(count / 2)
            );
          }
          break;
        }
        case 'stones':
          this.drawStone(ctx, { x: base.x + 21, y: base.y }, 30.0, 22.0);
          this.drawStone(ctx, { x: base.x - 9, y: base.y }, 54.0, height);
          break;
        case 'log':
          this.drawLog(ctx, base, width, height);
          break;
        case 'stump':
          this.drawStump(ctx, base, width, height);
          break;
        default:
          break;
      }
    }

    for (const star of this.stars) this.drawStar(ctx, star);

    for (const bit of this.particles) {
      const fade = clamp(bit.life / 0.3, 0.0, 1.0);
      Shapes.dot(ctx, bit.place, bit.size * fade, setAlpha(bit.color, fade));
    }
    for (const text of this.texts) {
      const fade = clamp(text.life / 0.4, 0.0, 1.0);
      ctx.save();
      ctx.font = '800 30px ui-rounded, "Nunito", "Segoe UI", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = tinted('#FFF9ED', fade);
      ctx.lineWidth = 14;
      ctx.strokeText('+50', text.place.x, text.place.y);
      ctx.strokeStyle = tinted('#3F5E42', fade);
      ctx.lineWidth = 3;
      ctx.strokeText('+50', text.place.x, text.place.y);
      ctx.fillStyle = tinted('#3F5E42', fade);
      ctx.fillText('+50', text.place.x, text.place.y);
      ctx.restore();
    }
  }

  // A round little bird that flies to the left.
  drawBird(ctx, bird, number) {
    const phase = bird.phase + number * 1.9;
    const flap = Math.sin(this.time * 15.0 + phase);
    const place = this.birdPlace(bird, number);
    // A small shadow on the path helps to see how high the bird is.
    const shadow = clamp(1.0 - bird.levels[number] / 260.0, 0.3, 1.0);
    Shapes.oval(ctx, { x: place.x, y: this.groundY + 1.0 },
      { x: 20 * shadow, y: 5 * shadow },
      { r: 0.36, g: 0.33, b: 0.2, a: 0.18 * shadow });

    // The body moves softly against the wings. The collision box does not move.
    place.y += -flap * 1.5 + Math.sin(this.time * 3.0 + phase) * 1.5;
    const color = this.BIRD_COLORS[(bird.color + number) % this.BIRD_COLORS.length];
    const light = lightenC(color, 0.45);
    const wing = darkenC(color, 0.12);
    const tilt = flap * 0.6;

    // Far wing and tail, then the body. Dark first: this makes the outline.
    this.drawWing(ctx, { x: place.x - 1, y: place.y - 8 }, tilt - 0.25,
      darkenC(wing, 0.08), 0.8);
    Shapes.pill(ctx, { x: place.x + 12, y: place.y }, { x: place.x + 21, y: place.y - 5 },
      6.5, this.BIRD_LINE);
    Shapes.pill(ctx, { x: place.x + 12, y: place.y }, { x: place.x + 21, y: place.y - 5 },
      4.0, wing);
    for (const grow of [2.5, 0.0]) {
      const paint = grow > 0.0 ? this.BIRD_LINE : C('#F5A55F');
      Shapes.pill(ctx, { x: place.x - 16, y: place.y + 1 }, { x: place.x - 21, y: place.y + 2 },
        1.8 + grow, paint);
      Shapes.pill(ctx, { x: place.x - 2, y: place.y - 14 }, { x: place.x + 1, y: place.y - 18 },
        1.6 + grow, grow > 0.0 ? this.BIRD_LINE : color);
    }
    Shapes.oval(ctx, place, { x: 18.5, y: 16 }, this.BIRD_LINE);
    Shapes.oval(ctx, place, { x: 16, y: 13.5 }, color);
    Shapes.oval(ctx, { x: place.x - 3, y: place.y + 6 }, { x: 10, y: 6.5 }, light);

    // Face: one big shiny eye, a pink cheek, and a tiny beak.
    Shapes.oval(ctx, { x: place.x - 8, y: place.y - 3 }, { x: 3.6, y: 4.4 }, this.BLACK);
    Shapes.dot(ctx, { x: place.x - 9, y: place.y - 5 }, 1.6, WHITE);
    Shapes.dot(ctx, { x: place.x - 7, y: place.y - 1 }, 0.8, WHITE);
    Shapes.oval(ctx, { x: place.x - 6, y: place.y + 4 }, { x: 3.2, y: 2.0 },
      lerpC(this.PINK, C('#EE8F8F'), 0.4));
    this.drawWing(ctx, { x: place.x + 4, y: place.y - 2 }, tilt, wing, 1.0);
  }

  // A wing goes up and back from the shoulder, and turns while flapping.
  drawWing(ctx, shoulder, tilt, color, size) {
    const baseX = 0.95, baseY = -0.22;
    const ct = Math.cos(-tilt), st = Math.sin(-tilt);
    const dirX = baseX * ct - baseY * st;
    const dirY = baseX * st + baseY * ct;
    const middle = {
      x: shoulder.x + dirX * 9.0 * size,
      y: shoulder.y + dirY * 9.0 * size,
    };
    const angle = Math.atan2(dirY, dirX);
    Shapes.tiltedOval(ctx, middle, { x: 12.5 * size, y: 8.5 * size }, angle, this.BIRD_LINE);
    Shapes.tiltedOval(ctx, middle, { x: 10 * size, y: 6 * size }, angle, color);
  }

  // The star sways, breathes, and has two little lights around it.
  drawStar(ctx, star) {
    const place = this.starPlace(star);
    const phase = this.time * 2.4 + star.height;
    Shapes.dot(ctx, place, 27.0 + Math.sin(phase) * 2.0, C('#FFEDB3', 0.28));
    Shapes.star(ctx, place, 16.0 + Math.sin(phase) * 1.0, this.GOLD, this.GOLD_DARK,
      Math.sin(phase * 0.8) * 0.2);
    Shapes.dot(ctx, { x: place.x - 5, y: place.y - 4 }, 2.2, C('#FFFFFF', 0.85));
    const glow = 0.5 + 0.5 * Math.sin(phase * 1.7);
    Shapes.dot(ctx, { x: place.x + 22, y: place.y - 17 }, 2.6 * glow, C('#FFFFFF'));
    Shapes.dot(ctx, { x: place.x - 22, y: place.y + 13 }, 2.2 * (1.0 - glow), C('#FFFFFF'));
  }

  drawCactus(ctx, base, width, height, flower) {
    // Dark and slightly bigger first, then light on top: this makes an outline.
    this.drawCactusShape(ctx, base, width, height, 3.0, this.DARK);
    this.drawCactusShape(ctx, base, width, height, 0.0, this.GREEN);
    // One soft light line and a few tiny marks.
    Shapes.pill(ctx, { x: base.x - 6, y: base.y - height + 20.0 },
      { x: base.x - 6, y: base.y - height * 0.5 }, 2.2, this.GREEN_LIGHT);
    for (let i = 0; i < 3; i++) {
      const mark = {
        x: base.x + 5.0 - (i % 2) * 5.0,
        y: base.y - height * (0.22 + i * 0.19),
      };
      ctx.strokeStyle = css(this.DARK);
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(mark.x, mark.y);
      ctx.lineTo(mark.x, mark.y - 4);
      ctx.stroke();
    }
    if (flower) this.drawFlower(ctx, { x: base.x + 3, y: base.y - height + 6.0 }, 4.2);
  }

  drawCactusShape(ctx, base, width, height, grow, color) {
    const arm = width / 2.0 - 10.0;
    const low = -height * 0.32;
    const high = -height * 0.44;
    Shapes.pill(ctx, { x: base.x, y: base.y - 10 },
      { x: base.x, y: base.y - height + 16.0 }, 13.0 + grow, color);
    Shapes.pill(ctx, { x: base.x, y: base.y + low },
      { x: base.x - arm, y: base.y + low }, 6.5 + grow, color);
    Shapes.pill(ctx, { x: base.x - arm, y: base.y + low },
      { x: base.x - arm, y: base.y + low - height * 0.2 }, 7.0 + grow, color);
    Shapes.pill(ctx, { x: base.x, y: base.y + high },
      { x: base.x + arm, y: base.y + high }, 6.5 + grow, color);
    Shapes.pill(ctx, { x: base.x + arm, y: base.y + high },
      { x: base.x + arm, y: base.y + high - height * 0.22 }, 7.0 + grow, color);
  }

  // A round, sleepy cactus that always wears a flower.
  drawRoundCactus(ctx, base, width, height) {
    const middle = { x: base.x, y: base.y - height / 2.0 + 2.0 };
    const size = { x: width / 2.0 - 3.0, y: height / 2.0 - 4.0 };
    Shapes.oval(ctx, middle, { x: size.x + 3, y: size.y + 3 }, this.DARK);
    Shapes.oval(ctx, middle, size, this.GREEN);
    Shapes.oval(ctx, { x: middle.x - 8, y: middle.y - 11 }, { x: 8, y: 4 }, this.GREEN_LIGHT);
    Shapes.sleepyFace(ctx, { x: middle.x, y: middle.y + 2 }, 0.95, this.BLACK, this.PINK);
    this.drawFlower(ctx, { x: base.x + 6, y: base.y - height + 3.0 }, 4.6);
  }

  drawFlower(ctx, center, size) {
    for (let i = 0; i < 5; i++) {
      const angle = TAU * i / 5.0 - Math.PI / 2.0;
      Shapes.dot(ctx, { x: center.x + Math.cos(angle) * size, y: center.y + Math.sin(angle) * size },
        size + 1.5, C('#B8686F'));
    }
    for (let i = 0; i < 5; i++) {
      const angle = TAU * i / 5.0 - Math.PI / 2.0;
      Shapes.dot(ctx, { x: center.x + Math.cos(angle) * size, y: center.y + Math.sin(angle) * size },
        size, this.PINK);
    }
    Shapes.dot(ctx, center, size * 0.75, this.GOLD);
  }

  drawStone(ctx, base, width, height) {
    const points = [];
    for (let i = 0; i < 41; i++) {
      // This curve is rounder than a half circle, like a smooth river stone.
      const angle = Math.PI + Math.PI * i / 40.0;
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const x = Math.sign(c) * Math.pow(Math.abs(c), 0.75);
      const y = -Math.pow(Math.abs(s), 0.75);
      points.push({
        x: base.x + x * (width / 2.0 - 1.5),
        y: base.y + y * (height - 1.5),
      });
    }
    Shapes.blob(ctx, points, this.STONE);
    ctx.strokeStyle = css(this.STONE_DARK);
    ctx.lineWidth = 3.0;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.closePath();
    ctx.stroke();
    Shapes.dot(ctx, points[0], 1.5, this.STONE_DARK);
    Shapes.dot(ctx, points[40], 1.5, this.STONE_DARK);
    Shapes.oval(ctx, { x: base.x - width * 0.16, y: base.y - height * 0.72 },
      { x: width * 0.17, y: height * 0.1 }, this.STONE_LIGHT);
    Shapes.dot(ctx, { x: base.x + width * 0.2, y: base.y - height * 0.35 }, 2.0,
      setAlpha(this.STONE_DARK, 0.5));
  }

  drawLog(ctx, base, width, height) {
    const radius = height / 2.0;
    const left = { x: base.x - width / 2.0 + radius, y: base.y - radius };
    const right = { x: base.x + width / 2.0 - radius, y: base.y - radius };
    Shapes.pill(ctx, left, right, radius, this.WOOD_DARK);
    Shapes.pill(ctx, left, right, radius - 3.0, this.WOOD);
    // Lines in the wood. A long log gets more of them.
    const marks = Math.ceil((width - 70.0) / 62.0);
    for (let i = 0; i < marks; i++) {
      const spot = { x: left.x + 24.0 + i * 62.0, y: left.y };
      Shapes.pill(ctx, { x: spot.x, y: spot.y - 7 }, { x: spot.x + 14, y: spot.y - 7 },
        1.8, this.WOOD_LIGHT);
      Shapes.pill(ctx, { x: spot.x + 2, y: spot.y + 6 }, { x: spot.x + 18, y: spot.y + 6 },
        1.2, this.WOOD_DARK);
    }
    Shapes.dot(ctx, left, radius, this.WOOD_DARK);
    Shapes.dot(ctx, left, radius - 3.0, this.WOOD_LIGHT);
    ctx.strokeStyle = css(this.WOOD);
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(left.x, left.y, 7.5, 0.4, TAU - 0.5);
    ctx.stroke();
    Shapes.dot(ctx, left, 2.4, this.WOOD);
  }

  drawStump(ctx, base, width, height) {
    const top = { x: base.x, y: base.y - height + 9.0 };
    const half = width / 2.0 - 7.0;
    for (let pass = 0; pass < 2; pass++) {
      const grow = pass === 0 ? 3.0 : 0.0;
      const color = pass === 0 ? this.WOOD_DARK : this.WOOD;
      const trunk = [
        { x: top.x - half - grow, y: top.y },
        { x: top.x + half + grow, y: top.y },
        { x: base.x + half + grow, y: base.y - 6 },
        { x: base.x - half - grow, y: base.y - 6 },
      ];
      Shapes.blob(ctx, trunk, color);
      Shapes.pill(ctx, { x: base.x - half + 1.0, y: base.y - 6 },
        { x: base.x + half - 1.0, y: base.y - 6 }, 5.0 + grow, color);
    }
    Shapes.oval(ctx, top, { x: half + 3.0, y: 9 }, this.WOOD_DARK);
    Shapes.oval(ctx, top, { x: half, y: 6 }, this.WOOD_LIGHT);
    Shapes.oval(ctx, top, { x: half * 0.5, y: 3 }, this.WOOD);
    Shapes.sleepyFace(ctx, { x: base.x, y: base.y - 15 }, 0.8, this.BLACK, this.PINK);
  }
}

/* ---------- small rectangle helpers (Godot Rect2 behaviour) ---------- */

function growRect(r, amount) {
  return { x: r.x - amount, y: r.y - amount, w: r.w + amount * 2, h: r.h + amount * 2 };
}

function rectsIntersect(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function rectHasPoint(r, p) {
  return p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h;
}

// Colors of drawn text follow the same day/night tint as the rest of the course.
function tinted(hexColor, alpha) {
  const c = hex(hexColor);
  const r = Math.round(clamp(c.r * activeTint.r, 0, 1) * 255);
  const g = Math.round(clamp(c.g * activeTint.g, 0, 1) * 255);
  const b = Math.round(clamp(c.b * activeTint.b, 0, 1) * 255);
  return 'rgba(' + r + ',' + g + ',' + b + ',' + alpha + ')';
}
'use strict';

/* ==========================================================================
   main.js — game loop, screens, input, saving and screen fitting.
   A direct port of main.gd + ui.gd for the lightweight browser edition.
   ========================================================================== */

(function () {
  const State = { MENU: 'menu', RUNNING: 'running', PAUSED: 'paused', GAME_OVER: 'over' };

  const SAVE_KEY = 'mini-dino-runner.save.v1';
  const LONGEST_STEP = 1.0 / 60.0;
  const MENU_SPEED = 110.0;
  const STAR_POINTS = 50;
  const PIXELS_PER_POINT = 40.0;
  const NIGHT_EVERY = 350;

  const START_HINT = 'Space to jump.  Hold Down to duck.';
  const START_HINT_TOUCH = 'Tap to jump.  Hold Duck to duck.';
  const DUCK_HINT = 'Birds! Hold Down or S to duck.';
  const DUCK_HINT_TOUCH = 'Birds! Hold the Duck button.';

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });

  const tips = (navigator.maxTouchPoints || 0) > 0 ||
    'ontouchstart' in window ||
    (window.matchMedia && window.matchMedia('(pointer: coarse)').matches);

  const world = new World();
  const course = new Course();
  const dino = new Dino();
  const audio = new AudioEngine();

  let state = State.MENU;
  let speed = 0.0;
  let runTime = 0.0;
  let distance = 0.0;
  let score = 0;
  let stars = 0;
  let bestScore = 0;
  let isRecord = false;
  let overTime = 0.0;
  let overShown = false;

  let viewW = 1152;
  let viewH = 648;
  let scaleX = 1;
  let scaleY = 1;
  let groundY = 520;
  let dinoX = 190;
  let tall = false;

  let duckKey = false;
  let duckPointerId = null;
  let duckHintShown = false;
  let startHintShown = false;

  // Day/night tint applied to the dino and the course (not the world).
  let courseTint = { r: 1, g: 1, b: 1 };
  const NIGHT_TINT = hex('#CBD5EA');

  let resizeQueued = false;

  /* ---------- tiny DOM helpers ---------- */

  const el = (id) => document.getElementById(id);

  const hud = el('hud');
  const menu = el('menu');
  const hint = el('hint');
  const veil = el('veil');
  const pausePanel = el('pause-panel');
  const overPanel = el('over-panel');
  const soundBtn = el('sound-btn');
  const pauseBtn = el('pause-btn');
  const duckBtn = el('duck-btn');
  const hintTimers = [];

  function show(node) { node.classList.remove('hidden'); }
  function hide(node) { node.classList.add('hidden'); }

  function fadeIn(node) {
    node.classList.remove('fade-in');
    void node.offsetWidth;
    node.classList.add('fade-in');
  }

  function popIn(panel) {
    panel.classList.remove('hidden');
    panel.classList.remove('pop');
    void panel.offsetWidth;
    panel.classList.add('pop');
  }

  function clearHints() {
    for (const timer of hintTimers) clearTimeout(timer);
    hintTimers.length = 0;
    hint.classList.remove('show');
    hint.classList.add('hidden');
  }

  function hideAll() {
    for (const node of [hud, menu, veil, pausePanel, overPanel, soundBtn]) hide(node);
    clearHints();
  }

  /* ---------- UI (ui.gd) ---------- */

  const ui = {
    showMenu(best) {
      hideAll();
      el('menu-best').textContent = 'Best score: ' + best;
      show(menu);
      show(soundBtn);
      if (tips) show(duckBtn);
      fadeIn(menu);
    },

    showHud() {
      hideAll();
      show(hud);
      show(pauseBtn);
      if (tips) show(duckBtn);
      ui.setDuckPressed(false);
      hudScoreCache = null;
      fadeIn(hud);
    },

    showPause() {
      show(veil);
      hide(pauseBtn);
      show(soundBtn);
      popIn(pausePanel);
    },

    hidePause() {
      hide(veil);
      hide(pausePanel);
      hide(soundBtn);
      show(pauseBtn);
    },

    showGameOver(finalScore, best, starCount, record) {
      hideAll();
      if (record) show(el('record-label')); else hide(el('record-label'));
      el('final-score').textContent = 'Score: ' + finalScore;
      el('final-best').textContent = 'Best: ' + best;
      el('final-stars').textContent = 'Stars: ' + starCount;
      show(veil);
      show(soundBtn);
      popIn(overPanel);
    },

    showHint(text) {
      hint.textContent = text;
      hint.classList.remove('hidden');
      hint.classList.remove('show');
      void hint.offsetWidth;
      hint.classList.add('show');
      for (const timer of hintTimers) clearTimeout(timer);
      hintTimers.length = 0;
      hintTimers.push(setTimeout(() => hint.classList.remove('show'), 3250));
      hintTimers.push(setTimeout(() => hint.classList.add('hidden'), 3780));
    },

    setDuckPressed(pressed) {
      duckBtn.classList.toggle('pressed', pressed);
    },

    setSound(on) {
      soundBtn.textContent = on ? 'Sound: On' : 'Sound: Off';
    },
  };

  let hudScoreCache = null;
  function updateHud() {
    if (hudScoreCache === score + '|' + bestScore + '|' + stars) return;
    hudScoreCache = score + '|' + bestScore + '|' + stars;
    el('hud-score').textContent = String(score);
    el('hud-best').textContent = String(bestScore);
    el('hud-stars').textContent = String(stars);
  }

  /* ---------- saving ---------- */

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      bestScore = Math.max(0, Number(data.best) || 0);
      audio.enabled = data.sound !== false;
    } catch (e) { /* storage can be unavailable in private modes */ }
  }

  function writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ best: bestScore, sound: audio.enabled }));
    } catch (e) { /* saving is optional */ }
  }

  /* ---------- screen fitting ---------- */

  function fitScreen() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    tall = w < h;

    if (tall) {
      viewW = 640;
      viewH = 640 / aspect;
    } else {
      const scale = Math.min(w / 1152, h / 648);
      viewW = w / scale;
      viewH = h / scale;
    }
    groundY = tall ? viewH * 0.66 : viewH - 128;
    dinoX = tall ? 110 : 190;

    // Keep obstacles the same distance from the dinosaur after a resize.
    if (state !== State.MENU) {
      const shift = dinoX - dino.x;
      for (const item of course.obstacles) item.x += shift;
      for (const item of course.stars) item.x += shift;
      dino.x = dinoX;
    } else {
      dino.x = viewW / 2;
    }

    // Render at device resolution (within a sane pixel budget) so the vector
    // art stays crisp on high-density and 4K screens. The background tiles are
    // painted at this same density so they can be blitted without resampling.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let pixelW = Math.max(1, Math.round(w * dpr));
    let pixelH = Math.max(1, Math.round(h * dpr));
    const budget = 5000000;
    if (pixelW * pixelH > budget) {
      const f = Math.sqrt(budget / (pixelW * pixelH));
      pixelW = Math.round(pixelW * f);
      pixelH = Math.round(pixelH * f);
    }
    // Never render the play field denser than the background tiles can be
    // painted, so tiles are blitted 1:1 on every screen size and DPR.
    const maxScale = world.tileScaleLimit(viewW, viewH, groundY);
    const scaleNow = pixelW / viewW;
    if (scaleNow > maxScale) {
      const f = maxScale / scaleNow;
      pixelW = Math.max(1, Math.floor(pixelW * f));
      pixelH = Math.max(1, Math.floor(pixelH * f));
    }
    if (canvas.width !== pixelW || canvas.height !== pixelH) {
      canvas.width = pixelW;
      canvas.height = pixelH;
    }
    scaleX = pixelW / viewW;
    scaleY = pixelH / viewH;

    world.setView(viewW, viewH, groundY, pixelW, pixelH);
    course.viewWidth = viewW;
    course.dinoX = dinoX;
    course.groundY = groundY;
    dino.setGround(groundY);

    // The duck button is placed by CSS in the bottom-right corner (safe-area
    // aware). Only the hint needs a JS position: these floors keep it clear of
    // the compact CSS HUD card in portrait and in touch landscape.
    const uiScale = w / viewW;
    hint.style.top = Math.max(150 * uiScale, tall ? 112 : 132) + 'px';
  }

  function queueResize() {
    if (resizeQueued) return;
    resizeQueued = true;
  }

  /* ---------- changing between screens ---------- */

  function showMenu() {
    state = State.MENU;
    course.reset();
    dino.reset();
    dino.x = viewW / 2;
    dino.scale = 1.3;
    ui.showMenu(bestScore);
  }

  function goToMenu() {
    audio.play('click');
    showMenu();
  }

  function startGame() {
    audio.play('click');
    state = State.RUNNING;
    runTime = 0.0;
    distance = 0.0;
    score = 0;
    stars = 0;
    isRecord = false;
    overTime = 0.0;
    overShown = false;
    course.reset();
    dino.reset();
    dino.scale = 1.0;
    ui.showHud();
    updateHud();
    if (!startHintShown) {
      startHintShown = true;
      ui.showHint(tips ? START_HINT_TOUCH : START_HINT);
    }
  }

  function showDuckHint() {
    if (!duckHintShown) {
      duckHintShown = true;
      ui.showHint(tips ? DUCK_HINT_TOUCH : DUCK_HINT);
    }
  }

  function pauseGame() {
    if (state === State.RUNNING) {
      audio.play('click');
      state = State.PAUSED;
      ui.showPause();
    }
  }

  function resumeGame() {
    if (state === State.PAUSED) {
      audio.play('click');
      state = State.RUNNING;
      ui.hidePause();
    }
  }

  function endGame() {
    state = State.GAME_OVER;
    audio.play('over');
    dino.beHurt();
    isRecord = score > bestScore;
    if (isRecord) {
      bestScore = score;
      writeSave();
    }
  }

  /* ---------- input ---------- */

  function pressJump() {
    if (state === State.RUNNING) {
      dino.pressJump();
    } else if (state === State.MENU) {
      startGame();
    } else if (state === State.PAUSED) {
      resumeGame();
    } else if (state === State.GAME_OVER) {
      // This short wait stops a late jump from restarting by accident.
      if (overTime > 0.35) startGame();
    }
  }

  function onPauseKey() {
    if (state === State.RUNNING) {
      pauseGame();
    } else if (state === State.PAUSED) {
      resumeGame();
    } else if (state === State.GAME_OVER) {
      if (overShown) goToMenu();
    }
  }

  function toggleSound() {
    audio.enabled = !audio.enabled;
    audio.play('click');
    ui.setSound(audio.enabled);
    writeSave();
  }

  function clearHeldInputs() {
    duckKey = false;
    duckPointerId = null;
    ui.setDuckPressed(false);
  }

  window.addEventListener('keydown', (e) => {
    switch (e.code) {
      case 'Space':
      case 'ArrowUp':
        e.preventDefault();
        if (!e.repeat) pressJump();
        break;
      case 'ArrowDown':
      case 'KeyS':
        e.preventDefault();
        duckKey = true;
        break;
      case 'KeyR':
        if (!e.repeat && state !== State.MENU) startGame();
        break;
      case 'Escape':
      case 'KeyP':
        if (!e.repeat) onPauseKey();
        break;
      case 'KeyM':
        if (!e.repeat) toggleSound();
        break;
      default:
        break;
    }
  });

  window.addEventListener('keyup', (e) => {
    switch (e.code) {
      case 'Space':
      case 'ArrowUp':
        dino.releaseJump();
        break;
      case 'ArrowDown':
      case 'KeyS':
        duckKey = false;
        break;
      default:
        break;
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (state !== State.RUNNING) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    // Any tap on the open canvas jumps; ducking is only on the Duck button
    // itself, so a slightly-off tap near the button can never turn into a duck.
    dino.pressJump();
  });

  duckBtn.addEventListener('pointerdown', (e) => {
    if (state !== State.RUNNING) return;
    e.preventDefault();
    e.stopPropagation();
    duckPointerId = e.pointerId;
    ui.setDuckPressed(true);
    try { duckBtn.setPointerCapture(e.pointerId); } catch (err) { /* optional */ }
  });

  function releasePointer(e) {
    if (e.pointerId === duckPointerId) {
      duckPointerId = null;
      ui.setDuckPressed(false);
    } else {
      dino.releaseJump();
    }
  }
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);
  window.addEventListener('contextmenu', (e) => {
    if (e.target === canvas || e.target === duckBtn) e.preventDefault();
  });

  window.addEventListener('blur', () => {
    clearHeldInputs();
    if (state === State.RUNNING) pauseGame();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      clearHeldInputs();
      if (state === State.RUNNING) pauseGame();
    }
  });

  // Buttons must not keep focus, so Space always means "jump".
  document.addEventListener('click', (e) => {
    const button = e.target.closest && e.target.closest('button');
    if (button) button.blur();
  });

  el('play-btn').addEventListener('click', startGame);
  el('again-btn').addEventListener('click', startGame);
  el('restart-btn').addEventListener('click', startGame);
  el('pause-btn').addEventListener('click', pauseGame);
  el('resume-btn').addEventListener('click', resumeGame);
  el('pause-menu-btn').addEventListener('click', goToMenu);
  el('over-menu-btn').addEventListener('click', goToMenu);
  soundBtn.addEventListener('click', toggleSound);

  /* ---------- every frame ---------- */

  function changeLight(delta, target) {
    if (world.night === target) return;
    world.night = moveToward(world.night, target, delta / 6.0);
    const k = world.night;
    courseTint = {
      r: lerp(1, NIGHT_TINT.r, k),
      g: lerp(1, NIGHT_TINT.g, k),
      b: lerp(1, NIGHT_TINT.b, k),
    };
  }

  function run(delta) {
    // Use the speed in the middle of this step. Then every frame rate gives
    // the same distance.
    speed = Balance.speedAt(runTime + delta / 2.0, viewW - dinoX);
    runTime += delta;
    distance += speed * delta;
    // After pressing Play, the dinosaur runs from the middle to its place.
    dino.x = moveToward(dino.x, dinoX, 520.0 * delta);

    world.move(delta, speed);
    course.move(delta, speed, runTime);
    course.moveEffects(delta);
    dino.holdDuck(duckKey || duckPointerId !== null);
    dino.move(delta);

    const found = course.collectStars(dino.getHitBox());
    if (found > 0) {
      stars += found;
      dino.beHappy();
      audio.play('star');
    }
    score = Math.floor(distance / PIXELS_PER_POINT) + stars * STAR_POINTS;
    updateHud();
    changeLight(delta, (Math.floor(score / NIGHT_EVERY) % 2) === 0 ? 0 : 1);

    if (course.hitsObstacle(dino.getHitBox())) endGame();
  }

  function update(delta) {
    if (resizeQueued) {
      resizeQueued = false;
      fitScreen();
    }
    if (state === State.MENU) {
      world.move(delta, MENU_SPEED);
      dino.move(delta);
      changeLight(delta, 0.0);
    } else if (state === State.RUNNING) {
      // Long frames are cut into smaller steps, so nothing can jump over a
      // collision box, even at a very high speed.
      const steps = Math.max(0, Math.ceil(delta / LONGEST_STEP - 0.01));
      for (let i = 0; i < steps; i++) {
        if (state === State.RUNNING) run(delta / steps);
      }
    } else if (state === State.GAME_OVER) {
      overTime += delta;
      course.moveEffects(delta);
      if (overTime > 0.6 && !overShown) {
        overShown = true;
        ui.showGameOver(score, bestScore, stars, isRecord);
      }
    }
  }

  function draw() {
    ctx.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    activeTint = WHITE;
    ctx.fillStyle = '#FFEBD2';
    ctx.fillRect(0, 0, viewW, viewH);
    world.draw(ctx);

    activeTint = courseTint;
    course.draw(ctx);
    dino.draw(ctx);
    activeTint = WHITE;
  }

  let lastTime = 0;
  let running = false;
  function frame(now) {
    if (!running) return;
    requestAnimationFrame(frame);
    let delta = (now - lastTime) / 1000;
    lastTime = now;
    if (!(delta > 0)) delta = 1 / 60;
    // After a freeze, never move too far in one step.
    if (delta > 0.1) delta = 0.1;
    update(delta);
    draw();
  }

  /* ---------- start-up ---------- */

  function boot() {
    if (tips) document.body.classList.add('touch');
    course.onDuckBirdAdded = showDuckHint;
    dino.onJumped = () => audio.play('jump');
    dino.onLanded = () => course.addDust({ x: dino.x, y: dino.y });

    loadSave();
    audio.enabled = audio.enabled !== false;
    ui.setSound(audio.enabled);
    fitScreen();
    showMenu();

    window.addEventListener('resize', queueResize);
    window.addEventListener('orientationchange', queueResize);
    if (window.visualViewport) window.visualViewport.addEventListener('resize', queueResize);

    // Draw the menu once immediately, then start the regular frame loop.
    draw();
    running = true;
    requestAnimationFrame((now) => {
      lastTime = now;
      frame(now);
    });

    // Drop the splash as soon as the first real frame is on screen.
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const loading = el('loading');
        if (!loading) return;
        loading.classList.add('done');
        setTimeout(() => loading.remove(), 260);
      });
    });
  }

  boot();
})();
