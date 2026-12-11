// Small scripts for the menu, the moving backgrounds, the drawings, the call player
// and the gentle motion as you scroll.
// Visitors who ask for less motion get still pictures.
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Starts one part of the page. If that part fails, for example in an older browser that
// lacks a newer feature, the error goes to the console and the other parts still start.
function safely(part) {
  try {
    part();
  } catch (error) {
    console.error(error);
  }
}

// 1. Phone menu: the button opens and closes the links.
function phoneMenu() {
  const menuBtn = document.querySelector(".menu-btn");
  const nav = document.getElementById("site-nav");
  menuBtn.addEventListener("click", () => {
    const open = menuBtn.getAttribute("aria-expanded") === "true";
    menuBtn.setAttribute("aria-expanded", String(!open));
    nav.classList.toggle("open", !open);
  });
  nav.addEventListener("click", (e) => {
    if (e.target.closest("a")) {
      menuBtn.setAttribute("aria-expanded", "false");
      nav.classList.remove("open");
    }
  });
}
safely(phoneMenu);

// 2. Moving backgrounds, each drawn on a canvas behind the words. Sound ripples fill the
// top of the page. Faint signal routes sit behind the "With customers" section and faint
// light lines behind "About", in the top-right part only. Each moves only while it's on
// screen, and visitors who ask for less motion see one still picture.

// The colors from the name in the header: green, teal, blue, violet, plus a soft white.
const LIGHT = { green: [69, 212, 131], teal: [45, 212, 191], blue: [96, 165, 250], violet: [167, 139, 250], white: [226, 250, 236] };
const rgba = ([r, g, b], a) => `rgba(${r},${g},${b},${a})`;
const rand = (min, max) => min + Math.random() * (max - min);
const pick = (list) => list[Math.floor(Math.random() * list.length)];
// Replaces what's inside an element. (Like replaceChildren, which very old browsers lack.)
function setContent(el, ...parts) {
  el.textContent = "";
  el.append(...parts);
}
// A box with rounded corners. Browsers too old for roundRect get square corners instead.
const roundedBox = (ctx, x, y, w, h, r) => (ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h));

// A soft round glow, drawn once and reused, so each frame stays cheap.
function glowDot(color, size = 64) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d"), r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, rgba(color, 1));
  grad.addColorStop(0.2, rgba(color, 0.5));
  grad.addColorStop(1, rgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

// Light lines (behind "About"): panels of thin vertical lines that glow, brighten and
// fade out, some sharp and close, some soft and far away, like light through blinds.
function lightLines() {
  const FAR = 0.35; // the far panels are drawn at a third of the size, then stretched, which blurs them
  const far = document.createElement("canvas"), farCtx = far.getContext("2d");
  let w = 0, h = 0, time = 0, panels = [];

  // One line, bright in the middle and fading at both ends, made once per color.
  const sprites = {};
  for (const name in LIGHT) {
    const c = document.createElement("canvas");
    c.width = 1; c.height = 128;
    const g = c.getContext("2d"), grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, rgba(LIGHT[name], 0));
    grad.addColorStop(0.35, rgba(LIGHT[name], 0.75));
    grad.addColorStop(0.5, rgba(LIGHT[name], 1));
    grad.addColorStop(0.65, rgba(LIGHT[name], 0.75));
    grad.addColorStop(1, rgba(LIGHT[name], 0));
    g.fillStyle = grad;
    g.fillRect(0, 0, 1, 128);
    sprites[name] = c;
  }

  function newPanel() {
    const near = Math.random() < 0.62;
    const ph = rand(0.3, 0.9) * h;
    return {
      near, x: rand(-60, w), y: rand(-0.25 * h, 0.55 * h - ph / 2), w: rand(36, 150) * (near ? 1 : 1.6), h: ph,
      pitch: near ? pick([3, 4, 4, 5, 6]) : pick([6, 8, 10]),
      color: pick(["green", "green", "green", "teal", "teal", "blue", "white", "violet"]),
      born: time, life: rand(6, 12), peak: rand(0.45, 1), drift: rand(-5, 5),
      band: Math.random(), bandSpeed: rand(0.05, 0.14) * pick([1, -1]), seed: rand(0, 100),
    };
  }

  return {
    setup(width, height) {
      w = width; h = height;
      far.width = Math.ceil(w * FAR); far.height = Math.ceil(h * FAR);
      panels = Array.from({ length: Math.round(10 + w / 60) }, () => {
        const p = newPanel();
        p.born = time - rand(0, p.life); // start at different ages, so they don't all fade in together
        return p;
      });
    },
    step(dt) {
      time += dt;
      panels.forEach((p, i) => { if (time - p.born > p.life) panels[i] = newPanel(); });
    },
    draw(ctx, pointer) {
      farCtx.clearRect(0, 0, far.width, far.height);
      ctx.globalCompositeOperation = "lighter"; // overlapping light adds up, like real light
      farCtx.globalCompositeOperation = "lighter";
      for (const p of panels) {
        const age = (time - p.born) / p.life; // 0 when it appears, 1 when it's gone
        const alpha = p.peak * Math.sin(Math.PI * age) * (0.75 + 0.25 * Math.sin(time * 0.8 + p.seed));
        if (alpha < 0.01) continue;
        const target = p.near ? ctx : farCtx, s = p.near ? 1 : FAR;
        const nudge = pointer.on ? (0.5 - pointer.x / w) * (p.near ? 24 : 8) : 0; // near panels move more: depth
        const left = p.x + p.drift * (time - p.born) + nudge;
        const lineW = p.near ? 1.5 : 2.5;
        // The brighter band that drifts up or down through the panel
        const bandY = p.y + p.h * (((p.band + time * p.bandSpeed) % 1 + 1) % 1);
        for (let x = left, i = 0; x < left + p.w; x += p.pitch, i++) {
          const across = Math.sin(Math.PI * (x - left) / p.w); // middle lines brighter than the edges
          const flicker = 0.55 + 0.45 * Math.sin(p.seed + i * 1.7 + time * 0.6);
          let a = alpha * across * flicker;
          if (pointer.on) a *= 1 + 1.4 * Math.max(0, 1 - Math.abs(x - pointer.x) / 140);
          target.globalAlpha = Math.min(a, 1);
          target.drawImage(sprites[p.color], x * s, p.y * s, lineW * s, p.h * s);
          if (p.near) {
            target.globalAlpha = Math.min(a * 0.9, 1);
            target.drawImage(sprites.white, x * s, (bandY - p.h * 0.15) * s, lineW * s, p.h * 0.3 * s);
          }
        }
      }
      farCtx.globalAlpha = 1;
      ctx.globalAlpha = 1;
      ctx.drawImage(far, 0, 0, w, h);
      ctx.globalCompositeOperation = "source-over";
    },
  };
}

