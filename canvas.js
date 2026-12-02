// Pan-and-zoom canvas: one camera (x, y, scale) applied to the world as a CSS transform.
(function () {
  const viewport = document.getElementById("viewport");
  const world = document.getElementById("world");
  const wires = document.getElementById("wires");
  const cam = { x: 0, y: 0, s: 1 };
  const MIN = 0.15, MAX = 2.2;
  let anim = null;

  function apply() {
    world.style.transform = `translate(${cam.x}px, ${cam.y}px) scale(${cam.s})`;
    // Semantic zoom: when text would be too small to read, show each section's summary instead.
    document.body.classList.toggle("far", cam.s < 0.42 && !document.body.classList.contains("reading"));
  }
  function clamp(s) { return Math.min(MAX, Math.max(MIN, s)); }

  function zoomAt(px, py, factor) {
    const s = clamp(cam.s * factor);
    const k = s / cam.s;
    cam.x = px - (px - cam.x) * k;
    cam.y = py - (py - cam.y) * k;
    cam.s = s;
    apply();
  }

  function box(el) {
    return { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
  }

  // Fly the camera so that the given world rectangle fills the screen.
  function fit(rect, instant, anchorTop) {
    const vw = viewport.clientWidth, vh = viewport.clientHeight;
    const top = 72, pad = 28;
    // Sections fit their width and pin to the top, so tall sections stay readable and scroll by panning;
    // only the overview and home view shrink to fit their height.
    const wfit = (vw - pad * 2) / rect.w, hfit = (vh - top - pad) / rect.h;
    const s = clamp(anchorTop ? Math.max(Math.min(wfit, hfit), Math.min(wfit, 0.6)) : Math.min(wfit, hfit));
    const target = {
      s,
      x: (vw - rect.w * s) / 2 - rect.x * s,
      // Regions pin to just under the toolbar so their headings never slide beneath it.
      y: anchorTop ? top - rect.y * s : top + (vh - top - pad - rect.h * s) / 2 - rect.y * s,
    };
    if (instant) { Object.assign(cam, target); apply(); return; }
    const from = { ...cam }, t0 = performance.now(), dur = 420;
    cancelAnimationFrame(anim);
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / dur), e = ease(t);
      cam.s = from.s + (target.s - from.s) * e;
      cam.x = from.x + (target.x - from.x) * e;
      cam.y = from.y + (target.y - from.y) * e;
      apply();
      if (t < 1) anim = requestAnimationFrame(tick);
    };
    anim = requestAnimationFrame(tick);
  }

  function bounds() {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    world.querySelectorAll(".frame, .card").forEach((el) => {
      const b = box(el);
      x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y);
      x1 = Math.max(x1, b.x + b.w); y1 = Math.max(y1, b.y + b.h);
    });
    return { x: x0 - 20, y: y0 - 20, w: x1 - x0 + 40, h: y1 - y0 + 40 };
  }

  function go(id, instant) {
    if (document.body.classList.contains("reading")) {
      const el = id === "all" ? document.getElementById("intro") : document.getElementById(id);
      el.scrollIntoView({ behavior: instant ? "auto" : "smooth", block: "start" });
      return;
    }
    if (id === "all") return fit(bounds(), instant);
    if (id === "home") {
      // Open readable: the intro near the top, the first regions peeking in below.
      // Identity and the first working example together: the intro above the workflow and its case.
      const i = box(document.getElementById("intro")), g = box(document.getElementById("r1-graph"));
      return fit({ x: -20, y: i.y - 20, w: 1160, h: g.y + g.h - i.y + 40 }, instant);
    }
    drawWires();  // settle row heights before measuring
    const b = box(document.getElementById(id));
    fit({ x: b.x - 10, y: b.y - 30, w: b.w + 20, h: b.h + 40 }, instant, true);
  }

  // ---- connectors between cards ----
  const links = [
    ["intro", "b", "r1", "t"],
    ["intro", "b", "r3", "t"],
    ["intro", "b", "r2", "t"],
    ["intro", "b", "r4", "t"],
    ["r4-pick", "r", "r4-char", "l"],
    ["r4-pick", "b", "r4-api", "t", "same tokens", "live"],
    ["r1-graph", "r", "r1-case", "l", "", "live"],
    ["r3-ask", "r", "r3-rule", "l"],
    ["r3-rule", "b", "r3-ui", "t"],
    ["r3-rule", "b", "r3-api", "t"],
    ["r3-rule", "b", "r3-mcp", "t"],
    ["r2-workspace", "b", "r2-note", "t", "", "live"],
  ];
  function anchor(b, side) {
    if (side === "t") return [b.x + b.w / 2, b.y];
    if (side === "tr") return [b.x + b.w * 0.88, b.y];
    if (side === "b") return [b.x + b.w / 2, b.y + b.h];
    if (side === "l") return [b.x, b.y + Math.min(b.h / 2, 90)];
    return [b.x + b.w, b.y + Math.min(b.h / 2, 90)];
  }
  function drawWires() {
    if (document.body.classList.contains("reading")) return;
    // Each row follows the tallest card above it, including after a look or content change.
    const regions = [
      { id: "r1", rows: [["r1-graph", "r1-case"], ["r1-note", "r1-evidence"]] },
      { id: "r2", rows: [["r2-workspace"], ["r2-note"]] },
      { id: "r3", rows: [["r3-ask", "r3-rule"], ["r3-ui", "r3-api", "r3-mcp"], ["r3-note"]] },
      { id: "r4", rows: [["r4-pick", "r4-char"], ["r4-api", "r4-note"]] },
    ];
    for (const region of regions) {
      const frame = document.getElementById(region.id);
      let rowY = frame.offsetTop + 80;
      for (const row of region.rows) {
        const cards = row.map(id => document.getElementById(id));
        cards.forEach(card => { card.style.setProperty("--y", `${rowY}px`); card.style.minHeight = ""; });
        const tallest = Math.max(...cards.map(card => card.offsetHeight));
        // Cards sharing a row share a height, so their tops and bottoms line up.
        if (cards.length > 1) cards.filter(c => !c.classList.contains("note")).forEach(card => (card.style.minHeight = `${tallest}px`));
        rowY += tallest + 32;
      }
      frame.style.setProperty("--h", `${rowY - frame.offsetTop}px`);
    }
    const parts = [];
    for (const [a, as, b, bs, label, cls] of links) {
      const A = box(document.getElementById(a)), B = box(document.getElementById(b));
      const [x1, y1] = anchor(A, as), [x2, y2] = anchor(B, bs);
      const vert = as === "b";
      const d = vert
        ? `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`
        : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
      parts.push(`<path d="${d}" class="${cls || ""}"/>`);
      if (label) {
        const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const w = label.length * 6.4 + 10;
        parts.push(`<rect class="label-bg" x="${mx - w / 2}" y="${my - 18}" width="${w}" height="16" rx="4"/>`);
        parts.push(`<text x="${mx}" y="${my - 6}" text-anchor="middle">${label}</text>`);
      }
      parts.push(`<circle cx="${x2}" cy="${y2}" r="3.5" fill="var(--frame-line)"/>`);
    }
    wires.innerHTML = parts.join("");
  }
  window.canvasRedraw = drawWires;
  new ResizeObserver(drawWires).observe(world);
  world.querySelectorAll(".card").forEach((el) => new ResizeObserver(drawWires).observe(el));

  // ---- input ----
  const pointers = new Map();
  let pan = null, pinch = null;
  const interactive = "button, a, input, select, textarea, label, pre, summary, .log, .ledger-wrap, #ba-definition, .graph svg, .schem svg, [data-nopan]";

  viewport.addEventListener("pointerdown", (e) => {
    if (document.body.classList.contains("reading")) return;
    if (e.target.closest(interactive)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    viewport.setPointerCapture(e.pointerId);
    cancelAnimationFrame(anim);
    e.preventDefault();
    window.getSelection()?.removeAllRanges();
    if (pointers.size === 1) {
      pan = { x: e.clientX, y: e.clientY, cx: cam.x, cy: cam.y };
      viewport.classList.add("panning");
    } else if (pointers.size === 2) {
      const [p, q] = [...pointers.values()];
      pinch = { d: Math.hypot(p.x - q.x, p.y - q.y), s: cam.s };
      pan = null;
    }
  });
  viewport.addEventListener("pointermove", (e) => {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && pointers.size === 2) {
      const [p, q] = [...pointers.values()];
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      zoomAt((p.x + q.x) / 2, (p.y + q.y) / 2, (pinch.s * d / pinch.d) / cam.s);
    } else if (pan) {
      cam.x = pan.cx + (e.clientX - pan.x);
      cam.y = pan.cy + (e.clientY - pan.y);
      apply();
    }
  });
  const up = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (pointers.size === 0) { pan = null; viewport.classList.remove("panning"); }
  };
  // Text selection never starts from a drag on the canvas, only inside fields and code blocks.
  viewport.addEventListener("selectstart", (e) => {
    if (document.body.classList.contains("reading")) return;
    const el = e.target.nodeType === 1 ? e.target : e.target.parentElement;
    if (!el || !el.closest("input, textarea, pre")) e.preventDefault();
  });
  viewport.addEventListener("pointerup", up);
  viewport.addEventListener("pointercancel", up);

  viewport.addEventListener("wheel", (e) => {
    if (document.body.classList.contains("reading")) return;
    const scroller = e.target.closest(".log, .ledger-wrap, #ba-definition, .security-trace ol, pre");
    if (scroller && !e.ctrlKey && scroller.scrollHeight > scroller.clientHeight) return;
    e.preventDefault();
    cancelAnimationFrame(anim);
    // A trackpad pinch arrives as ctrl+wheel; a mouse wheel moves in large whole steps.
    const mouseWheel = e.deltaMode === 1 || (e.deltaX === 0 && Math.abs(e.deltaY) >= 50 && Number.isInteger(e.deltaY));
    if (e.ctrlKey || mouseWheel) {
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)));
    } else {
      cam.x -= e.deltaX; cam.y -= e.deltaY; apply();
    }
  }, { passive: false });

  document.getElementById("zoom-in").onclick = () => zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, 1.25);
  document.getElementById("zoom-out").onclick = () => zoomAt(viewport.clientWidth / 2, viewport.clientHeight / 2, 0.8);
  document.querySelectorAll("#jump button").forEach((b) => (b.onclick = () => { go(b.dataset.go); history.replaceState(null, "", b.dataset.go === "all" ? location.pathname : `#${b.dataset.go}`); }));

  // ---- reading view: the same cards in one column, for phones ----
  const modeBtn = document.getElementById("mode");
  function setReading(on) {
    document.body.classList.toggle("reading", on);
    if (on) document.body.classList.remove("far");  // overview summaries belong to the canvas only
    modeBtn.setAttribute("aria-pressed", String(on));
    modeBtn.textContent = on ? "Canvas view" : "Reading view";
    if (!on) { drawWires(); go("all", true); }
  }
  modeBtn.onclick = () => setReading(!document.body.classList.contains("reading"));

  // Canvas by default; reading view on narrow screens. The inline script after
  // <body> picks the mode before first paint, so there is no layout flash.
  window.addEventListener("load", () => {
    const reading = document.body.classList.contains("reading");
    setReading(reading);
    const initial = location.hash.slice(1);
    if (["r1", "r3", "r2", "r4"].includes(initial)) go(initial, true);
    else if (!reading) go("home", true);
    requestAnimationFrame(() => document.body.classList.remove("booting"));
    // Web fonts can change card heights after load; re-settle the layout once they arrive.
    let interacted = false;
    ["pointerdown", "wheel", "keydown"].forEach((t) => window.addEventListener(t, () => (interacted = true), { once: true, capture: true }));
    document.fonts && document.fonts.ready.then(() => {
      if (document.body.classList.contains("reading")) return;
      drawWires();
      if (interacted) return;  // never yank the camera away from where the visitor has already moved it
      const id = location.hash.slice(1);
      go(["r1", "r2", "r3", "r4"].includes(id) ? id : "home", true);
    });
  });
  // In-page links (#r1..#r4) would make the browser scroll the clipped viewport to the
  // target, shifting the whole canvas under the toolbar. Fly the camera instead.
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || document.body.classList.contains("reading")) return;
    const id = a.getAttribute("href").slice(1);
    if (!["r1", "r2", "r3", "r4"].includes(id)) return;
    e.preventDefault();
    history.replaceState(null, "", `#${id}`);
    go(id);
  });
  // Section summaries (shown when zoomed out) open their section.
  document.addEventListener("click", (e) => {
    const sum = e.target.closest && e.target.closest(".summary[data-go]");
    if (!sum || document.body.classList.contains("reading")) return;
    history.replaceState(null, "", `#${sum.dataset.go}`);
    go(sum.dataset.go);
  });
  // Keyboard focus moves the camera: a focused control is never left offscreen.
  world.addEventListener("focusin", (e) => {
    if (document.body.classList.contains("reading")) return;
    // The browser may already have scrolled the clipped viewport to the control; undo that first,
    // so the measurement below matches what the camera will show.
    viewport.scrollTop = 0; viewport.scrollLeft = 0;
    const r = e.target.getBoundingClientRect(), vw = viewport.clientWidth, vh = viewport.clientHeight;
    const visible = r.left >= 0 && r.right <= vw && r.top >= 72 && r.bottom <= vh;
    if (visible && !document.body.classList.contains("far")) return;
    if (e.target.closest(".summary")) return;  // the summary's own click handles navigation
    // Follow keyboard focus only. Moving the camera on a mouse press would slide the target
    // out from under the pointer and swallow the click.
    let keyboard = true;
    try { keyboard = e.target.matches(":focus-visible"); } catch { /* older browsers: assume keyboard */ }
    if (!keyboard) return;
    const card = e.target.closest(".card, .frame");
    if (!card) return;
    const region = card.classList.contains("frame") ? card.id : (card.id.match(/^r\d/) || [])[0];
    if (region) { go(region, true); }
    else if (card.id === "intro") { go("home", true); }
    // If the control is still outside after framing its section, center on the control itself.
    const r2 = e.target.getBoundingClientRect();
    if (r2.left < 0 || r2.right > vw || r2.top < 72 || r2.bottom > vh) {
      cam.x += vw / 2 - (r2.left + r2.width / 2);
      cam.y += (vh + 72) / 2 - (r2.top + r2.height / 2);
      apply();
    }
  });
  // The canvas never scrolls; the camera moves. Undo any scroll the browser applies.
  viewport.addEventListener("scroll", () => {
    if (document.body.classList.contains("reading")) return;
    if (viewport.scrollTop || viewport.scrollLeft) { viewport.scrollTop = 0; viewport.scrollLeft = 0; }
  });
  window.addEventListener("hashchange", () => {
    const id = location.hash.slice(1);
    if (["r1", "r3", "r2", "r4"].includes(id)) go(id);
  });
})();
