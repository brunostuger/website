// Version N: small scripts for the menu, the voice wave and the drawings.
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