// Signal routes (behind "With customers"): a dim grid of dots with routes on it. Blue
// pulses (calls coming in) run along the routes into one hub (the app), and green pulses
// (the work it sends out) leave it on the other side. Like a call going through one of
// Bruno's systems.
function signalRoutes() {
  const glow = { blue: glowDot(LIGHT.blue), teal: glowDot(LIGHT.teal), green: glowDot(LIGHT.green) };
  const layer = document.createElement("canvas"), layerCtx = layer.getContext("2d");
  let w = 0, h = 0, G = 28, time = 0, wait = 0, hub = null;
  let inbound = [], outbound = [], pulses = [], nodes = [], later = [];

  // A route is a list of corner points. Measuring it lets a pulse know where it is.
  function route(points) {
    const at = [0];
    for (let i = 1; i < points.length; i++) {
      at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    return { points, at, length: at[at.length - 1] };
  }
  // The spot that is "s" pixels along a route.
  function spot(r, s) {
    s = Math.min(Math.max(s, 0), r.length);
    let i = 1;
    while (i < r.at.length - 1 && r.at[i] < s) i++;
    const [x1, y1] = r.points[i - 1], [x2, y2] = r.points[i];
    const k = (s - r.at[i - 1]) / (r.at[i] - r.at[i - 1] || 1);
    return [x1 + (x2 - x1) * k, y1 + (y2 - y1) * k];
  }
  const snap = (v) => Math.round(v / G) * G;

  function build() {
    const small = w < 640;
    G = small ? 22 : 28;
    hub = { x: snap(w * (small ? 0.74 : 0.7)), y: snap(h * (small ? 0.24 : 0.34)), r: G * 1.2 };
    // Rows for the routes to start and end on, shuffled so they don't bunch up
    const rows = [];
    for (let y = snap(h * 0.06); y < h * 0.62; y += G) rows.push(y);
    rows.sort(() => Math.random() - 0.5);
    const ports = [hub.y - G, hub.y, hub.y + G];

    inbound = []; outbound = []; nodes = [];
    const ins = small ? 4 : 7, outs = small ? 3 : 5;
    for (let i = 0; i < ins; i++) {
      // Left edge, straight, a 45° turn toward the hub, straight into the hub
      const y0 = rows[i % rows.length], port = ports[i % 3], dy = Math.abs(port - y0);
      const turn = Math.min(snap(rand(0.1, 0.45) * hub.x), hub.x - hub.r - dy - G);
      const r = route([[Math.min(-G, turn), y0], [turn, y0], [turn + dy, port], [hub.x - hub.r, port]]);
      inbound.push(r);
      if (turn > G && Math.random() < 0.6) nodes.push({ route: r, s: r.at[1], flash: 0 });
    }
    for (let i = 0; i < outs; i++) {
      // Out of the hub, straight, a 45° turn, then off the right edge
      const y1 = rows[(i + ins) % rows.length], port = ports[i % 3], dy = Math.abs(y1 - port);
      const turn = hub.x + hub.r + snap(rand(1, 3) * G);
      const r = route([[hub.x + hub.r, port], [turn, port], [turn + dy, y1], [w + G * 2, y1]]);
      outbound.push(r);
      if (turn + dy < w - G && Math.random() < 0.7) nodes.push({ route: r, s: r.at[2], flash: 0 });
    }

    // Everything that never moves is drawn once, here, onto its own layer.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    layer.width = Math.round(w * dpr); layer.height = Math.round(h * dpr);
    layerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    layerCtx.clearRect(0, 0, w, h);
    layerCtx.fillStyle = "rgba(139,145,154,.16)";
    for (let x = G / 2; x < w; x += G) for (let y = G / 2; y < h; y += G) layerCtx.fillRect(x - 0.6, y - 0.6, 1.2, 1.2);
    layerCtx.lineWidth = 1;
    layerCtx.strokeStyle = "rgba(139,145,154,.13)";
    for (const r of [...inbound, ...outbound]) {
      layerCtx.beginPath();
      r.points.forEach(([x, y], i) => (i ? layerCtx.lineTo(x, y) : layerCtx.moveTo(x, y)));
      layerCtx.stroke();
    }
  }

  function send(r, color, speed) { pulses.push({ route: r, s: 0, speed, color }); }

  function box(ctx, x, y, size, stroke, fill) {
    ctx.beginPath();
    roundedBox(ctx, x - size / 2, y - size / 2, size, size, size * 0.28);
    ctx.fillStyle = fill; ctx.fill();
    ctx.strokeStyle = stroke; ctx.stroke();
  }

  return {
    setup(width, height) {
      w = width; h = height;
      pulses = []; later = [];
      build();
    },
    step(dt) {
      time += dt;
      wait -= dt;
      if (wait <= 0) { // a new call comes in every half second or so
        send(pick(inbound), Math.random() < 0.7 ? "blue" : "teal", rand(150, 240));
        wait = rand(0.45, 1.1);
      }
      for (const p of pulses) {
        const before = p.s;
        p.s += p.speed * dt;
        for (const n of nodes) if (n.route === p.route && before < n.s && p.s >= n.s) n.flash = 1;
        if (!p.arrived && p.s >= p.route.length && inbound.includes(p.route)) {
          p.arrived = true;
          hub.flash = 1; // the app got the call: a moment later it sends work out
          const count = Math.random() < 0.65 ? 1 : 2;
          for (let i = 0; i < count; i++) later.push({ at: time + 0.25 + i * 0.18 });
        }
      }
      pulses = pulses.filter((p) => p.s < p.route.length + 90);
      for (const l of later) if (l.at <= time) send(pick(outbound), "green", rand(170, 260));
      later = later.filter((l) => l.at > time);
      for (const n of nodes) n.flash *= Math.exp(-dt * 2.5);
      hub.flash = (hub.flash || 0) * Math.exp(-dt * 2);
    },
    draw(ctx, pointer) {
      ctx.drawImage(layer, 0, 0, w, h);
      // Dots near the mouse light up a little
      if (pointer.on) {
        for (let x = G / 2; x < w; x += G) for (let y = G / 2; y < h; y += G) {
          const d = Math.hypot(x - pointer.x, y - pointer.y);
          if (d > 150) continue;
          ctx.fillStyle = rgba(LIGHT.green, 0.55 * (1 - d / 150));
          ctx.fillRect(x - 0.9, y - 0.9, 1.8, 1.8);
        }
      }
      // Each pulse: a fading tail along the route, then a glowing head
      ctx.lineWidth = 1.5;
      ctx.lineCap = "round";
      for (const p of pulses) {
        const tail = 110, parts = 14;
        let [px, py] = spot(p.route, p.s - tail);
        for (let k = 1; k <= parts; k++) {
          const [x, y] = spot(p.route, p.s - tail + (tail * k) / parts);
          ctx.strokeStyle = rgba(LIGHT[p.color], 0.85 * (k / parts) ** 2);
          ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
          px = x; py = y;
        }
        if (p.s <= p.route.length) {
          const [x, y] = spot(p.route, p.s);
          ctx.globalCompositeOperation = "lighter";
          ctx.drawImage(glow[p.color], x - 15, y - 15, 30, 30);
          ctx.globalCompositeOperation = "source-over";
          ctx.fillStyle = rgba(LIGHT.white, 0.95);
          ctx.fillRect(x - 1.25, y - 1.25, 2.5, 2.5);
        }
      }
      // Small stops along the routes, which flash when a pulse goes through
      ctx.lineWidth = 1;
      for (const n of nodes) {
        const [x, y] = spot(n.route, n.s);
        if (n.flash > 0.05) {
          ctx.globalAlpha = n.flash * 0.7;
          ctx.globalCompositeOperation = "lighter";
          ctx.drawImage(glow.green, x - 18, y - 18, 36, 36);
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1;
        }
        box(ctx, x, y, 9, rgba(LIGHT.green, 0.3 + n.flash * 0.6), "#0c0e10");
      }
      // The hub: a rounded square that breathes, and flashes when a call arrives
      const breathe = 0.5 + 0.5 * Math.sin(time * 1.6);
      ctx.globalAlpha = 0.25 + 0.15 * breathe + hub.flash * 0.6;
      ctx.globalCompositeOperation = "lighter";
      ctx.drawImage(glow.green, hub.x - hub.r * 2.4, hub.y - hub.r * 2.4, hub.r * 4.8, hub.r * 4.8);
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      box(ctx, hub.x, hub.y, hub.r * 2, rgba(LIGHT.green, 0.55 + hub.flash * 0.45), "#0c0e10");
      ctx.fillStyle = rgba(LIGHT.green, 0.6 + hub.flash * 0.4);
      for (let i = -1; i <= 1; i++) ctx.fillRect(hub.x - hub.r * 0.45, hub.y + i * hub.r * 0.36 - 0.75, hub.r * 0.9, 1.5);
    },
  };
}

// Sound ripples (top of the page): a floor of dots seen in perspective. Two "voices" take
// turns, like the two people on a phone call: green and blue rings spread across the
// floor in short bursts, like words. The mouse makes small ripples too.
function ripples() {
  const NEAR = 1.2, FAR = 9, SPAN = 32; // how far the floor reaches: near, far, and to each side
  const SPEED = 1.35; // how fast the rings spread (floor units per second)
  // The two voices: where they stand on the floor and their color
  const voices = [{ x: -2.4, z: 3.2, color: LIGHT.green }, { x: 2.8, z: 4.4, color: LIGHT.blue }];
  let w = 0, h = 0, horizon = 0, lift = 0, focal = 0, time = 0;
  let dots = [], rings = [], burst = [], wait = 0, turn = 0, last = { x: -999, y: -999, t: 0 };

  // Where a point on the floor lands on the screen. Far things are smaller and closer to
  // the horizon, and a raised dot (height above 0) moves up a little.
  const screenX = (x, z) => w / 2 + (x * focal) / z;
  const screenY = (z, height) => horizon + (lift - height * lift * 0.35) / z;

  // How high the floor is at one spot: a slow swell, plus every ring passing through it.
  // Each voice's rings are added up on their own, so the dot can take that voice's color.
  function heightAt(x, z) {
    const swell = 0.07 * Math.sin(x * 0.55 + time * 0.4) * Math.sin(z * 0.8 - time * 0.26);
    let mine = [0, 0, 0]; // green voice, blue voice, mouse
    for (const r of rings) {
      const age = time - r.born;
      const d = Math.hypot(x - r.x, z - r.z) - age * SPEED; // how far this spot is from the moving ring
      if (d > 2 || d < -2) continue;
      // A wide, gentle ring that fades in over the first second and fades out slowly
      const fade = Math.min(1, age) * (1 - age / r.life) ** 2;
      mine[r.who] += r.amp * Math.exp(-(d * d) / 0.4) * Math.cos(d * 3) * fade;
    }
    return { y: swell + mine[0] + mine[1] + mine[2], who: mine[1] > mine[0] ? 1 : 0, ring: Math.max(mine[0], mine[1], mine[2]) };
  }

  return {
    setup(width, height) {
      w = width; h = height;
      horizon = h * 0.08;
      lift = (h * 0.64 - horizon) * NEAR; // where the nearest row sits
      focal = w * 0.15;
      // Rows get closer together far away. Dots are about 24 px apart up close (20 on
      // phones) and a bit closer far away, so the floor fades into a bright horizon.
      dots = [];
      const rows = w < 640 ? 22 : 30, gap = w < 640 ? 20 : 24;
      for (let j = 0; j < rows; j++) {
        const z = NEAR * Math.pow(FAR / NEAR, j / (rows - 1));
        const step = ((gap * NEAR) / focal) * Math.sqrt(z / NEAR);
        for (let x = -SPAN; x <= SPAN; x += step) {
          const sx = screenX(x, z);
          if (sx > -10 && sx < w + 10) dots.push({ x, z });
        }
      }
    },
    step(dt, pointer) {
      time += dt;
      // A voice says a few "words" (rings a moment apart), then the other voice answers.
      wait -= dt;
      if (wait <= 0 && !burst.length) {
        const words = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < words; i++) burst.push(time + i * rand(0.42, 0.7));
        wait = words * 0.56 + rand(1.75, 2.8);
        turn = 1 - turn;
      }
      while (burst.length && burst[0] <= time) {
        burst.shift();
        const v = voices[turn];
        rings.push({ who: turn, x: v.x + rand(-0.3, 0.3), z: v.z + rand(-0.3, 0.3), born: time, amp: rand(0.6, 1), life: 7 });
      }
      // The mouse makes small ripples where it touches the floor
      if (pointer && pointer.on && pointer.y > horizon + 10 && time - last.t > 0.12 &&
          Math.hypot(pointer.x - last.x, pointer.y - last.y) > 24) {
        const z = lift / (pointer.y - horizon), x = ((pointer.x - w / 2) * z) / focal;
        if (z > NEAR && z < FAR) rings.push({ who: 2, x, z, born: time, amp: 0.35, life: 4.5 });
        last = { x: pointer.x, y: pointer.y, t: time };
      }
      rings = rings.filter((r) => time - r.born < r.life);
    },
    draw(ctx) {
      // A faint glow along the horizon gives the floor some depth
      const glow = ctx.createLinearGradient(0, horizon - 30, 0, horizon + 60);
      glow.addColorStop(0, "rgba(69,212,131,0)");
      glow.addColorStop(0.35, "rgba(69,212,131,.07)");
      glow.addColorStop(1, "rgba(69,212,131,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, horizon - 30, w, 90);

      // Dots are sorted into a few brightness levels per color, so each group is filled
      // in one go. That keeps thousands of dots cheap to draw.
      const LEVELS = 24; // many small steps, so dots brighten smoothly
      const groups = { plain: [], 0: [], 1: [] };
      for (const key in groups) groups[key] = Array.from({ length: LEVELS }, () => []);
      for (const d of dots) {
        const { y, who, ring } = heightAt(d.x, d.z);
        const sy = screenY(d.z, y);
        if (sy < 0 || sy > h) continue;
        const depth = 1 - ((d.z - NEAR) / (FAR - NEAR)) * 0.7;
        const bright = Math.min(1, (0.3 + Math.max(0, y) * 1.8) * depth);
        const size = Math.min(3.4, Math.max(0.8, (0.9 + bright * 1.8) * (2.4 / d.z)));
        const level = Math.min(LEVELS - 1, Math.floor(bright * LEVELS));
        const group = ring > 0.25 ? groups[who] : groups.plain; // ring tops take the voice's color
        group[level].push(screenX(d.x, d.z) - size / 2, sy - size / 2, size);
      }
      ctx.globalCompositeOperation = "lighter";
      for (const key in groups) {
        const color = key === "1" ? LIGHT.blue : LIGHT.green;
        groups[key].forEach((list, level) => {
          if (!list.length) return;
          const a = 0.1 + (level / LEVELS) * 0.9;
          ctx.fillStyle = `rgba(${color[0]},${color[1]},${color[2]},${key === "plain" ? a * 0.75 : a})`;
          ctx.beginPath();
          for (let k = 0; k < list.length; k += 3) ctx.rect(list[k], list[k + 1], list[k + 2], list[k + 2]);
          ctx.fill();
        });
      }
      ctx.globalCompositeOperation = "source-over";
    },
  };
}

// Runs one picture on its canvas: sizes it, moves it on every screen refresh, and
// pauses it when it's off screen or the tab is hidden.
function movingBackground(canvas, picture) {
  const ctx = canvas.getContext("2d");
  const section = canvas.closest("section");
  const pointer = { x: 0, y: 0, on: false };
  let width = 0, height = 0, last = 0, running = false, visible = true;

  function resize() {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return; // phones resize while scrolling
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    picture.setup(width, height);
    for (let i = 0; i < 150; i++) picture.step(1 / 30); // run 5 seconds ahead, so it starts full
    paint();
  }
  function paint() {
    ctx.clearRect(0, 0, width, height);
    picture.draw(ctx, pointer);
  }
  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    picture.step(dt, pointer);
    paint();
    requestAnimationFrame(frame);
  }
  function play() { if (!running && !calm) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function stop() { running = false; }

  // Where the mouse is over the canvas (computers only)
  section.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const box = canvas.getBoundingClientRect();
    pointer.x = e.clientX - box.left; pointer.y = e.clientY - box.top; pointer.on = true;
  });
  section.addEventListener("pointerleave", () => (pointer.on = false));

  resize();
  window.addEventListener("resize", resize);
  // Only move while it's on screen and the tab is open, to save battery.
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible && !document.hidden ? play() : stop();
  }).observe(canvas);
  document.addEventListener("visibilitychange", () => (visible && !document.hidden ? play() : stop()));
}
// Each canvas names its picture in data-fx.
const PICTURES = { ripples, routes: signalRoutes, lines: lightLines };
document.querySelectorAll("canvas[data-fx]").forEach((canvas) => safely(() => movingBackground(canvas, PICTURES[canvas.dataset.fx]())));

