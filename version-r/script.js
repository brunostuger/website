// Version R: small scripts for the menu, the headline slides, the lit-up words and the drawings.
// Visitors who ask for less motion see everything at once.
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

// 2. Headlines slide up and the number lines fill in when they come on screen.
const showOnScreen = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("in");
      showOnScreen.unobserve(entry.target);
    }
  });
}, { threshold: 0.3 });
document.querySelectorAll("[data-lines], [data-reveal]").forEach((el) => showOnScreen.observe(el));

// 3. The big statement: each word lights up as you scroll past it.
function lightWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.innerHTML = words.map((w) => `<span class="w">${w}</span>`).join(" ");
  const spans = [...el.querySelectorAll(".w")];
  if (calm) { spans.forEach((s) => s.classList.add("lit")); return; }

  let ticking = false;
  function update() {
    ticking = false;
    const box = el.getBoundingClientRect();
    const screen = window.innerHeight;
    // 0 when the text enters the bottom of the screen, 1 when it reaches the upper third
    const progress = (screen * 0.9 - box.top) / (box.height + screen * 0.45);
    const lit = Math.round(Math.min(Math.max(progress, 0), 1) * spans.length);
    spans.forEach((s, i) => s.classList.toggle("lit", i < lit));
  }
  window.addEventListener("scroll", () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}
document.querySelectorAll("[data-light]").forEach(lightWords);

// 4. Drawings: steps appear one by one, hold, then start again.
function sequence(figure) {
  const steps = [...figure.querySelectorAll("[data-step]")];
  const speed = Number(figure.dataset.speed) || 900;
  if (calm) { steps.forEach((s) => s.classList.add("on")); return; }

  let index = 0, clock = null;
  function next() {
    if (index < steps.length) {
      steps[index].classList.add("on");
      index++;
      clock = setTimeout(next, speed);
    } else {
      clock = setTimeout(() => {
        steps.forEach((s) => s.classList.remove("on"));
        index = 0;
        clock = setTimeout(next, 900);
      }, 3500);
    }
  }
  function play() { if (!clock) next(); }
  function stop() { clearTimeout(clock); clock = null; }
  new IntersectionObserver(([entry]) => {
    entry.isIntersecting ? play() : stop();
  }, { threshold: 0.4 }).observe(figure);
}
document.querySelectorAll("[data-sequence]").forEach(sequence);
