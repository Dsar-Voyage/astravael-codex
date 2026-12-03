"use strict";

const quietMotion = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");

function mountArchiveSky() {
  const canvas = document.getElementById("archive-sky");
  const context = canvas.getContext("2d");
  if (!context) return;
  const stars = Array.from({ length: 248 }, (_, index) => ({
    x: Math.random(), y: Math.random(), phase: Math.random() * 7,
    depth: index % 5 < 3 ? 3 : index % 5 - 2, dust: index % 11 === 0, mote: index % 17 === 0,
  }));
  let width = 0;
  let height = 0;
  let request = 0;
  let previous = 0;
  let elapsed = 0;
  let glintAt = 15 + Math.random() * 15;
  let glintX = .4;
  let glintY = .3;
  let visible = true;

  function draw() {
    const warm = document.body.dataset.codex === "nexara";
    context.clearRect(0, 0, width, height);
    for (let i = 0; i < stars.length; i++) {
      const star = stars[i];
      const mote = warm && star.mote;
      const x = ((star.x + elapsed * star.depth * .00034) % 1) * width;
      const y = mote ? ((1 + star.y - (elapsed * .009) % 1) % 1) * height :
        ((star.y + elapsed * star.depth * .00012) % 1) * height;
      const twinkle = .68 + .32 * Math.sin(star.phase + elapsed * .49);
      context.fillStyle = mote ? "#D9743A" : star.dust ? "#A9A3D9" : "#E8D9A8";
      context.globalAlpha = mote ? .37 * twinkle : star.dust ? .085 : (.04 + star.depth * .076) * twinkle;
      const size = mote ? 2 : star.dust ? 2.7 : .45 + star.depth * .35;
      context.fillRect(x, y, size, size);
    }
    if (elapsed >= glintAt && elapsed <= glintAt + 1.1) {
      const progress = (elapsed - glintAt) / 1.1;
      const x = width * glintX + progress * 168;
      const y = height * glintY + progress * 62;
      context.strokeStyle = "#E8D9A8";
      context.lineWidth = 1;
      for (let i = 0; i < 3; i++) {
        context.globalAlpha = Math.sin(Math.PI * progress) * (.74 - i * .22);
        context.beginPath();
        context.moveTo(x - i * 28, y - i * 10);
        context.lineTo(x - (i + 1) * 28, y - (i + 1) * 10);
        context.stroke();
      }
    } else if (elapsed > glintAt + 1.1) {
      glintAt += 15 + Math.random() * 15;
      glintX = .15 + Math.random() * .55;
      glintY = .12 + Math.random() * .55;
    }
    context.globalAlpha = 1;
  }

  function frame(now) {
    if (quietMotion.matches || document.hidden || !visible) {
      request = 0;
      previous = 0;
      return;
    }
    if (!previous) previous = now - 34;
    const delta = now - previous;
    if (delta >= 1000 / 30) {
      elapsed += Math.min(delta, 100) / 1000;
      previous = now;
      draw();
    }
    request = requestAnimationFrame(frame);
  }

  function update() {
    const running = visible && !document.hidden && !quietMotion.matches;
    if (running && !request) request = requestAnimationFrame(frame);
    if (!running && request) {
      cancelAnimationFrame(request);
      request = 0;
      previous = 0;
    }
    if (quietMotion.matches) context.clearRect(0, 0, width, height);
  }

  function resize() {
    const scale = Math.min(devicePixelRatio || 1, 1.75);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
  }

  const viewport = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  });
  viewport.observe(canvas);
  addEventListener("resize", resize, { passive: true });
  document.addEventListener("visibilitychange", update);
  quietMotion.addEventListener("change", update);
  resize();
  update();
}

function mountPageMotion() {
  const selector = ".plate-visual, .folio-rule, .sigil-divider, .ledger > li, .contact-sheet > li, .history-timeline, .history-era";
  const controller = new AbortController();
  const listener = { signal: controller.signal, passive: true };
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting && target.getBoundingClientRect().bottom > 0) continue;
      target.classList.add("engraved");
      observer.unobserve(target);
    }
  }, { threshold: .06 });

  function observe(root) {
    const items = root.matches(selector) ? [root, ...root.querySelectorAll(selector)] : root.querySelectorAll(selector);
    let row = 0;
    for (const item of items) {
      if (item.classList.contains("engrave")) continue;
      if (item.matches("li")) item.style.setProperty("--engrave-delay", Math.min(row++ % 6, 4) * 35 + "ms");
      item.classList.add("engrave");
      observer.observe(item);
    }
  }

  const additions = new MutationObserver(records => {
    for (const record of records) {
      for (const item of record.addedNodes) if (item instanceof HTMLElement) observe(item);
    }
  });
  observe(main);
  additions.observe(main, { childList: true, subtree: true });
  for (const art of main.querySelectorAll("[data-parallax]")) {
    const surface = art.parentElement;
    const clear = () => {
      art.style.removeProperty("--pointer-x");
      art.style.removeProperty("--pointer-y");
    };
    surface.addEventListener("pointermove", event => {
      if (!finePointer.matches || quietMotion.matches || event.pointerType === "touch") return;
      const bounds = surface.getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, (event.clientX - bounds.left) / bounds.width * 2 - 1));
      const y = Math.max(-1, Math.min(1, (event.clientY - bounds.top) / bounds.height * 2 - 1));
      art.style.setProperty("--pointer-x", x * 5.65 + "px");
      art.style.setProperty("--pointer-y", y * 5.65 + "px");
    }, listener);
    surface.addEventListener("pointerleave", clear, listener);
    finePointer.addEventListener("change", clear, listener);
    quietMotion.addEventListener("change", clear, listener);
  }
  return () => {
    controller.abort();
    observer.disconnect();
    additions.disconnect();
  };
}

mountArchiveSky();