// 3. Drawings: steps light up one by one, hold, then start again.
function sequence(figure) {
  const steps = [...figure.querySelectorAll("[data-step]")];
  const timer = figure.querySelector("[data-timer]");
  const count = figure.querySelector("[data-count]"); // shows how many steps are done, like "3 of 5"
  if (calm) {
    steps.forEach((s) => s.classList.add("on"));
    if (timer) timer.textContent = "00:48";
    if (count) count.textContent = steps.length;
    return;
  }

  let index = 0, clock = null, seconds = 0, tick = null;

  function reset() {
    steps.forEach((s) => s.classList.remove("on", "now"));
    index = 0; seconds = 0;
    if (timer) timer.textContent = "00:00";
    if (count) count.textContent = 0;
  }
  function next() {
    if (index < steps.length) {
      steps.forEach((s) => s.classList.remove("now"));
      steps[index].classList.add("on", "now");
      index++;
      if (count) count.textContent = index;
      clock = setTimeout(next, 1000);
    } else {
      clock = setTimeout(() => { reset(); clock = setTimeout(next, 700); }, 3500);
    }
  }
  function countUp() {
    seconds += 8; // a short demo stands in for a longer call
    if (timer) timer.textContent = `00:${String(Math.min(seconds, 59)).padStart(2, "0")}`;
  }
  function play() {
    if (clock) return;
    figure.classList.add("is-playing");
    next();
    if (timer) tick = setInterval(countUp, 1000);
  }
  function stop() {
    figure.classList.remove("is-playing");
    clearTimeout(clock); clearInterval(tick); clock = null;
  }
  new IntersectionObserver(([entry]) => {
    entry.isIntersecting ? play() : stop();
  }, { threshold: 0.4 }).observe(figure);
}
document.querySelectorAll("[data-sequence]").forEach((figure) => safely(() => sequence(figure)));

