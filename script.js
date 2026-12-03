// Version N: small scripts for the menu, the sound ripples at the top, the drawings, the call player
// and the gentle motion as you scroll.
// Visitors who ask for less motion get still pictures.
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 1. Phone menu: the button opens and closes the links.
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

// 2. Sound ripples at the top of the page: a floor of dots seen in perspective. Two
// "voices" take turns, like the two people on a phone call: green and blue rings spread
// across the floor in short bursts, like words. The mouse makes small ripples too.
// It draws on a canvas behind the words, moves only while it's on screen, and shows one
// still picture for visitors who ask for less motion.
const GREEN = [69, 212, 131], BLUE = [96, 165, 250];
const rand = (min, max) => min + Math.random() * (max - min);

function ripples() {
  const NEAR = 1.2, FAR = 9, SPAN = 32; // how far the floor reaches: near, far, and to each side
  const SPEED = 1.35; // how fast the rings spread (floor units per second)
  // The two voices: where they stand on the floor and their color
  const voices = [{ x: -2.4, z: 3.2, color: GREEN }, { x: 2.8, z: 4.4, color: BLUE }];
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
        const color = key === "1" ? BLUE : GREEN;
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

// Runs the ripples on the canvas: sizes it, moves it on every screen refresh, and
// pauses it when it's off screen or the tab is hidden.
function heroEffect(canvas) {
  const ctx = canvas.getContext("2d");
  const hero = canvas.closest(".hero");
  const picture = ripples();
  const pointer = { x: 0, y: 0, on: false };
  let width = 0, height = 0, last = 0, running = false, visible = true;

  function resize() {
    if (canvas.clientWidth === width && canvas.clientHeight === height) return; // phones resize while scrolling
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    picture.setup(width, height);
    for (let i = 0; i < 150; i++) picture.step(1 / 30); // run 5 seconds ahead, so it starts mid-conversation
    paint();
  }
  function paint() {
    ctx.clearRect(0, 0, width, height);
    picture.draw(ctx);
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
  hero.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    const box = canvas.getBoundingClientRect();
    pointer.x = e.clientX - box.left; pointer.y = e.clientY - box.top; pointer.on = true;
  });
  hero.addEventListener("pointerleave", () => (pointer.on = false));

  resize();
  window.addEventListener("resize", resize);
  // Only move while it's on screen and the tab is open, to save battery.
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible && !document.hidden ? play() : stop();
  }).observe(canvas);
  document.addEventListener("visibilitychange", () => (visible && !document.hidden ? play() : stop()));
}
document.querySelectorAll(".hero-fx").forEach(heroEffect);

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
document.querySelectorAll("[data-sequence]").forEach(sequence);

// 4. Resume reader: on a computer, "View" opens the PDF in a popup on this page.
// On phones the link opens the PDF in a new tab instead, because phone browsers
// show PDFs inside popups poorly.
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

  // Swap the browser's plain audio player for ours.
  audio.controls = false;
  audio.hidden = true;
  box.querySelectorAll("[data-ui]").forEach((el) => (el.hidden = false));
  box.classList.toggle("calm", calm);

  // The wave: how loud the call is, 20 numbers per second (made by tools/make-call-wave.py).
  fetch(box.dataset.wave)
    .then((response) => response.json())
    .then((data) => { peaks = data.peaks; perSecond = data.perSecond; length = data.seconds; draw(); });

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
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill(); ctx.stroke();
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
    const line = time > 0 ? lines.findLast((l) => l.start <= time) : undefined;
    if (line === shown) return;
    shown = line;
    if (!line) { caption.dataset.who = ""; caption.replaceChildren(hint); return; }
    const who = document.createElement("span");
    who.className = "who";
    who.textContent = line.name;
    caption.dataset.who = line.who;
    caption.replaceChildren(who, line.said.cloneNode(true));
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

  // While the call plays, move the tape on every screen refresh.
  function loop() {
    if (audio.paused) return;
    time = audio.currentTime;
    draw(); update();
    requestAnimationFrame(loop);
  }

  button.addEventListener("click", toggle);
  audio.addEventListener("play", () => {
    box.classList.add("is-playing");
    button.setAttribute("aria-label", "Pause the call");
    requestAnimationFrame(loop);
  });
  audio.addEventListener("pause", () => {
    box.classList.remove("is-playing", "is-loading");
    button.setAttribute("aria-label", "Play the call");
  });
  audio.addEventListener("waiting", () => box.classList.add("is-loading"));
  audio.addEventListener("playing", () => box.classList.remove("is-loading"));
  audio.addEventListener("ended", () => seek(0));

  // Drag the tape to move through the call; a tap plays or pauses.
  // With less motion, a tap jumps straight to that point instead.
  canvas.addEventListener("pointerdown", (e) => {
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

  resize();
  update();
  window.addEventListener("resize", resize);
  document.fonts.ready.then(draw); // redraw once the code-style font is ready for the labels
}
document.querySelectorAll(".call").forEach(callPlayer);

// 6. Gentle motion as you scroll. Things fade in once when they come into view, line
// icons draw themselves, the pillars light up like stops on a route, and the result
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

  // Result numbers count up from 0 the first time they show. Results with an arrow
  // ("300 → 30") stay still: counting there made the line longer than the final one,
  // so on phones it wrapped and the page jumped. Screen readers get the finished
  // sentence right away.
  const counted = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      counted.unobserve(entry.target);
      const { shown, parts, from } = entry.target.count;
      const start = performance.now(), length = 1400;
      (function tick(now) {
        const k = Math.min((now - start) / length, 1), ease = 1 - (1 - k) ** 3;
        shown.textContent = parts.map((part, i) => (i % 2 ? Math.round(from[i] + (part - from[i]) * ease) : part)).join("");
        if (k < 1) requestAnimationFrame(tick);
      })(start);
    });
  }, { threshold: 0.8 });
  document.querySelectorAll(".result-big").forEach((p) => {
    const sentence = p.textContent;
    const parts = sentence.split(/(\d+)/); // the numbers end up in the odd places
    if (parts.length < 2 || sentence.includes("→")) return;
    const from = parts.map((part, i) => (i % 2 ? 0 : part)); // numbers start at 0, words stay
    const said = document.createElement("span");
    said.className = "sr-only";
    said.textContent = sentence;
    const shown = document.createElement("span");
    shown.setAttribute("aria-hidden", "true");
    shown.textContent = parts.map((part, i) => (i % 2 ? from[i] : part)).join("");
    p.replaceChildren(said, shown);
    p.count = { shown, parts: parts.map((part, i) => (i % 2 ? Number(part) : part)), from };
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
scrollMotion();
