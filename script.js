(() => {
  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isFinePointer = window.matchMedia("(pointer: fine)").matches;

  // 1. Sticky nav scroll state + active link + mobile toggle
  const header = document.getElementById("top-nav");
  const navToggle = document.querySelector(".nav-toggle");
  const mobileNav = document.querySelector(".mobile-nav");
  const navLinks = Array.from(document.querySelectorAll(".nav-links a"));
  const sections = Array.from(document.querySelectorAll("main section[id]"));

  function updateHeader() {
    if (!header) return;
    header.classList.toggle("scrolled", window.scrollY > 18);

    const mid = window.scrollY + window.innerHeight * 0.32;
    let current = "";
    for (const sec of sections) {
      if (sec.offsetTop <= mid) current = sec.id;
    }
    for (const link of navLinks) {
      link.classList.toggle("active", link.getAttribute("href") === "#" + current);
    }
  }

  window.addEventListener("scroll", updateHeader, { passive: true });
  updateHeader();

  if (navToggle && mobileNav) {
    navToggle.addEventListener("click", () => {
      const open = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!open));
      mobileNav.classList.toggle("open", !open);
    });
    mobileNav.querySelectorAll("a").forEach((a) => {
      a.addEventListener("click", () => {
        navToggle.setAttribute("aria-expanded", "false");
        mobileNav.classList.remove("open");
      });
    });
  }

  // 2. Scroll reveal
  const revealEls = Array.from(document.querySelectorAll(".reveal"));
  if (prefersReduced || !("IntersectionObserver" in window)) {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -30px 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  // 3. Track pointer for hero hover glow and chip tooltips
  const mouse = { x: -999, y: -999 };
  window.addEventListener("mousemove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });

  function getRailX() {
    const wrapEl = document.querySelector(".wrap");
    const wrapLeft = wrapEl ? wrapEl.getBoundingClientRect().left : 120;
    return Math.max(26, Math.min(54, wrapLeft * 0.35));
  }

  const railBridge = {
    handoff: () => {},
    onReply: () => {},
    exitDocY: 0,
  };

  // 4. Hero Java compiler & interpreter circuit board
  const heroSection = document.getElementById("home");
  const heroCanvas = document.getElementById("hero-circuit");
  const chipTooltip = document.getElementById("chip-tooltip");
  if (heroCanvas && heroSection) {
    const ctx = heroCanvas.getContext("2d");
    let W = 0;
    let H = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nodes = [];
    let traces = [];
    let pulses = [];
    let exitPoint = null;
    let hoveredNode = null;
    let pinnedNode = null;
    let heroVisible = true;
    let heroRaf = 0;
    let lastHero = 0;

    function buildTrace(pts, from, to, color, exit = false) {
      let total = 0;
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        segs.push({ a: pts[i], b: pts[i + 1], len, start: total });
        total += len;
      }
      return { from, to, pts, segs, total, color, exit };
    }

    function buildCircuitLayout() {
      const mobile = W < 960;
      const ox = mobile ? 0.04 : 0.50;
      const spanX = mobile ? 0.92 : 0.46;
      const oy = mobile ? 0.08 : 0.12;
      const spanY = mobile ? 0.84 : 0.78;

      const pt = (u, v) => ({ x: Math.round((ox + u * spanX) * W), y: Math.round((oy + v * spanY) * H) });

      nodes = [
        { id: "source", label: "Main.java", sub: "source", desc: "Entry-point Java source file.", ...pt(0.04, 0.50), w: mobile ? 72 : 90, h: 40, accent: "copper" },
        { id: "lexer", label: "lexer", sub: "tokens", desc: "Splits source code into tokens.", ...pt(0.27, 0.18), w: mobile ? 66 : 86, h: 42, accent: "copper" },
        { id: "parser", label: "parser", sub: "AST", desc: "Builds a syntax tree from tokens.", ...pt(0.27, 0.76), w: mobile ? 68 : 86, h: 42, accent: "green" },
        { id: "javac", label: "javac", sub: "compile", desc: "Compiles Java source into bytecode.", ...pt(0.51, 0.45), w: mobile ? 72 : 94, h: 46, accent: "copper", big: true },
        { id: "bytecode", label: "bytecode", sub: ".class", desc: "Platform-neutral .class instructions.", ...pt(0.72, 0.14), w: mobile ? 70 : 90, h: 42, accent: "blue" },
        { id: "jvm", label: "JVM", sub: "runtime", desc: "Loads, verifies, and runs bytecode.", ...pt(0.74, 0.54), w: mobile ? 70 : 92, h: 46, accent: "green", big: true },
        { id: "interp", label: "interpreter", sub: "exec", desc: "Executes bytecode step by step.", ...pt(0.53, 0.88), w: mobile ? 82 : 96, h: 40, accent: "green" },
        { id: "jit", label: "JIT", sub: "hotspot", desc: "Compiles hot code paths to native code at runtime.", ...pt(0.96, 0.34), w: mobile ? 58 : 80, h: 42, accent: "copper" },
        { id: "output", label: "output", sub: "stdout", desc: "Final program output on stdout.", ...pt(0.95, 0.82), w: mobile ? 64 : 84, h: 40, accent: "green" },
      ];

      for (const n of nodes) {
        n.x = Math.max(n.w / 2 + 12, Math.min(W - n.w / 2 - 12, n.x));
        n.y = Math.max(n.h / 2 + 12, Math.min(H - n.h / 2 - 12, n.y));
        n.glow = 0;
      }

      const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

      function route(aId, bId, color, offsetA = 0, offsetB = 0) {
        const a = byId[aId];
        const b = byId[bId];
        const sx = a.x + (b.x >= a.x ? a.w / 2 : -a.w / 2);
        const sy = a.y + offsetA;
        const ex = b.x + (b.x >= a.x ? -b.w / 2 : b.w / 2);
        const ey = b.y + offsetB;
        const dx = ex - sx;
        const dy = ey - sy;
        const pts = [{ x: sx, y: sy }];

        if (Math.abs(dy) < 6) {
          pts.push({ x: ex, y: ey });
        } else {
          const midX = sx + dx * 0.48;
          const diag = Math.min(Math.abs(dy), Math.abs(dx) * 0.28, 28);
          const dirX = dx >= 0 ? 1 : -1;
          const dirY = dy >= 0 ? 1 : -1;
          pts.push({ x: midX - dirX * diag * 0.5, y: sy });
          pts.push({ x: midX + dirX * diag * 0.5, y: sy + dirY * diag });
          pts.push({ x: midX + dirX * diag * 0.5, y: ey });
          pts.push({ x: ex, y: ey });
        }

        return buildTrace(pts, aId, bId, color, false);
      }

      traces = [
        route("source", "lexer", "#8fafcb", -6, 0),
        route("source", "parser", "#c6d6e4", 6, 0),
        route("lexer", "javac", "#8fafcb", 4, -8),
        route("parser", "javac", "#c6d6e4", -4, 8),
        route("javac", "bytecode", "#6f8fab", -8, 4),
        route("javac", "jvm", "#c6d6e4", 6, -4),
        route("bytecode", "jvm", "#6f8fab", 6, -12),
        route("bytecode", "jit", "#8fafcb", -4, -4),
        route("jvm", "interp", "#c6d6e4", 10, -4),
        route("jvm", "jit", "#8fafcb", -6, 6),
        route("jvm", "output", "#c6d6e4", 6, -6),
        route("interp", "output", "#c6d6e4", 0, 8),
        route("jit", "output", "#8fafcb", 0, -10),
      ];

      exitPoint = null;
      if (!mobile) {
        const railX = getRailX();
        const busY = Math.round(H - 18);
        const interp = byId.interp;
        const output = byId.output;
        exitPoint = { x: railX, y: busY };

        const heroRect = heroCanvas.getBoundingClientRect();
        railBridge.exitDocY = heroRect.top + window.scrollY + busY;

        const interpBottom = interp.y + interp.h / 2;
        const turnA = Math.min(14, Math.max(6, busY - interpBottom - 6));
        traces.push(
          buildTrace(
            [
              { x: interp.x, y: interpBottom },
              { x: interp.x, y: busY - turnA },
              { x: interp.x - turnA, y: busY },
              { x: railX, y: busY },
            ],
            "interp",
            null,
            "#8fafcb",
            true
          )
        );

        const outBottom = output.y + output.h / 2;
        const busY2 = Math.round(H - 28);
        const turnB = Math.min(14, Math.max(6, busY2 - outBottom - 6));
        const joinX = Math.max(railX + 36, interp.x + 28);
        traces.push(
          buildTrace(
            [
              { x: output.x, y: outBottom },
              { x: output.x, y: busY2 - turnB },
              { x: output.x - turnB, y: busY2 },
              { x: joinX, y: busY2 },
              { x: joinX - 10, y: busY },
              { x: railX, y: busY },
            ],
            "output",
            null,
            "#8fafcb",
            true
          )
        );
      }

      pulses = traces.map((t, i) => ({
        trace: t,
        pos: (i * 0.23) % 1,
        speed: t.exit ? 0.13 + (i % 2) * 0.03 : 0.16 + (i % 4) * 0.045,
      }));
    }

    function showTooltip(node) {
      if (!chipTooltip || !node) return;
      chipTooltip.textContent = "";

      const head = document.createElement("div");
      head.className = "chip-tooltip-head";
      const name = document.createElement("span");
      name.className = "chip-tooltip-name";
      name.textContent = node.label;
      const sub = document.createElement("span");
      sub.className = "chip-tooltip-sub";
      sub.textContent = node.sub;
      head.append(name, sub);

      const desc = document.createElement("p");
      desc.className = "chip-tooltip-desc";
      desc.textContent = node.desc;

      chipTooltip.append(head, desc);

      const heroRect = heroSection.getBoundingClientRect();
      const canvasRect = heroCanvas.getBoundingClientRect();
      const cx = canvasRect.left - heroRect.left + node.x;
      const cy = canvasRect.top - heroRect.top + node.y;

      const clampedX = Math.max(124, Math.min(heroRect.width - 124, cx));
      const placeBelow = cy - node.h / 2 < 86;

      chipTooltip.style.left = clampedX + "px";
      chipTooltip.style.top = (placeBelow ? cy + node.h / 2 : cy - node.h / 2) + "px";
      chipTooltip.classList.toggle("is-below", placeBelow);
      chipTooltip.classList.add("is-open");
      chipTooltip.setAttribute("aria-hidden", "false");
    }

    function hideTooltip() {
      if (!chipTooltip) return;
      chipTooltip.classList.remove("is-open");
      chipTooltip.setAttribute("aria-hidden", "true");
    }

    function hitTestNode(clientX, clientY) {
      const rect = heroCanvas.getBoundingClientRect();
      const mx = clientX - rect.left;
      const my = clientY - rect.top;
      for (const n of nodes) {
        if (Math.abs(mx - n.x) <= n.w / 2 + 6 && Math.abs(my - n.y) <= n.h / 2 + 6) {
          return n;
        }
      }
      return null;
    }

    heroSection.addEventListener("mousemove", (e) => {
      if (e.target && e.target.closest("a, button")) {
        if (hoveredNode) {
          hoveredNode = null;
          heroSection.style.cursor = "";
          if (!pinnedNode) hideTooltip();
        }
        return;
      }
      const hit = hitTestNode(e.clientX, e.clientY);
      if (hit !== hoveredNode) {
        hoveredNode = hit;
        heroSection.style.cursor = hit ? "pointer" : "";
        if (!pinnedNode) {
          if (hit) showTooltip(hit);
          else hideTooltip();
        }
        if (prefersReduced) drawCircuit(0);
      }
    });

    heroSection.addEventListener("mouseleave", () => {
      hoveredNode = null;
      heroSection.style.cursor = "";
      if (!pinnedNode) hideTooltip();
      if (prefersReduced) drawCircuit(0);
    });

    heroSection.addEventListener("click", (e) => {
      if (e.target && e.target.closest("a, button")) return;
      const hit = hitTestNode(e.clientX, e.clientY);
      if (hit) {
        if (pinnedNode && pinnedNode.id === hit.id) {
          pinnedNode = null;
          hideTooltip();
        } else {
          pinnedNode = hit;
          showTooltip(hit);
        }
      } else if (pinnedNode) {
        pinnedNode = null;
        hideTooltip();
      }
      if (prefersReduced) drawCircuit(0);
    });

    railBridge.onReply = () => {
      if (!heroVisible) return;
      const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
      if (byId.interp) byId.interp.glow = Math.max(byId.interp.glow, 0.85);
      if (byId.output) byId.output.glow = Math.max(byId.output.glow, 0.65);
    };

    function resizeHero() {
      const rect = heroCanvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      heroCanvas.width = Math.round(W * dpr);
      heroCanvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      hoveredNode = null;
      pinnedNode = null;
      hideTooltip();
      buildCircuitLayout();
      drawCircuit(0);
    }

    function pointOnTrace(trace, u) {
      const dist = u * trace.total;
      for (const s of trace.segs) {
        if (dist <= s.start + s.len || s === trace.segs[trace.segs.length - 1]) {
          const t = s.len ? (dist - s.start) / s.len : 0;
          return {
            x: s.a.x + (s.b.x - s.a.x) * t,
            y: s.a.y + (s.b.y - s.a.y) * t,
          };
        }
      }
      return trace.pts[0];
    }

    function drawCircuit(dt) {
      ctx.clearRect(0, 0, W, H);
      const rect = heroCanvas.getBoundingClientRect();
      const mx = mouse.x - rect.left;
      const my = mouse.y - rect.top;

      for (const t of traces) {
        ctx.beginPath();
        ctx.moveTo(t.pts[0].x, t.pts[0].y);
        for (let i = 1; i < t.pts.length; i++) ctx.lineTo(t.pts[i].x, t.pts[i].y);
        ctx.strokeStyle = t.exit ? "rgba(143, 175, 203, 0.24)" : "rgba(166, 173, 169, 0.22)";
        ctx.lineWidth = 1.15;
        ctx.stroke();

        for (let i = 1; i < t.pts.length - 1; i++) {
          ctx.beginPath();
          ctx.arc(t.pts[i].x, t.pts[i].y, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = "#0b0d0c";
          ctx.fill();
          ctx.strokeStyle = "rgba(166, 173, 169, 0.36)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      if (exitPoint) {
        ctx.beginPath();
        ctx.arc(exitPoint.x, exitPoint.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = "#0b0d0c";
        ctx.fill();
        ctx.strokeStyle = "rgba(143, 175, 203, 0.7)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }

      const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
      for (const n of nodes) n.glow *= 0.93;

      for (const p of pulses) {
        if (!prefersReduced) {
          p.pos += p.speed * dt;
          if (p.pos >= 1) {
            p.pos -= 1;
            if (p.trace.exit && exitPoint) {
              railBridge.handoff(rect.top + window.scrollY + exitPoint.y);
            } else {
              const target = byId[p.trace.to];
              if (target) target.glow = 1;
            }
          }
        }
        const head = pointOnTrace(p.trace, p.pos);
        const tail = pointOnTrace(p.trace, Math.max(0, p.pos - 0.14));

        const grad = ctx.createLinearGradient(tail.x, tail.y, head.x, head.y);
        grad.addColorStop(0, "rgba(0,0,0,0)");
        grad.addColorStop(1, p.trace.color);
        ctx.beginPath();
        ctx.moveTo(tail.x, tail.y);
        ctx.lineTo(head.x, head.y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.2;
        ctx.stroke();

        const halo = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 13);
        halo.addColorStop(0, p.trace.color);
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.beginPath();
        ctx.arc(head.x, head.y, 13, 0, Math.PI * 2);
        ctx.fillStyle = halo;
        ctx.globalAlpha = 0.5;
        ctx.fill();
        ctx.globalAlpha = 1;

        ctx.beginPath();
        ctx.arc(head.x, head.y, 2.3, 0, Math.PI * 2);
        ctx.fillStyle = "#ffffff";
        ctx.fill();
      }

      const activeChip = pinnedNode || hoveredNode;
      for (const n of nodes) {
        const hoverDist = Math.hypot(mx - n.x, my - n.y);
        const hoverGlow = hoverDist < 95 ? 1 - hoverDist / 95 : 0;
        const isActive = activeChip && activeChip.id === n.id;
        const g = isActive ? 1 : Math.max(n.glow, hoverGlow);

        const x = n.x - n.w / 2;
        const y = n.y - n.h / 2;

        ctx.strokeStyle = "rgba(166, 173, 169, 0.35)";
        ctx.lineWidth = 1;
        const pinCount = n.big ? 5 : 4;
        for (let i = 0; i < pinCount; i++) {
          const px = x + ((i + 1) * n.w) / (pinCount + 1);
          ctx.beginPath();
          ctx.moveTo(px, y - 4);
          ctx.lineTo(px, y);
          ctx.moveTo(px, y + n.h);
          ctx.lineTo(px, y + n.h + 4);
          ctx.stroke();
        }

        const alpha = (0.4 + g * 0.55).toFixed(2);
        ctx.fillStyle = isActive ? "#141d26" : g > 0.15 ? "#101622" : "#0a0e14";
        ctx.strokeStyle =
          isActive
            ? "#8fafcb"
            : g > 0.15
            ? n.accent === "green"
              ? "rgba(198, 214, 228, " + alpha + ")"
              : n.accent === "blue"
              ? "rgba(122, 168, 232, " + alpha + ")"
              : "rgba(143, 175, 203, " + alpha + ")"
            : "rgba(60, 68, 64, 0.85)";
        ctx.lineWidth = isActive ? 1.5 : 1.1;
        ctx.beginPath();
        ctx.roundRect(x, y, n.w, n.h, 4);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x + 6, y + 6, 1.4, 0, Math.PI * 2);
        ctx.fillStyle =
          n.accent === "green" ? "#c6d6e4" : n.accent === "blue" ? "#6f8fab" : "#8fafcb";
        ctx.fill();

        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = "#e8edf5";
        ctx.font = '500 11.5px "IBM Plex Mono", monospace';
        ctx.fillText(n.label, n.x, n.y - 6);

        ctx.fillStyle = "#778296";
        ctx.font = '400 9.5px "IBM Plex Mono", monospace';
        ctx.fillText(n.sub, n.x, n.y + 9);
      }
    }

    function loopHero(now) {
      heroRaf = 0;
      if (!heroVisible || document.hidden || prefersReduced) return;
      const dt = Math.min((now - lastHero) / 1000, 0.05);
      lastHero = now;
      drawCircuit(dt);
      heroRaf = requestAnimationFrame(loopHero);
    }

    function syncHeroLoop() {
      if (heroVisible && !document.hidden && !prefersReduced) {
        if (!heroRaf) {
          lastHero = performance.now();
          heroRaf = requestAnimationFrame(loopHero);
        }
      } else if (heroRaf) {
        cancelAnimationFrame(heroRaf);
        heroRaf = 0;
      }
    }

    if ("IntersectionObserver" in window) {
      const heroIo = new IntersectionObserver(
        (entries) => {
          heroVisible = Boolean(entries[0] && entries[0].isIntersecting);
          syncHeroLoop();
        },
        { threshold: 0.01 }
      );
      heroIo.observe(heroSection);
    }

    document.addEventListener("visibilitychange", syncHeroLoop);
    resizeHero();
    window.addEventListener("resize", resizeHero);
    syncHeroLoop();
  }

  // 5. Left vertical circuit trace rail with board handoff and two-way signals (desktop)
  let redrawRail = () => {};
  const railCanvas = document.getElementById("rail-canvas");
  if (railCanvas) {
    const rctx = railCanvas.getContext("2d");
    let rW = 0;
    let rH = 0;
    let rDpr = 1;
    let railRaf = 0;
    let lastRail = 0;
    let lastDownAt = 0;
    const railPulses = [];
    const branchSparks = [];
    const nodeGlow = new WeakMap();

    function spawnDownPulse(docY) {
      if (rW < 960 || prefersReduced || document.hidden) return;
      const activeDown = railPulses.filter((p) => p.dir === 1).length;
      if (activeDown >= 4) return;
      lastDownAt = performance.now();
      railPulses.push({
        dir: 1,
        docY,
        speed: 195 + Math.random() * 45,
        hit: new WeakSet(),
        replied: false,
      });
    }

    function spawnReplyPulse(docY, branchLen) {
      if (rW < 960 || prefersReduced || document.hidden) return;
      const activeUp = railPulses.filter((p) => p.dir === -1).length;
      if (activeUp >= 4) return;
      railPulses.push({
        dir: -1,
        docY,
        speed: 170 + Math.random() * 35,
        branchLen,
        branchPos: 1,
      });
    }

    railBridge.handoff = (docY) => {
      spawnDownPulse(docY);
    };

    function resizeRail() {
      rW = window.innerWidth;
      rH = window.innerHeight;
      rDpr = Math.min(window.devicePixelRatio || 1, 2);
      railCanvas.width = Math.round(rW * rDpr);
      railCanvas.height = Math.round(rH * rDpr);
      rctx.setTransform(rDpr, 0, 0, rDpr, 0, 0);
    }

    function drawRail(dt = 0) {
      rctx.clearRect(0, 0, rW, rH);
      if (rW < 960) return;

      const wrapEl = document.querySelector(".wrap");
      const wrapLeft = wrapEl ? wrapEl.getBoundingClientRect().left : 120;
      const railX = getRailX();
      const scrollY = window.scrollY;
      const docH = document.body.scrollHeight;

      rctx.beginPath();
      rctx.moveTo(railX, 58);
      rctx.lineTo(railX, rH);
      rctx.strokeStyle = "rgba(166, 173, 169, 0.2)";
      rctx.lineWidth = 1;
      rctx.stroke();

      const maxScroll = Math.max(1, docH - rH);
      const progress = scrollY / maxScroll;
      const scrollTickY = 74 + progress * (rH - 110);

      rctx.beginPath();
      rctx.arc(railX, scrollTickY, 2.2, 0, Math.PI * 2);
      rctx.fillStyle = "rgba(143, 175, 203, 0.55)";
      rctx.fill();

      const targets = Array.from(document.querySelectorAll("[data-rail], [data-rail-sub]")).map((el) => {
        const rect = el.getBoundingClientRect();
        const isMain = el.hasAttribute("data-rail");
        const y = rect.top + (isMain ? 104 : 36);
        return {
          el,
          isMain,
          label: el.getAttribute("data-rail") || el.getAttribute("data-rail-sub") || "",
          y,
          docY: y + scrollY,
          branchLen: isMain ? 26 : 18,
        };
      });

      if (!prefersReduced && dt > 0) {
        const now = performance.now();
        const hasVisibleDown = railPulses.some((p) => {
          if (p.dir !== 1) return false;
          const vy = p.docY - scrollY;
          return vy >= 40 && vy <= rH;
        });
        if (!hasVisibleDown && now - lastDownAt > 1300) {
          const startDocY = scrollY > 120 ? scrollY + 58 : railBridge.exitDocY || scrollY + rH * 0.85;
          spawnDownPulse(startDocY);
        }

        const topLimit = Math.max(58, railBridge.exitDocY || 58);

        for (let i = railPulses.length - 1; i >= 0; i--) {
          const p = railPulses[i];
          if (p.dir === 1) {
            const prevDocY = p.docY;
            p.docY += p.speed * dt;

            for (const t of targets) {
              if (!p.hit.has(t.el) && prevDocY <= t.docY && p.docY >= t.docY) {
                p.hit.add(t.el);
                branchSparks.push({ el: t.el, docY: t.docY, branchLen: t.branchLen, pos: 0 });
                nodeGlow.set(t.el, 1);

                if (t.isMain && !p.replied && t.y >= 70 && t.y <= rH - 30) {
                  p.replied = true;
                  spawnReplyPulse(t.docY, t.branchLen);
                }
              }
            }

            if (p.docY > docH + 40) {
              railPulses.splice(i, 1);
            }
          } else {
            if (p.branchPos > 0) {
              p.branchPos = Math.max(0, p.branchPos - dt * 4.5);
            } else {
              p.docY -= p.speed * dt;
              if (p.docY <= topLimit) {
                railBridge.onReply();
                railPulses.splice(i, 1);
              }
            }
          }
        }

        for (let i = branchSparks.length - 1; i >= 0; i--) {
          branchSparks[i].pos += dt * 4.5;
          if (branchSparks[i].pos >= 1) branchSparks.splice(i, 1);
        }
      }

      targets.forEach((t) => {
        let g = nodeGlow.get(t.el) || 0;
        if (dt > 0 && g > 0.01) {
          g *= Math.pow(0.25, dt);
          nodeGlow.set(t.el, g);
        }

        if (t.y < 64 || t.y > rH - 20) return;

        const branchEnd = railX + t.branchLen;
        rctx.beginPath();
        rctx.moveTo(railX, t.y - 6);
        rctx.lineTo(railX + 6, t.y);
        rctx.lineTo(branchEnd, t.y);
        rctx.strokeStyle =
          g > 0.1
            ? "rgba(143, 175, 203, " + (0.45 + g * 0.5).toFixed(2) + ")"
            : t.isMain
            ? "rgba(143, 175, 203, 0.45)"
            : "rgba(166, 173, 169, 0.28)";
        rctx.lineWidth = 1;
        rctx.stroke();

        rctx.beginPath();
        rctx.arc(branchEnd, t.y, 2.3 + g * 0.9, 0, Math.PI * 2);
        rctx.fillStyle = g > 0.25 ? "rgba(220, 232, 242, " + (g * 0.9).toFixed(2) + ")" : "#0b0d0c";
        rctx.fill();
        rctx.strokeStyle = t.isMain || g > 0.15 ? "#8fafcb" : "rgba(166, 173, 169, 0.5)";
        rctx.stroke();

        if (wrapLeft > 130) {
          rctx.font = '400 10px "IBM Plex Mono", monospace';
          rctx.fillStyle =
            g > 0.15
              ? "rgba(220, 232, 242, " + (0.7 + g * 0.3).toFixed(2) + ")"
              : t.isMain
              ? "rgba(143, 175, 203, 0.85)"
              : "rgba(166, 173, 169, 0.55)";
          rctx.textAlign = "left";
          rctx.textBaseline = "middle";
          rctx.fillText(t.label, branchEnd + 7, t.y);
        }
      });

      for (const s of branchSparks) {
        const y = s.docY - scrollY;
        if (y < 60 || y > rH) continue;
        const x = railX + s.pos * s.branchLen;
        rctx.beginPath();
        rctx.arc(x, y, 2, 0, Math.PI * 2);
        rctx.fillStyle = "#8fafcb";
        rctx.fill();
      }

      for (const p of railPulses) {
        const y = p.docY - scrollY;
        if (y < 40 || y > rH + 40) continue;

        if (p.dir === 1) {
          const tailY = Math.max(58, y - 54);
          const grad = rctx.createLinearGradient(railX, tailY, railX, y);
          grad.addColorStop(0, "rgba(143, 175, 203, 0)");
          grad.addColorStop(1, "rgba(143, 175, 203, 0.92)");
          rctx.beginPath();
          rctx.moveTo(railX, tailY);
          rctx.lineTo(railX, y);
          rctx.strokeStyle = grad;
          rctx.lineWidth = 2.4;
          rctx.stroke();

          const halo = rctx.createRadialGradient(railX, y, 0, railX, y, 9);
          halo.addColorStop(0, "rgba(143, 175, 203, 0.65)");
          halo.addColorStop(1, "rgba(143, 175, 203, 0)");
          rctx.beginPath();
          rctx.arc(railX, y, 9, 0, Math.PI * 2);
          rctx.fillStyle = halo;
          rctx.fill();

          rctx.beginPath();
          rctx.arc(railX, y, 2.3, 0, Math.PI * 2);
          rctx.fillStyle = "#ffffff";
          rctx.fill();
        } else if (p.branchPos > 0) {
          const x = railX + p.branchPos * p.branchLen;
          rctx.beginPath();
          rctx.arc(x, y, 2, 0, Math.PI * 2);
          rctx.fillStyle = "#dce8f2";
          rctx.fill();
        } else {
          const tailY = Math.min(rH, y + 44);
          const grad = rctx.createLinearGradient(railX, tailY, railX, y);
          grad.addColorStop(0, "rgba(220, 232, 242, 0)");
          grad.addColorStop(1, "rgba(220, 232, 242, 0.8)");
          rctx.beginPath();
          rctx.moveTo(railX, tailY);
          rctx.lineTo(railX, y);
          rctx.strokeStyle = grad;
          rctx.lineWidth = 1.9;
          rctx.stroke();

          const halo = rctx.createRadialGradient(railX, y, 0, railX, y, 7.5);
          halo.addColorStop(0, "rgba(220, 232, 242, 0.5)");
          halo.addColorStop(1, "rgba(220, 232, 242, 0)");
          rctx.beginPath();
          rctx.arc(railX, y, 7.5, 0, Math.PI * 2);
          rctx.fillStyle = halo;
          rctx.fill();

          rctx.beginPath();
          rctx.arc(railX, y, 1.9, 0, Math.PI * 2);
          rctx.fillStyle = "#f0efeb";
          rctx.fill();
        }
      }
    }

    function loopRail(now) {
      railRaf = 0;
      if (document.hidden || prefersReduced || rW < 960) return;
      const dt = Math.min((now - lastRail) / 1000, 0.05);
      lastRail = now;
      drawRail(dt);
      railRaf = requestAnimationFrame(loopRail);
    }

    function syncRailLoop() {
      if (!document.hidden && !prefersReduced && rW >= 960) {
        if (!railRaf) {
          lastRail = performance.now();
          railRaf = requestAnimationFrame(loopRail);
        }
      } else if (railRaf) {
        cancelAnimationFrame(railRaf);
        railRaf = 0;
      }
    }

    resizeRail();
    drawRail(0);
    window.addEventListener("resize", () => {
      resizeRail();
      drawRail(0);
      syncRailLoop();
    });
    window.addEventListener("scroll", () => {
      if (prefersReduced || !railRaf) drawRail(0);
    }, { passive: true });
    document.addEventListener("visibilitychange", syncRailLoop);
    redrawRail = () => drawRail(0);
    syncRailLoop();
  }

  // 6. Dynamic GitHub projects + data-driven mini circuit schematics
  const GITHUB_USER = "shalinchristian";
  const CACHE_PREFIX = "gh_repo_v1:";
  const CACHE_TTL_MS = 30 * 60 * 1000;
  const RATE_LIMIT_KEY = "gh_api_rl_until";

  const LANG_COLORS = {
    java: "#c6d6e4",
    kotlin: "#c6d6e4",
    scala: "#c6d6e4",
    "c#": "#8fafcb",
    python: "#8fafcb",
    "jupyter notebook": "#8fafcb",
    rust: "#8fafcb",
    php: "#6f8fab",
    javascript: "#6f8fab",
    typescript: "#6f8fab",
    go: "#6f8fab",
  };

  function pickAccent(lang, name) {
    const key = String(lang || "").toLowerCase();
    if (LANG_COLORS[key]) return LANG_COLORS[key];
    const palette = ["#c6d6e4", "#8fafcb", "#6f8fab"];
    let hash = 0;
    const s = String(name || "repo");
    for (let i = 0; i < s.length; i++) hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
    return palette[hash % palette.length];
  }

  function shortLabel(str, maxLen) {
    const clean = String(str || "").trim();
    if (clean.length <= maxLen) return clean;
    return clean.slice(0, maxLen - 1) + "…";
  }

  function ecosystemHint(lang, textBlob) {
    const l = String(lang || "").toLowerCase();
    const blob = String(textBlob || "").toLowerCase();
    if (l === "java") return blob.includes("spring") ? { label: "Spring", sub: "JVM" } : { label: "Java", sub: "JVM" };
    if (l === "c#") return blob.includes("asp.net") || blob.includes("mvc") ? { label: "ASP.NET", sub: "C#" } : { label: "C#", sub: ".NET" };
    if (l === "tsql" || l === "plpgsql") return { label: "SQL", sub: "store" };
    if (l === "php") return { label: "PHP", sub: "server" };
    if (l === "python") return blob.includes("pandas") || blob.includes("eda") || blob.includes("analytics") ? { label: "Python", sub: "pandas" } : { label: "Python", sub: "runtime" };
    if (l === "jupyter notebook") return { label: "Notebook", sub: "EDA" };
    if (l === "javascript") return blob.includes("react") ? { label: "React", sub: "JS" } : { label: "JS", sub: "client" };
    if (l === "typescript") return blob.includes("react") ? { label: "React", sub: "TS" } : { label: "TS", sub: "typed" };
    if (l === "dockerfile") return { label: "Docker", sub: "build" };
    if (l === "html") return { label: "HTML", sub: "markup" };
    if (l === "css" || l === "scss") return { label: "CSS", sub: "style" };
    if (l === "go") return { label: "Go", sub: "binary" };
    if (l === "rust") return { label: "Rust", sub: "LLVM" };
    if (l === "c++") return { label: "C++", sub: "native" };
    return { label: shortLabel(lang || "Core", 9), sub: "module" };
  }

  function detectStackExtras(topics, description, existingLabels) {
    const extras = [];
    const seen = new Set(existingLabels.map((s) => s.toLowerCase()));
    const blob = ((topics || []).join(" ") + " " + (description || "")).toLowerCase();

    const candidates = [
      { test: "postgres", label: "Postgres", sub: "DB" },
      { test: "mysql", label: "MySQL", sub: "DB" },
      { test: "mongodb", label: "MongoDB", sub: "NoSQL" },
      { test: "sql server", label: "SQL Srv", sub: "DB" },
      { test: "redis", label: "Redis", sub: "cache" },
      { test: "spring", label: "Spring", sub: "API" },
      { test: "react", label: "React", sub: "UI" },
      { test: "power bi", label: "PowerBI", sub: "dash" },
      { test: "excel", label: "Excel", sub: "data" },
      { test: "docker", label: "Docker", sub: "deploy" },
    ];

    for (const topic of topics || []) {
      const t = shortLabel(topic, 9);
      if (t && !seen.has(t.toLowerCase()) && extras.length < 2) {
        seen.add(t.toLowerCase());
        extras.push({ label: t, sub: "topic", share: 0.22 });
      }
    }

    for (const c of candidates) {
      if (blob.includes(c.test) && !seen.has(c.label.toLowerCase())) {
        seen.add(c.label.toLowerCase());
        extras.push({ label: c.label, sub: c.sub, share: 0.24 });
      }
    }
    return extras;
  }

  function buildDynamicSchematic(repo, isFeatured) {
    const blob = ((repo.topics || []).join(" ") + " " + (repo.description || "")).toLowerCase();
    let entries = [];

    if (repo.languageBytes && typeof repo.languageBytes === "object") {
      const pairs = Object.entries(repo.languageBytes)
        .filter(([, bytes]) => typeof bytes === "number" && bytes > 0)
        .sort((a, b) => b[1] - a[1]);
      const total = pairs.reduce((acc, [, b]) => acc + b, 0);
      if (total > 0) {
        entries = pairs.map(([lang, bytes]) => ({
          lang,
          share: bytes / total,
          exactPct:
            pairs.length > 1
              ? (bytes / total) * 100 < 1
                ? "<1"
                : String(Math.min(99, Math.round((bytes / total) * 100)))
              : "100",
        }));
      }
    }

    if (entries.length === 0 && Array.isArray(repo.languages) && repo.languages.length > 0) {
      const weights = repo.languages.map((_, idx) => Math.pow(0.58, idx));
      const sum = weights.reduce((a, b) => a + b, 0);
      entries = repo.languages.map((lang, idx) => ({
        lang,
        share: weights[idx] / sum,
        exactPct: null,
      }));
    }

    if (entries.length === 0 && (repo.primaryLanguage || repo.language || repo.fallbackLang)) {
      const primary = repo.primaryLanguage || repo.language || repo.fallbackLang;
      entries = [{ lang: primary, share: 0.65, exactPct: null }];
    }

    const primaryLang = entries[0] ? entries[0].lang : repo.fallbackLang || "";
    const color = pickAccent(primaryLang, repo.name);

    const maxNodes = isFeatured ? 5 : 3;
    const rawNodes = [];
    const usedLabels = new Set();

    for (const entry of entries) {
      if (rawNodes.length >= (isFeatured ? 3 : 2)) break;
      const hint = ecosystemHint(entry.lang, blob);
      if (usedLabels.has(hint.label.toLowerCase())) continue;
      usedLabels.add(hint.label.toLowerCase());
      rawNodes.push({
        label: hint.label,
        sub: entry.exactPct != null ? entry.exactPct + "%" : hint.sub,
        share: entry.share,
      });
    }

    const extras = detectStackExtras(repo.topics, repo.description, Array.from(usedLabels));
    for (const ex of extras) {
      if (rawNodes.length >= maxNodes) break;
      usedLabels.add(ex.label.toLowerCase());
      rawNodes.push(ex);
    }

    if (rawNodes.length < maxNodes && repo.homepage) {
      rawNodes.push({ label: "Live", sub: "deploy", share: 0.25 });
    }

    const fallbacks = [
      { label: "src", sub: "input", share: 0.25 },
      { label: "core", sub: "logic", share: 0.4 },
      { label: "out", sub: "build", share: 0.25 },
    ];
    for (const fb of fallbacks) {
      if (rawNodes.length >= (isFeatured ? 4 : 3)) break;
      if (!usedLabels.has(fb.label)) {
        rawNodes.push(fb);
      }
    }

    const count = rawNodes.length;
    let layout;
    let edges;
    if (count >= 5) {
      layout = [
        { x: 0.14, y: 0.5 },
        { x: 0.39, y: 0.28 },
        { x: 0.39, y: 0.72 },
        { x: 0.65, y: 0.5 },
        { x: 0.87, y: 0.5 },
      ];
      edges = [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 3],
        [3, 4],
      ];
    } else if (count === 4) {
      layout = [
        { x: 0.16, y: 0.5 },
        { x: 0.48, y: 0.3 },
        { x: 0.48, y: 0.72 },
        { x: 0.83, y: 0.5 },
      ];
      edges = [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 3],
      ];
    } else {
      layout = [
        { x: 0.18, y: 0.5 },
        { x: 0.5, y: 0.5 },
        { x: 0.82, y: 0.5 },
      ];
      edges = [
        [0, 1],
        [1, 2],
      ];
    }

    const nodes = layout.map((pos, i) => ({
      x: pos.x,
      y: pos.y,
      label: rawNodes[i].label,
      sub: rawNodes[i].sub,
      share: Math.max(0.12, Math.min(1, rawNodes[i].share || 0.3)),
    }));

    const weightedEdges = edges.map(([a, b]) => {
      const share = Math.max(nodes[a].share, nodes[b].share);
      return { from: a, to: b, rate: 0.22 + share * 0.34 };
    });

    return { nodes, edges: weightedEdges, color };
  }

  let projCanvasItems = [];

  function drawProjectCanvas(item, dt) {
    const { canvas, ctx, cfg } = item;
    if (!cfg || !ctx) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "rgba(166, 173, 169, 0.08)";
    for (let gx = 16; gx < w; gx += 22) {
      for (let gy = 16; gy < h; gy += 22) {
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    const targetBoost = item.hovered ? 2.5 : 1.0;
    item.boost += (targetBoost - item.boost) * Math.min(1, dt * 8 || 0.2);

    cfg.edges.forEach((edge, idx) => {
      const a = cfg.nodes[edge.from];
      const b = cfg.nodes[edge.to];
      const ax = a.x * w;
      const ay = a.y * h;
      const bx = b.x * w;
      const by = b.y * h;
      const mx = (ax + bx) * 0.5;

      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(mx, ay);
      ctx.lineTo(mx, by);
      ctx.lineTo(bx, by);
      ctx.strokeStyle = item.hovered ? "rgba(166, 173, 169, 0.4)" : "rgba(166, 173, 169, 0.24)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      if (!prefersReduced) {
        item.edgePhase[idx] = (item.edgePhase[idx] + dt * edge.rate * item.boost) % 1;
      }
      const u = item.edgePhase[idx];
      let px;
      let py;
      if (u < 0.35) {
        const k = u / 0.35;
        px = ax + (mx - ax) * k;
        py = ay;
      } else if (u < 0.65) {
        const k = (u - 0.35) / 0.3;
        px = mx;
        py = ay + (by - ay) * k;
      } else {
        const k = (u - 0.65) / 0.35;
        px = mx + (bx - mx) * k;
        py = by;
      }

      ctx.beginPath();
      ctx.arc(px, py, item.hovered ? 3 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = cfg.color;
      ctx.fill();
    });

    const baseBw = w > 420 ? 70 : 56;
    const baseBh = w > 420 ? 36 : 30;
    cfg.nodes.forEach((n) => {
      const scale = 0.9 + Math.min(n.share, 0.85) * 0.28;
      const bw = Math.round(baseBw * scale);
      const bh = Math.round(baseBh * (0.94 + Math.min(n.share, 0.85) * 0.16));
      const nx = n.x * w - bw / 2;
      const ny = n.y * h - bh / 2;
      ctx.fillStyle = "#121615";
      ctx.strokeStyle = n.share >= 0.45 ? cfg.color : "rgba(60, 68, 64, 0.9)";
      ctx.lineWidth = n.share >= 0.45 ? 1.2 : 1;
      ctx.beginPath();
      ctx.roundRect(nx, ny, bw, bh, 4);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#e6ecf5";
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText(n.label, n.x * w, n.y * h - 5);
      ctx.fillStyle = "#858c88";
      ctx.font = '400 8.5px "IBM Plex Mono", monospace';
      ctx.fillText(n.sub, n.x * w, n.y * h + 7);
    });
  }

  let projRaf = 0;
  let lastProj = 0;
  let projObserver = null;

  function loopProjects(now) {
    projRaf = 0;
    if (document.hidden || prefersReduced) return;
    const anyVisible = projCanvasItems.some((item) => item.visible);
    if (!anyVisible) return;
    const dt = Math.min((now - lastProj) / 1000, 0.05);
    lastProj = now;
    projCanvasItems.forEach((item) => {
      if (item.visible) drawProjectCanvas(item, dt);
    });
    projRaf = requestAnimationFrame(loopProjects);
  }

  function syncProjectsLoop() {
    const anyVisible = projCanvasItems.some((item) => item.visible);
    if (!document.hidden && !prefersReduced && anyVisible) {
      if (!projRaf) {
        lastProj = performance.now();
        projRaf = requestAnimationFrame(loopProjects);
      }
    } else if (projRaf) {
      cancelAnimationFrame(projRaf);
      projRaf = 0;
    }
  }

  document.addEventListener("visibilitychange", syncProjectsLoop);

  function initProjectCanvases(repoList) {
    if (projObserver) projObserver.disconnect();
    const cards = Array.from(document.querySelectorAll("#projects-grid .project-card"));
    const byCard = new Map();

    projCanvasItems = cards
      .map((card, idx) => {
        const canvas = card.querySelector(".project-canvas");
        if (!canvas) return null;
        const isFeatured = card.classList.contains("project-featured");
        const repo =
          repoList && repoList[idx]
            ? repoList[idx]
            : {
                name: (card.querySelector(".project-title")?.textContent || "").trim(),
                description: (card.querySelector(".body-copy")?.textContent || "").trim(),
                fallbackLang: canvas.getAttribute("data-lang") || "",
                homepage: card.querySelector(".live-link")?.getAttribute("href") || null,
                topics: [],
              };
        const cfg = buildDynamicSchematic(repo, isFeatured);
        const item = {
          card,
          canvas,
          ctx: canvas.getContext("2d"),
          cfg,
          edgePhase: cfg.edges.map((_, i) => (i * 0.27 + Math.random() * 0.3) % 1),
          hovered: false,
          boost: 1.0,
          visible: !("IntersectionObserver" in window),
        };
        card.addEventListener("mouseenter", () => {
          item.hovered = true;
        });
        card.addEventListener("mouseleave", () => {
          item.hovered = false;
        });
        byCard.set(card, item);
        return item;
      })
      .filter(Boolean);

    projCanvasItems.forEach((item) => drawProjectCanvas(item, 0));

    if ("IntersectionObserver" in window && projCanvasItems.length > 0) {
      projObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const item = byCard.get(entry.target);
            if (item) item.visible = entry.isIntersecting;
          }
          syncProjectsLoop();
        },
        { threshold: 0.01 }
      );
      projCanvasItems.forEach((item) => projObserver.observe(item.card));
    }

    syncProjectsLoop();
  }

  initProjectCanvases(null);

  function readSessionCache(key) {
    try {
      const raw = sessionStorage.getItem(key);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.exp > Date.now()) return parsed.val;
      sessionStorage.removeItem(key);
    } catch (_) {}
    return null;
  }

  function writeSessionCache(key, val, ttlMs) {
    try {
      sessionStorage.setItem(key, JSON.stringify({ val, exp: Date.now() + ttlMs }));
    } catch (_) {}
  }

  function normalizePinnedRepos(raw) {
    if (!raw) return [];
    const list = Array.isArray(raw)
      ? raw
      : Array.isArray(raw.data)
      ? raw.data
      : Array.isArray(raw.pins)
      ? raw.pins
      : [];
    return list
      .map((item) => ({
        id: item.id || item.repo || item.name,
        name: item.repo || item.name,
        description: item.description || item.desc || "",
        language: item.language || item.primaryLanguage || item.primary_language || "",
        languages: Array.isArray(item.languages) ? item.languages : [],
        topics: Array.isArray(item.topics) ? item.topics : Array.isArray(item.tags) ? item.tags : [],
        link: item.link || item.url || item.html_url,
        homepage: (item.homepage || item.home || "").trim() || null,
      }))
      .filter((r) => r.name && r.link);
  }

  function parseOwnerRepo(urlStr) {
    try {
      const parts = new URL(urlStr).pathname.split("/").filter(Boolean);
      return parts.length < 2 ? null : parts.slice(0, 2).join("/");
    } catch (_) {
      return null;
    }
  }

  async function fetchWithTimeout(url, timeoutMs, signal) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const onAbort = () => ctrl.abort();
    if (signal) signal.addEventListener("abort", onAbort, { once: true });
    try {
      return await fetch(url, { signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
      if (signal) signal.removeEventListener("abort", onAbort);
    }
  }

  async function enrichReposWithGitHub(repos, signal) {
    const rlUntil = readSessionCache(RATE_LIMIT_KEY);
    let rateLimited = Boolean(rlUntil && rlUntil > Date.now());

    const results = [];
    for (const repo of repos) {
      const ownerRepo = parseOwnerRepo(repo.link);
      if (!ownerRepo) {
        results.push(repo);
        continue;
      }

      const cached = readSessionCache(CACHE_PREFIX + ownerRepo);
      if (cached) {
        results.push({
          ...repo,
          homepage: cached.homepage || repo.homepage || null,
          primaryLanguage: cached.primaryLanguage || repo.language || (repo.languages[0] || ""),
          topics: cached.topics && cached.topics.length ? cached.topics : repo.topics,
          languageBytes: cached.languageBytes || null,
        });
        continue;
      }

      if (rateLimited) {
        results.push({
          ...repo,
          primaryLanguage: repo.language || (repo.languages[0] || ""),
          languageBytes: null,
        });
        continue;
      }

      try {
        const metaRes = await fetchWithTimeout(
          "https://api.github.com/repos/" + ownerRepo,
          5000,
          signal
        );
        if (metaRes.status === 403 || metaRes.status === 429) {
          rateLimited = true;
          writeSessionCache(RATE_LIMIT_KEY, Date.now() + 10 * 60 * 1000, 10 * 60 * 1000);
          results.push({
            ...repo,
            primaryLanguage: repo.language || (repo.languages[0] || ""),
            languageBytes: null,
          });
          continue;
        }

        let homepage = repo.homepage;
        let primaryLanguage = repo.language || (repo.languages[0] || "");
        let topics = repo.topics;
        let languageBytes = null;

        if (metaRes.ok) {
          const meta = await metaRes.json();
          homepage = (meta.homepage || "").trim() || homepage || null;
          if (meta.language) primaryLanguage = meta.language;
          if (Array.isArray(meta.topics) && meta.topics.length) topics = meta.topics;

          const langRes = await fetchWithTimeout(
            "https://api.github.com/repos/" + ownerRepo + "/languages",
            5000,
            signal
          );
          if (langRes.status === 403 || langRes.status === 429) {
            rateLimited = true;
            writeSessionCache(RATE_LIMIT_KEY, Date.now() + 10 * 60 * 1000, 10 * 60 * 1000);
          } else if (langRes.ok) {
            languageBytes = await langRes.json();
          }
        }

        writeSessionCache(
          CACHE_PREFIX + ownerRepo,
          { homepage, primaryLanguage, topics, languageBytes },
          CACHE_TTL_MS
        );

        results.push({
          ...repo,
          homepage,
          primaryLanguage,
          topics,
          languageBytes,
        });
      } catch (err) {
        if (err && err.name === "AbortError" && signal && signal.aborted) throw err;
        results.push({
          ...repo,
          primaryLanguage: repo.language || (repo.languages[0] || ""),
          languageBytes: null,
        });
      }
    }
    return results;
  }

  function renderProjectCards(repos) {
    const grid = document.getElementById("projects-grid");
    if (!grid) return;
    grid.innerHTML = "";

    repos.forEach((repo, idx) => {
      const isFeatured = idx === 0;
      const article = document.createElement("article");
      article.className = isFeatured
        ? "project-card project-featured reveal is-visible"
        : "project-card reveal is-visible";

      if (isFeatured) {
        article.setAttribute("data-rail-sub", "U1 " + repo.name.toLowerCase().slice(0, 12));
      } else if (idx === 1 && repos.length > 1) {
        article.setAttribute(
          "data-rail-sub",
          repos.length > 2 ? "U2..U" + repos.length : "U2"
        );
      }

      const visual = document.createElement("div");
      visual.className = isFeatured ? "project-visual" : "project-visual project-visual-sm";
      const canvas = document.createElement("canvas");
      canvas.className = "project-canvas";
      canvas.setAttribute("data-project", repo.name.toLowerCase());
      canvas.setAttribute("aria-hidden", "true");
      visual.appendChild(canvas);

      const content = document.createElement("div");
      content.className = "project-content";

      const titleRow = document.createElement("div");
      titleRow.className = "project-title-row";
      const h3 = document.createElement("h3");
      h3.className = "project-title";
      h3.textContent = repo.name;
      titleRow.appendChild(h3);

      if (repo.language) {
        const langBadge = document.createElement("span");
        langBadge.className = "project-language";
        langBadge.textContent = repo.language;
        titleRow.appendChild(langBadge);
      }
      content.appendChild(titleRow);

      const desc = document.createElement("p");
      desc.className = "body-copy";
      desc.textContent = repo.description || "Project details coming soon.";
      content.appendChild(desc);

      const links = document.createElement("div");
      links.className = "project-links";

      const repoLink = document.createElement("a");
      repoLink.href = repo.link;
      repoLink.target = "_blank";
      repoLink.rel = "noreferrer";
      repoLink.className = "pill-link";
      repoLink.appendChild(document.createTextNode("REPOSITORY "));
      const arrow = document.createElement("span");
      arrow.className = "arrow-right";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent = "→";
      repoLink.appendChild(arrow);
      links.appendChild(repoLink);

      if (repo.homepage) {
        const liveLink = document.createElement("a");
        liveLink.href = repo.homepage;
        liveLink.target = "_blank";
        liveLink.rel = "noreferrer";
        liveLink.className = "live-link";
        const dot = document.createElement("span");
        dot.className = "live-dot";
        dot.setAttribute("aria-hidden", "true");
        liveLink.appendChild(dot);
        liveLink.appendChild(document.createTextNode("LIVE SITE"));
        links.appendChild(liveLink);
      }

      content.appendChild(links);
      article.appendChild(visual);
      article.appendChild(content);
      grid.appendChild(article);
    });

    initProjectCanvases(repos);
    redrawRail();
  }

  async function loadLiveProjects() {
    const statusEl = document.getElementById("projects-status");
    const endpoints = [
      "https://api.kremilly.com/github?user=" + GITHUB_USER,
      "https://gh-pinned-repos.egoist.dev/?username=" + GITHUB_USER,
    ];

    if (statusEl) {
      statusEl.textContent = "Loading pinned repositories...";
      statusEl.hidden = false;
    }

    const ctrl = new AbortController();
    let pinned = null;

    for (const url of endpoints) {
      try {
        const res = await fetchWithTimeout(url, 6000, ctrl.signal);
        if (!res.ok) continue;
        const normalized = normalizePinnedRepos(await res.json());
        if (normalized.length > 0) {
          pinned = normalized;
          break;
        }
      } catch (err) {
        if (err && err.name === "AbortError" && ctrl.signal.aborted) return;
      }
    }

    if (!pinned) {
      if (statusEl) {
        statusEl.textContent =
          "I couldn't load the pinned repositories right now. Please check that your GitHub pins are public and try again.";
        statusEl.hidden = false;
      }
      return;
    }

    const enriched = await enrichReposWithGitHub(pinned, ctrl.signal);
    if (statusEl) {
      statusEl.hidden = true;
      statusEl.textContent = "";
    }
    renderProjectCards(enriched);
  }

  loadLiveProjects();

  // 7. Original Compiler & JVM Telemetry Glyphs (replaces pixel-art robots)
  const glyphEls = Array.from(document.querySelectorAll(".compiler-glyph"));
  const glyphItems = glyphEls.map((canvas) => ({
    canvas,
    ctx: canvas.getContext("2d"),
    type: canvas.getAttribute("data-glyph"),
    w: Number(canvas.getAttribute("width")) || 64,
    h: Number(canvas.getAttribute("height")) || 24,
  }));

  function setupGlyphCanvas(item) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (item.canvas.width !== item.w * dpr || item.canvas.height !== item.h * dpr) {
      item.canvas.width = item.w * dpr;
      item.canvas.height = item.h * dpr;
    }
    item.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    item.ctx.clearRect(0, 0, item.w, item.h);
  }

  function drawGlyph(item, t) {
    const { ctx, type, w, h } = item;
    if (!ctx) return;
    setupGlyphCanvas(item);

    if (type === "bytecode") {
      // 4-cell JVM bytecode shift-register strip (0xCA FE BA BE)
      const bytes = ["CA", "FE", "BA", "BE"];
      const active = Math.floor(t * 1.4) % bytes.length;
      const cellW = 14;
      const gap = 3;
      const startX = 2;
      for (let i = 0; i < bytes.length; i++) {
        const x = startX + i * (cellW + gap);
        const isOn = i === active;
        ctx.fillStyle = isOn ? "rgba(143, 175, 203, 0.16)" : "#121615";
        ctx.strokeStyle = isOn ? "#8fafcb" : "rgba(60, 68, 64, 0.85)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(x, 3, cellW, h - 6, 3);
        ctx.fill();
        ctx.stroke();

        ctx.font = '500 7.5px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isOn ? "#f0efeb" : "#858c88";
        ctx.fillText(bytes[i], x + cellW / 2, h / 2 + 0.5);
      }
      return;
    }

    if (type === "tokens") {
      // Lexer token stream sliding gently along a PCB trace
      const tokens = ["{ }", "=>", "<T>", ";"];
      const cy = h / 2;
      ctx.beginPath();
      ctx.moveTo(4, cy);
      ctx.lineTo(w - 4, cy);
      ctx.strokeStyle = "rgba(166, 173, 169, 0.22)";
      ctx.lineWidth = 1;
      ctx.stroke();

      const activeIdx = Math.floor(t * 1.2) % tokens.length;
      const step = (w - 16) / tokens.length;
      tokens.forEach((tok, i) => {
        const cx = 8 + step * i + step / 2;
        const isLit = i === activeIdx;
        const bw = 24;
        const bh = 15;
        ctx.fillStyle = isLit ? "rgba(198, 214, 228, 0.15)" : "#121615";
        ctx.strokeStyle = isLit ? "#c6d6e4" : "rgba(60, 68, 64, 0.85)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 3);
        ctx.fill();
        ctx.stroke();

        ctx.font = '500 8px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isLit ? "#c6d6e4" : "#a6ada9";
        ctx.fillText(tok, cx, cy + 0.5);
      });
      return;
    }

    if (type === "ast") {
      // Minimal AST tree with animated traversal pulse
      const root = { x: w / 2, y: 6 };
      const leaves = [
        { x: 14, y: h - 6 },
        { x: w / 2, y: h - 6 },
        { x: w - 14, y: h - 6 },
      ];
      const activeLeaf = Math.floor(t * 1.3) % leaves.length;
      const phase = (t * 1.3) % 1;

      leaves.forEach((lf, i) => {
        ctx.beginPath();
        ctx.moveTo(root.x, root.y);
        ctx.lineTo(lf.x, lf.y);
        ctx.strokeStyle = i === activeLeaf ? "rgba(143, 175, 203, 0.65)" : "rgba(166, 173, 169, 0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();
      });

      const target = leaves[activeLeaf];
      const px = root.x + (target.x - root.x) * phase;
      const py = root.y + (target.y - root.y) * phase;
      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = "#8fafcb";
      ctx.fill();

      [root, ...leaves].forEach((pt, idx) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, idx === 0 ? 3.2 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = "#121615";
        ctx.fill();
        ctx.strokeStyle = idx === 0 ? "#c6d6e4" : idx - 1 === activeLeaf ? "#8fafcb" : "#6f7672";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      });
      return;
    }

    if (type === "stack") {
      // JVM call-stack / heap frame monitor bars
      const frames = [
        { w: 0.86, color: "#c6d6e4" },
        { w: 0.64, color: "#6f8fab" },
        { w: 0.48, color: "#8fafcb" },
        { w: 0.34, color: "#a6ada9" },
      ];
      const activeCount = 2 + (Math.floor(t * 1.1) % 3);
      const barH = 3.5;
      const gap = 2.5;
      frames.forEach((f, i) => {
        const y = h - 4 - (i + 1) * (barH + gap) + gap;
        const visible = i < activeCount;
        ctx.fillStyle = visible ? f.color : "rgba(60, 68, 64, 0.35)";
        ctx.globalAlpha = visible ? 0.88 : 0.4;
        ctx.beginPath();
        ctx.roundRect(4, y, (w - 8) * f.w, barH, 1.5);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      return;
    }

    if (type === "steam") {
      // Minimalist geometric Java coffee cup with gentle rising steam wisps (no mascot/robot)
      const cx = w / 2 - 2;
      const cupTop = h - 14;
      const cupH = 12;
      const cupW = 16;

      // Saucer
      ctx.beginPath();
      ctx.moveTo(cx - cupW / 2 - 3, h - 1.5);
      ctx.lineTo(cx + cupW / 2 + 3, h - 1.5);
      ctx.strokeStyle = "rgba(166, 173, 169, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Cup body
      ctx.fillStyle = "#121615";
      ctx.strokeStyle = "rgba(166, 173, 169, 0.7)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(cx - cupW / 2, cupTop, cupW, cupH, [1, 1, 5, 5]);
      ctx.fill();
      ctx.stroke();

      // Handle
      ctx.beginPath();
      ctx.arc(cx + cupW / 2 + 1, cupTop + cupH / 2 - 0.5, 3.5, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();

      // 3 subtle steam wisps
      for (let i = 0; i < 3; i++) {
        const sx = cx - 4 + i * 4;
        const drift = Math.sin(t * 2.2 + i * 1.6) * 1.6;
        const rise = ((t * 0.55 + i * 0.33) % 1);
        const alpha = Math.sin(rise * Math.PI) * 0.75;
        ctx.beginPath();
        ctx.moveTo(sx, cupTop - 2);
        ctx.quadraticCurveTo(sx + drift, cupTop - 7, sx - drift * 0.6, cupTop - 13);
        ctx.strokeStyle = i === 1 ? "rgba(143, 175, 203, " + alpha.toFixed(2) + ")" : "rgba(166, 173, 169, " + alpha.toFixed(2) + ")";
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    }
  }

  let glyphRaf = 0;

  function loopGlyphs(now) {
    glyphRaf = 0;
    if (document.hidden || prefersReduced) return;
    if (!glyphItems.some((item) => item.visible)) return;
    const t = now / 1000;
    glyphItems.forEach((item) => {
      if (item.visible) drawGlyph(item, t);
    });
    glyphRaf = requestAnimationFrame(loopGlyphs);
  }

  function syncGlyphsLoop() {
    const anyVisible = glyphItems.some((item) => item.visible);
    if (!document.hidden && !prefersReduced && anyVisible) {
      if (!glyphRaf) glyphRaf = requestAnimationFrame(loopGlyphs);
    } else if (glyphRaf) {
      cancelAnimationFrame(glyphRaf);
      glyphRaf = 0;
    }
  }

  glyphItems.forEach((item) => {
    item.visible = !("IntersectionObserver" in window);
    drawGlyph(item, 0.4);
  });

  if (!prefersReduced && glyphItems.length > 0) {
    if ("IntersectionObserver" in window) {
      const byCanvas = new Map(glyphItems.map((item) => [item.canvas, item]));
      const glyphObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const item = byCanvas.get(entry.target);
            if (item) item.visible = entry.isIntersecting;
          }
          syncGlyphsLoop();
        },
        { threshold: 0.01 }
      );
      glyphItems.forEach((item) => glyphObserver.observe(item.canvas));
    }
    document.addEventListener("visibilitychange", syncGlyphsLoop);
    syncGlyphsLoop();
  }
})();