// 4. Resume reader: on a computer, "View" opens the PDF in a popup on this page.
// On phones the link opens the PDF in a new tab instead, because phone browsers
// show PDFs inside popups poorly.
function resumeViewer() {
  const viewer = document.getElementById("resume-viewer");
  const frame = viewer.querySelector("iframe");
  const computer = window.matchMedia("(min-width: 48rem) and (hover: hover) and (pointer: fine)");

  document.querySelectorAll("[data-view-pdf]").forEach((link) => {
    link.addEventListener("click", (e) => {
      if (!computer.matches || typeof viewer.showModal !== "function") return;
      e.preventDefault();
      // Load the PDF only the first time. "navpanes=0" hides the page-list sidebar (it's one page).
      if (!frame.src) frame.src = link.getAttribute("href") + "#navpanes=0";
      viewer.showModal();
    });
  });
  viewer.querySelector("[data-close]").addEventListener("click", () => viewer.close());
  // A click on the dark area around the popup closes it too. (Esc works on its own.)
  viewer.addEventListener("click", (e) => { if (e.target === viewer) viewer.close(); });
}
safely(resumeViewer);

// 5. Call player in the dispatcher card. It plays the real test call while the call's
// own wave scrolls past a fixed green line, like tape passing a tape head. Green bars are
// the agent, blue bars the caller, and the dashed green stretches are the moments the
// agent waits for Bruno's Cloudflare app. Visitors who ask for less motion see the whole
// call at once instead, filling in with color as it plays.
function callPlayer(box) {
  const audio = box.querySelector("audio");
  const button = box.querySelector(".call-play");
  const canvas = box.querySelector(".call-wave");
  const clock = box.querySelector("[data-now]");
  const caption = box.querySelector(".call-caption");
  const hint = caption.firstElementChild;
  const ctx = canvas.getContext("2d");

  // Each line of the written call says who talks and when (in seconds).
  const lines = [...box.querySelectorAll(".call-lines li")].map((li) => ({
    who: li.dataset.who, // "agent", "caller" or "app"
    start: Number(li.dataset.start),
    end: Number(li.dataset.end),
    label: li.dataset.label, // short name for the app moments, shown on the tape
    name: li.querySelector(".who").textContent,
    said: li.querySelector(".said"),
  }));
  // The two spots where a beep covers the client's company name.
  const bleeps = box.dataset.bleeps.split(",").map((pair) => pair.trim().split(" ").map(Number));

  const COLOR = { agent: "69 212 131", caller: "96 165 250", bleep: "201 204 209", quiet: "139 145 154" };
  const BAR = 3, GAP = 2, STEP = BAR + GAP;
  let peaks = [], perSecond = 20, length = 137.05;
  let width = 0, height = 0, time = 0, shown = null, drag = null;

  const logo = new Image();
  logo.src = "img/logos/cloudflare-workers.svg";
  logo.onload = () => draw();

  // Our player shows the browser's plain one again if anything goes wrong.
  function plainPlayer() {
    box.querySelectorAll("[data-ui]").forEach((el) => (el.hidden = true));
    audio.hidden = false;
    audio.controls = true;
  }

  // The wave: how loud the call is, 20 numbers per second (made by tools/make-call-wave.py).
  fetch(box.dataset.wave)
    .then((response) => {
      if (!response.ok) throw new Error(`The call's wave didn't load (${response.status})`);
      return response.json();
    })
    .then((data) => {
      if (!Array.isArray(data.peaks) || !(data.perSecond > 0) || !(data.seconds > 0)) throw new Error("The call's wave file is broken");
      peaks = data.peaks; perSecond = data.perSecond; length = data.seconds;
      draw();
    })
    .catch((error) => {
      console.error(error);
      plainPlayer();
    });

  const speakerAt = (t) => lines.find((l) => l.who !== "app" && t >= l.start && t <= l.end + 0.15);
  const inBleep = (t) => bleeps.some(([from, to]) => t >= from && t <= to);
  const asClock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, "0")}`;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  // A bar is gray until it's been heard, then it takes the color of whoever said it.
  function barColor(t, heard, alpha) {
    if (!heard) return `rgb(${COLOR.quiet} / ${0.32 * alpha})`;
    const line = speakerAt(t);
    const rgb = inBleep(t) ? COLOR.bleep : line ? COLOR[line.who] : COLOR.quiet;
    return `rgb(${rgb} / ${alpha})`;
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    if (peaks.length) calm ? drawWholeCall() : drawTape();
  }

  // The moving tape: the green line stays in the middle and the call slides past it.
  function drawTape() {
    const head = width / 2, middle = height / 2;
    const pxPerSecond = STEP * perSecond; // 100 pixels for every second of the call
    const xOf = (t) => head + (t - time) * pxPerSecond;

    // The app moments on screen right now (drawn as dashed lines, labels come last).
    const marks = lines
      .filter((l) => l.who === "app" && xOf(l.end) > -200 && xOf(l.start) < width + 200)
      .map((l) => ({ label: l.label, x1: xOf(l.start), x2: xOf(l.end), reached: l.start <= time }));
    marks.forEach((m) => appLine(m, middle));

    // One bar for every twentieth of a second. Bars close to the green line grow a little.
    const first = Math.max(0, Math.floor((time - head / pxPerSecond) * perSecond));
    const last = Math.min(peaks.length, Math.ceil((time + head / pxPerSecond) * perSecond) + 1);
    for (let i = first; i < last; i++) {
      const t = i / perSecond, x = xOf(t);
      const near = Math.max(0, 1 - Math.abs(x - head) / 60); // 1 at the line, 0 from 60 px away
      const h = Math.max(2, (peaks[i] / 100) * height * 0.7 * (1 + near * 0.35));
      ctx.fillStyle = barColor(t, t <= time, 0.55 + near * 0.45);
      ctx.fillRect(x, middle - h / 2, BAR, h);
    }

    // The fixed green line, with a soft glow around it.
    const glow = ctx.createLinearGradient(head - 24, 0, head + 24, 0);
    glow.addColorStop(0, "rgb(69 212 131 / 0)");
    glow.addColorStop(0.5, "rgb(69 212 131 / .16)");
    glow.addColorStop(1, "rgb(69 212 131 / 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(head - 24, 0, 48, height);
    ctx.fillStyle = "#45d483";
    ctx.fillRect(head - 0.75, 0, 1.5, height);

    marks.forEach((m) => appLabel(m, middle)); // on top, so the green line never covers the words
  }

  // An app moment: a dashed green line through the quiet part, and a label above it
  // with the Cloudflare logo. Both brighten once the call reaches them.
  function appLine(mark, middle) {
    ctx.save();
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = `rgb(69 212 131 / ${mark.reached ? 0.85 : 0.4})`;
    ctx.beginPath(); ctx.moveTo(mark.x1, middle); ctx.lineTo(mark.x2, middle); ctx.stroke();
    ctx.restore();
  }

  function appLabel(mark, middle) {
    const alpha = mark.reached ? 1 : 0.45;
    ctx.save();
    ctx.font = '500 11px "Plex Mono", ui-monospace, monospace';
    const w = ctx.measureText(mark.label).width + 34, h = 22;
    const x = (mark.x1 + mark.x2) / 2 - w / 2, y = middle - h - 9;
    ctx.fillStyle = "#0c0d0f";
    ctx.strokeStyle = `rgb(69 212 131 / ${0.7 * alpha})`;
    ctx.beginPath(); roundedBox(ctx, x, y, w, h, 6); ctx.fill(); ctx.stroke();
    ctx.globalAlpha = alpha;
    if (logo.complete) ctx.drawImage(logo, x + 9, y + 5, 12, 12);
    ctx.fillStyle = "#45d483";
    ctx.textBaseline = "middle";
    ctx.fillText(mark.label, x + 26, y + h / 2 + 0.5);
    ctx.restore();
  }

  // Less motion: the whole call fits in the strip and fills with color as it plays.
  function drawWholeCall() {
    const middle = height / 2, count = Math.floor(width / STEP), per = peaks.length / count;
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgb(69 212 131 / .8)";
    for (const line of lines) {
      if (line.who !== "app") continue;
      ctx.beginPath();
      ctx.moveTo((line.start / length) * width, middle);
      ctx.lineTo((line.end / length) * width, middle);
      ctx.stroke();
    }
    for (let j = 0; j < count; j++) {
      const from = Math.floor(j * per), to = Math.max(from + 1, Math.floor((j + 1) * per));
      const t = (from + to) / 2 / perSecond;
      const slice = peaks.slice(from, to);
      const average = slice.reduce((sum, p) => sum + p, 0) / slice.length; // average, so pauses show
      const h = Math.max(2, (average / 100) * height * 0.8);
      ctx.fillStyle = barColor(t, t <= time, 0.85);
      ctx.fillRect(j * STEP, middle - h / 2, BAR, h);
    }
    ctx.fillStyle = "#45d483";
    ctx.fillRect((time / length) * width - 0.75, 0, 1.5, height);
  }

  // Clock, slider value and caption. The caption shows the last line that started.
  function update() {
    clock.textContent = asClock(time);
    canvas.setAttribute("aria-valuenow", Math.floor(time));
    canvas.setAttribute("aria-valuetext", `${asClock(time)} of ${asClock(length)}`);
    const line = time > 0 ? lines.filter((l) => l.start <= time).pop() : undefined;
    if (line === shown) return;
    shown = line;
    if (!line) { caption.dataset.who = ""; setContent(caption, hint); return; }
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = line.name;
    caption.dataset.who = line.who;
    setContent(caption, who, line.said.cloneNode(true));
  }

  function seek(t) {
    time = Math.min(Math.max(t, 0), length);
    audio.currentTime = time;
    draw(); update();
  }

  function toggle() {
    if (!audio.paused) return audio.pause();
    if (audio.readyState < 3) box.classList.add("is-loading"); // the file loads on the first play
    audio.play().catch(() => box.classList.remove("is-loading"));
  }

  // While the call plays, move the tape on every screen refresh. Only one loop runs at a
  // time, even if the call is paused and played again quickly.
  let looping = false;
  function loop() {
    if (audio.paused) {
      looping = false;
      return;
    }
    time = audio.currentTime;
    draw(); update();
    requestAnimationFrame(loop);
  }

  button.addEventListener("click", toggle);
  audio.addEventListener("play", () => {
    box.classList.add("is-playing");
    button.setAttribute("aria-label", "Pause the call");
    if (!looping) {
      looping = true;
      requestAnimationFrame(loop);
    }
  });
  audio.addEventListener("pause", () => {
    box.classList.remove("is-playing", "is-loading");
    button.setAttribute("aria-label", "Play the call");
  });
  audio.addEventListener("waiting", () => box.classList.add("is-loading"));
  audio.addEventListener("playing", () => box.classList.remove("is-loading"));
  audio.addEventListener("ended", () => seek(0));
  // If the recording can't load (no signal), stop, so the button goes back to "Play".
  audio.addEventListener("error", () => audio.pause());

  // Drag the tape to move through the call; a tap plays or pauses.
  // With less motion, a tap jumps straight to that point instead.
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return; // only the main button, not a right-click
    drag = { x: e.clientX, from: time, moved: false };
    canvas.setPointerCapture(e.pointerId);
    if (calm) seek((e.offsetX / width) * length);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!drag) return;
    if (calm) return seek((e.offsetX / width) * length);
    const dx = e.clientX - drag.x;
    if (Math.abs(dx) > 4) drag.moved = true;
    if (drag.moved) seek(drag.from - dx / (STEP * perSecond));
  });
  canvas.addEventListener("pointerup", () => {
    if (drag && !drag.moved && !calm) toggle();
    drag = null;
  });
  canvas.addEventListener("pointercancel", () => (drag = null));

  // Keyboard: arrows jump 5 seconds, Home and End go to the start and end, Space plays.
  canvas.addEventListener("keydown", (e) => {
    const jump = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
    if (jump) seek(time + jump);
    else if (e.key === "Home") seek(0);
    else if (e.key === "End") seek(length - 0.1);
    else if (e.key === " " || e.key === "Enter") toggle();
    else return;
    e.preventDefault();
  });

  // Everything is ready: swap the browser's plain audio player for ours. If drawing it
  // fails the first time (a very old browser), the plain player comes back.
  audio.controls = false;
  audio.hidden = true;
  box.querySelectorAll("[data-ui]").forEach((el) => (el.hidden = false));
  box.classList.toggle("calm", calm);
  try {
    resize();
    update();
  } catch (error) {
    plainPlayer();
    throw error;
  }
  window.addEventListener("resize", resize);
  document.fonts.ready.then(draw); // redraw once the code-style font is ready for the labels
}
document.querySelectorAll(".call").forEach((box) => safely(() => callPlayer(box)));

// 6. Gentle motion as you scroll. Things fade in once when they come into view, line
// icons draw themselves, a line fills across the pillars like a route, and the result
// numbers count up. Visitors who ask for less motion (and anyone without JavaScript)
// see everything right away. The "motion" class is set by a tiny script in index.html.
function scrollMotion() {
  if (!document.documentElement.classList.contains("motion")) return;

  // What fades in. Items in a group come in one after another.
  const singles = [".section-mark", ".two-tone", ".card", ".about-title", ".story", ".sub-label",
    ".photo", ".file", ".contact-title", ".contact-text", ".contact .buttons", ".pillar-list"];
  const groups = [".pillar", ".point", ".row", ".contact-list > div"];
  const items = [];
  singles.forEach((sel) => document.querySelectorAll(sel).forEach((el) => items.push(el)));
  groups.forEach((sel) => document.querySelectorAll(sel).forEach((el) => {
    const n = [...el.parentElement.children].filter((c) => c.matches(sel)).indexOf(el);
    el.style.setProperty("--n", n); // its place in the group; style.css turns it into a delay
    items.push(el);
  }));
  // The lines on the little resume page get written one by one.
  document.querySelectorAll(".page > *").forEach((el, i) => el.style.setProperty("--n", i));
  // pathLength="1" lets CSS treat every icon line as length 1, so it can draw them.
  document.querySelectorAll(".icon > *, .c-icon .line").forEach((el) => el.setAttribute("pathLength", "1"));

  const seen = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("in");
      seen.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -8% 0px" });
  items.forEach((el) => { el.classList.add("reveal"); seen.observe(el); });

  // The green line over the pillars fills from left to right as you scroll, and each
  // stop lights up when the line reaches it. Pillars side by side share one line, so
  // on phones, where they stack, each pillar fills its own. The line starts filling
  // when it's 90% of the way down the screen and is full at 40%.
  const pillarSection = document.querySelector(".pillars");
  const pillars = [...document.querySelectorAll(".pillar")];
  let fillQueued = false;
  function fillRoute() {
    fillQueued = false;
    const start = innerHeight * 0.9, end = innerHeight * 0.4;
    const sectionTop = pillarSection.getBoundingClientRect().top;
    const rows = new Map(); // pillars at the same height are one row
    pillars.forEach((el) => {
      const top = sectionTop + el.offsetTop; // offsetTop ignores the fade-in slide
      if (!rows.has(top)) rows.set(top, []);
      rows.get(top).push(el);
    });
    rows.forEach((row, top) => {
      const done = Math.min(Math.max((start - top) / (start - end), 0), 1);
      row.forEach((el, i) => {
        const fill = Math.min(Math.max(done * row.length - i, 0), 1); // this pillar's part
        el.style.setProperty("--fill", fill);
        el.classList.toggle("lit", fill > 0);
      });
    });
  }
  const queueFill = () => { if (!fillQueued) { fillQueued = true; requestAnimationFrame(fillRoute); } };
  if (pillarSection) {
    addEventListener("scroll", queueFill, { passive: true });
    addEventListener("resize", queueFill);
    fillRoute();
  }

  // Money and percent results ("$800", "+7%") count up the first time they show, from the
  // smallest number with as many digits (100 for 800, 10 for 41, 0 for 7), so the line
  // never gets longer while it counts and the page doesn't jump. Only the first number
  // counts. The rest of the line stays exactly as written, so in "41% for ~$3/mo" the
  // $3 never shows as $0. Results with an arrow ("300 → 30") stay
  // still: the arrow already shows the change, and counting made the line longer, so
  // phones wrapped it and the page jumped. Screen readers get the finished sentence
  // right away.
  const counted = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      counted.unobserve(entry.target);
      const { shown, before, low, target, after } = entry.target.count;
      const start = performance.now(), length = 1400;
      (function tick(now) {
        const k = Math.min((now - start) / length, 1), ease = 1 - (1 - k) ** 3;
        shown.textContent = before + Math.round(low + (target - low) * ease) + after;
        if (k < 1) requestAnimationFrame(tick);
      })(start);
    });
  }, { threshold: 0.8 });
  document.querySelectorAll(".result-big").forEach((p) => {
    const sentence = p.textContent;
    const first = sentence.match(/\d+/); // the number that counts up
    if (!first || !/[$%]/.test(sentence) || sentence.includes("→")) return;
    const before = sentence.slice(0, first.index);
    const after = sentence.slice(first.index + first[0].length);
    const said = document.createElement("span");
    said.className = "sr-only";
    said.textContent = sentence;
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    const low = first[0].length > 1 ? 10 ** (first[0].length - 1) : 0;
    shown.textContent = before + low + after;
    setContent(p, said, shown);
    p.count = { shown, before, low, target: Number(first[0]), after };
    counted.observe(p);
  });

  // A soft green light follows the mouse along the edge of each card (computers only).
  document.querySelectorAll(".card, .file").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      const box = el.getBoundingClientRect();
      el.style.setProperty("--mx", `${e.clientX - box.left}px`);
      el.style.setProperty("--my", `${e.clientY - box.top}px`);
    });
  });
}
safely(scrollMotion);
