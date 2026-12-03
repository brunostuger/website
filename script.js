// Version N: small scripts for the menu, the voice wave, the drawings and the call player.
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

// 2. Voice wave at the top: bars move like a phone call being recorded.
function voiceWave(canvas) {
  const ctx = canvas.getContext("2d");
  const BAR = 3, GAP = 4, STEP = BAR + GAP, SPEED = 90; // pixels per second
  let width = 0, height = 0, bars = [], offset = 0, last = 0, running = false;
  let talk = 0, pause = 0, level = 0;

  // Makes the next bar: bursts of "talking" with short pauses in between.
  function nextBar() {
    if (talk <= 0 && pause <= 0) {
      if (Math.random() < 0.7) talk = 8 + Math.floor(Math.random() * 26);
      else pause = 3 + Math.floor(Math.random() * 10);
      level = 0.35 + Math.random() * 0.65;
    }
    if (talk > 0) { talk--; return level * (0.3 + Math.random() * 0.7); }
    pause--; return 0.03 + Math.random() * 0.03;
  }

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth; height = canvas.clientHeight;
    canvas.width = width * dpr; canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.ceil(width / STEP) + 2;
    while (bars.length < count) bars.push(nextBar());
    bars = bars.slice(-count);
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const middle = height * 0.5;
    const n = bars.length;
    for (let i = 0; i < n; i++) {
      const x = i * STEP - offset;
      const h = Math.max(2, bars[i] * height * 0.85);
      const fromRight = n - 1 - i; // 0 = newest bar
      if (fromRight < 24) {
        // newest bars are green, fading to gray as they age
        const a = 1 - fromRight / 24;
        ctx.fillStyle = `rgba(69, 212, 131, ${0.25 + a * 0.75})`;
      } else {
        ctx.fillStyle = `rgba(154, 160, 168, ${0.12 + bars[i] * 0.4})`;
      }
      ctx.fillRect(x, middle - h / 2, BAR, h);
    }
  }

  function frame(now) {
    if (!running) return;
    const seconds = Math.min((now - last) / 1000, 0.1);
    last = now;
    offset += SPEED * seconds;
    while (offset >= STEP) { offset -= STEP; bars.shift(); bars.push(nextBar()); }
    draw();
    requestAnimationFrame(frame);
  }

  function play() { if (!running && !calm) { running = true; last = performance.now(); requestAnimationFrame(frame); } }
  function stop() { running = false; }

  resize();
  window.addEventListener("resize", resize);
  // Only move while the wave is on screen and the tab is open, to save battery.
  let visible = true;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    visible && !document.hidden ? play() : stop();
  }).observe(canvas);
  document.addEventListener("visibilitychange", () => {
    visible && !document.hidden ? play() : stop();
  });
}
// The wave at the top of the page.
document.querySelectorAll(".wave").forEach(voiceWave);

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
