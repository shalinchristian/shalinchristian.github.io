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
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && navToggle.getAttribute("aria-expanded") === "true") {
        navToggle.setAttribute("aria-expanded", "false");
        mobileNav.classList.remove("open");
        navToggle.focus();
      }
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
    const vw = window.innerWidth;
    if (vw <= 640) return 11;
    if (vw < 960) return 18;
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
    const staticCanvas = document.createElement("canvas");
    const sctx = staticCanvas.getContext("2d");

    const PALETTE = {
      bg: "#050606",
      surf: "#0a0c0c",
      surfHi: "#111414",
      ink: "#f0efeb",
      muted: "#a6ada9",
      accent: "#3aa0ff",
      reply: "#a8d4ff",
    };

    let W = 0;
    let H = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let isMobile = false;

    let nodes = [];
    let nodeMap = {};
    let traces = [];
    let traceMap = {};
    let stubs = [];
    let exitPoint = null;

    let activePulses = [];
    let ambientPulses = [];
    let scheduled = [];
    let runCount = 0;
    let boardTime = 0;

    let hoveredNode = null;
    let pinnedNode = null;
    let heroVisible = true;
    let heroRaf = 0;
    let lastHero = 0;

    function buildTrace(id, pts, opts) {
      let total = 0;
      const segs = [];
      for (let i = 0; i < pts.length - 1; i++) {
        const dx = pts[i + 1].x - pts[i].x;
        const dy = pts[i + 1].y - pts[i].y;
        const len = Math.hypot(dx, dy);
        if (len < 0.5) continue;
        segs.push({ a: pts[i], b: pts[i + 1], dx, dy, len, start: total });
        total += len;
      }
      return {
        id,
        from: opts.from,
        to: opts.to,
        pts,
        segs,
        total,
        layer: opts.layer || "front",
        exit: Boolean(opts.exit),
        glow: 0,
      };
    }

    function pinPoint(node, side, offset = 0) {
      if (side === "right") return { x: node.x + node.w / 2, y: node.y + offset };
      if (side === "left") return { x: node.x - node.w / 2, y: node.y + offset };
      if (side === "top") return { x: node.x + offset, y: node.y - node.h / 2 };
      return { x: node.x + offset, y: node.y + node.h / 2 };
    }

    function pushUnique(arr, p) {
      const last = arr[arr.length - 1];
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.5) {
        arr.push({ x: Math.round(p.x * 2) / 2, y: Math.round(p.y * 2) / 2 });
      }
    }

    // Orthogonal + exact 45-degree PCB router between chip pins
    function routePCB(id, fromId, fromSide, fromOff, toId, toSide, toOff, opts = {}) {
      const a = nodeMap[fromId];
      const b = nodeMap[toId];
      const start = pinPoint(a, fromSide, fromOff);
      const end = pinPoint(b, toSide, toOff);
      const lead = opts.lead || (isMobile ? 8 : 13);

      const dirVec = {
        right: { x: 1, y: 0 },
        left: { x: -1, y: 0 },
        top: { x: 0, y: -1 },
        bottom: { x: 0, y: 1 },
      };

      const p1 = {
        x: start.x + dirVec[fromSide].x * lead,
        y: start.y + dirVec[fromSide].y * lead,
      };
      const p2 = {
        x: end.x + dirVec[toSide].x * lead,
        y: end.y + dirVec[toSide].y * lead,
      };

      const pts = [];
      pushUnique(pts, start);
      pushUnique(pts, p1);

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const adx = Math.abs(dx);
      const ady = Math.abs(dy);
      const sx = dx >= 0 ? 1 : -1;
      const sy = dy >= 0 ? 1 : -1;

      if (adx < 2 || ady < 2) {
        pushUnique(pts, p2);
      } else if (opts.viaPoint) {
        // Explicit waypoint with 45-deg chamfers
        const vp = opts.viaPoint;
        const d1x = vp.x - p1.x;
        const d1y = vp.y - p1.y;
        const c1 = Math.min(Math.abs(d1x), Math.abs(d1y), 14);
        if (c1 > 2) {
          pushUnique(pts, { x: vp.x - Math.sign(d1x) * c1, y: p1.y });
          pushUnique(pts, { x: vp.x, y: p1.y + Math.sign(d1y) * c1 });
        }
        pushUnique(pts, vp);
        const d2x = p2.x - vp.x;
        const d2y = p2.y - vp.y;
        const c2 = Math.min(Math.abs(d2x), Math.abs(d2y), 14);
        if (c2 > 2) {
          pushUnique(pts, { x: vp.x, y: p2.y - Math.sign(d2y) * c2 });
          pushUnique(pts, { x: vp.x + Math.sign(d2x) * c2, y: p2.y });
        }
        pushUnique(pts, p2);
      } else if (fromSide === "bottom" && toSide === "top" || fromSide === "top" && toSide === "bottom") {
        // Vertical primary, 45-deg jog in the middle
        const diag = Math.min(adx, ady * 0.55);
        const midY = p1.y + (dy - sy * diag) * (opts.split || 0.5);
        pushUnique(pts, { x: p1.x, y: midY });
        pushUnique(pts, { x: p1.x + sx * diag, y: midY + sy * diag });
        pushUnique(pts, { x: p2.x, y: p2.y });
      } else if (fromSide === "bottom" && (toSide === "right" || toSide === "left")) {
        // Drop down then 45-deg into horizontal
        const diag = Math.min(adx, ady, isMobile ? 16 : 24);
        pushUnique(pts, { x: p1.x, y: p2.y - sy * diag });
        pushUnique(pts, { x: p1.x + sx * diag, y: p2.y });
        pushUnique(pts, p2);
      } else if ((fromSide === "right" || fromSide === "left") && (toSide === "top" || toSide === "bottom")) {
        // Run horizontally then 45-deg into vertical
        const diag = Math.min(adx, ady, isMobile ? 16 : 24);
        pushUnique(pts, { x: p2.x - sx * diag, y: p1.y });
        pushUnique(pts, { x: p2.x, y: p1.y + sy * diag });
        pushUnique(pts, p2);
      } else {
        // Horizontal primary, 45-deg jog
        const diag = Math.min(ady, adx * 0.55);
        const midX = p1.x + (dx - sx * diag) * (opts.split || 0.48);
        pushUnique(pts, { x: midX, y: p1.y });
        pushUnique(pts, { x: midX + sx * diag, y: p1.y + sy * diag });
        pushUnique(pts, { x: p2.x, y: p2.y });
      }

      pushUnique(pts, end);
      return buildTrace(id, pts, { from: fromId, to: toId, layer: opts.layer || "front" });
    }

    function buildCircuitLayout() {
      isMobile = W <= 640;
      const isTablet = W > 640 && W < 960;

      const ox = isMobile ? 0.055 : isTablet ? 0.485 : 0.495;
      const spanX = isMobile ? 0.905 : isTablet ? 0.485 : 0.475;
      const oy = isMobile ? 0.47 : isTablet ? 0.12 : 0.11;
      const spanY = isMobile ? 0.465 : isTablet ? 0.76 : 0.78;

      const pt = (u, v) => ({
        x: Math.round((ox + u * spanX) * W),
        y: Math.round((oy + v * spanY) * H),
      });

      const defs = [
        { id: "source", ref: "U1", label: "Main.java", sub: "source", desc: "Entry-point Java source file.", u: isMobile ? 0.09 : 0.06, v: 0.23, w: isMobile ? 62 : isTablet ? 74 : 92, h: isMobile ? 30 : isTablet ? 36 : 42 },
        { id: "lexer", ref: "U2", label: "lexer", sub: "tokens", desc: "Splits source code into tokens.", u: isMobile ? 0.34 : 0.28, v: 0.15, w: isMobile ? 50 : isTablet ? 66 : 84, h: isMobile ? 30 : isTablet ? 36 : 42 },
        { id: "parser", ref: "U3", label: "parser", sub: "AST", desc: "Builds a syntax tree from tokens.", u: isMobile ? 0.31 : 0.28, v: 0.60, w: isMobile ? 52 : isTablet ? 66 : 84, h: isMobile ? 30 : isTablet ? 36 : 42 },
        { id: "javac", ref: "U4", label: "javac", sub: "compile", desc: "Compiles Java source into bytecode.", u: isMobile ? 0.54 : 0.51, v: 0.39, w: isMobile ? 58 : isTablet ? 76 : 96, h: isMobile ? 34 : isTablet ? 40 : 48, big: true },
        { id: "bytecode", ref: "U5", label: "bytecode", sub: ".class", desc: "Platform-neutral .class instructions.", u: isMobile ? 0.76 : 0.72, v: 0.15, w: isMobile ? 58 : isTablet ? 72 : 90, h: isMobile ? 30 : isTablet ? 36 : 42 },
        { id: "jvm", ref: "U6", label: "JVM", sub: "runtime", desc: "Loads, verifies, and runs bytecode.", u: isMobile ? 0.75 : 0.73, v: 0.51, w: isMobile ? 54 : isTablet ? 74 : 94, h: isMobile ? 34 : isTablet ? 40 : 48, big: true },
        { id: "interp", ref: "U7", label: "interpreter", sub: "exec", desc: "Executes bytecode step by step.", u: isMobile ? 0.48 : 0.51, v: 0.85, w: isMobile ? 68 : isTablet ? 78 : 98, h: isMobile ? 30 : isTablet ? 36 : 42 },
        { id: "jit", ref: "U8", label: "JIT", sub: "hotspot", desc: "Compiles hot code paths to native code at runtime.", u: isMobile ? 0.94 : 0.94, v: 0.31, w: isMobile ? 42 : isTablet ? 60 : 78, h: isMobile ? 30 : isTablet ? 36 : 42 },
        { id: "output", ref: "U9", label: "output", sub: "stdout", desc: "Final program output on stdout.", u: isMobile ? 0.90 : 0.92, v: 0.83, w: isMobile ? 54 : isTablet ? 68 : 86, h: isMobile ? 30 : isTablet ? 36 : 42 },
      ];

      nodes = defs.map((d) => {
        const pos = pt(d.u, d.v);
        const padLeft = isMobile ? 22 : isTablet ? 12 : 14;
        const padRight = isMobile ? 8 : 14;
        const padY = isMobile ? 8 : 14;
        return {
          ...d,
          x: Math.max(d.w / 2 + padLeft, Math.min(W - d.w / 2 - padRight, pos.x)),
          y: Math.max(d.h / 2 + padY, Math.min(H - d.h / 2 - padY, pos.y)),
          glow: 0,
          replyGlow: 0,
          processing: 0,
          procDuration: 0.3,
          procPhase: 0,
        };
      });

      // Keep the board clear of the hero headline on laptop widths
      if (!isMobile) {
        const title = document.querySelector(".hero-title");
        const canvasRect = heroCanvas.getBoundingClientRect();
        let textRight = -Infinity;
        let textTop = Infinity;
        let textBottom = -Infinity;
        if (title) {
          const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
          let textNode;
          while ((textNode = walker.nextNode())) {
            const range = document.createRange();
            range.selectNodeContents(textNode);
            for (const rect of range.getClientRects()) {
              if (rect.width < 1) continue;
              textRight = Math.max(textRight, rect.right - canvasRect.left);
              textTop = Math.min(textTop, rect.top - canvasRect.top);
              textBottom = Math.max(textBottom, rect.bottom - canvasRect.top);
            }
          }
        }
        const nearTitle = nodes.filter((n) => n.y + n.h / 2 > textTop - 4 && n.y - n.h / 2 < textBottom + 4);
        if (nearTitle.length > 0 && textRight > -Infinity) {
          const gap = 20;
          const edgePad = 8;
          let leftMost = Math.min(...nearTitle.map((n) => n.x - n.w / 2));
          const minLeft = textRight + gap;
          if (leftMost < minLeft) {
            const rightMost = Math.max(...nodes.map((n) => n.x + n.w / 2));
            const shift = Math.min(minLeft - leftMost, Math.max(0, W - edgePad - rightMost));
            for (const n of nodes) n.x += shift;
            leftMost += shift;
            if (leftMost < minLeft) {
              // Not enough room to slide, so squeeze the board toward the right edge
              const anchor = W - edgePad;
              const scale = (anchor - minLeft) / (anchor - leftMost);
              for (const n of nodes) {
                const left = n.x - n.w / 2;
                n.x = anchor - (anchor - left) * scale + n.w / 2;
              }
            }
          }
        }
      }

      nodeMap = Object.fromEntries(nodes.map((n) => [n.id, n]));

      // Front-layer story traces + back-layer secondary PCB traces
      traces = [
        // Main compile & run pipeline (front copper layer)
        routePCB("source->lexer", "source", "right", -4, "lexer", "left", 0, { split: 0.5 }),
        routePCB("lexer->parser", "lexer", "bottom", 0, "parser", "top", 0, { split: 0.5 }),
        routePCB("parser->javac", "parser", "right", -4, "javac", "left", 8, { split: 0.45 }),
        routePCB("javac->bytecode", "javac", "right", -10, "bytecode", "left", 4, { split: 0.5 }),
        routePCB("bytecode->jvm", "bytecode", "bottom", 0, "jvm", "top", 0, { split: 0.5 }),
        routePCB("jvm->interp", "jvm", "bottom", -12, "interp", "right", -4, { split: 0.5 }),
        routePCB("jvm->jit", "jvm", "right", -8, "jit", "left", 4, { split: 0.5 }),
        routePCB("interp->output", "interp", "right", 4, "output", "left", 4, { split: 0.5 }),
        routePCB("jit->output", "jit", "bottom", 0, "output", "top", 4, { split: 0.5 }),

        // Secondary back-layer copper traces (dimmer, ambient hardware lines)
        routePCB("bg:source->parser", "source", "bottom", 6, "parser", "left", -4, { layer: "back", lead: 10 }),
        routePCB("bg:lexer->javac", "lexer", "right", 6, "javac", "top", -10, { layer: "back", lead: 10 }),
        routePCB("bg:bytecode->jit", "bytecode", "right", 0, "jit", "top", 0, { layer: "back", lead: 10 }),
        routePCB("bg:jvm->output", "jvm", "bottom", 14, "output", "left", -8, { layer: "back", lead: 10 }),
      ];

      // Exit bus traces down to the left vertical rail (all viewports)
      const railX = getRailX();
      const busY = Math.round(H - (isMobile ? 10 : 18));
      const interp = nodeMap.interp;
      const output = nodeMap.output;
      exitPoint = { x: railX, y: busY };

      const heroRect = heroCanvas.getBoundingClientRect();
      railBridge.exitDocY = heroRect.top + window.scrollY + busY;

      const interpBottom = interp.y + interp.h / 2;
      const turnA = Math.min(isMobile ? 8 : 16, Math.max(4, busY - interpBottom - 4));
      traces.push(
        buildTrace(
          "exit:interp",
          [
            { x: interp.x - 6, y: interpBottom },
            { x: interp.x - 6, y: busY - turnA },
            { x: interp.x - 6 - turnA, y: busY },
            { x: railX, y: busY },
          ],
          { from: "interp", to: null, layer: "front", exit: true }
        )
      );

      const outBottom = output.y + output.h / 2;
      const busY2 = Math.round(H - (isMobile ? 16 : 30));
      const turnB = Math.min(isMobile ? 8 : 16, Math.max(4, busY2 - outBottom - 4));
      const joinX = Math.max(railX + 28, interp.x + (isMobile ? 16 : 30));
      traces.push(
        buildTrace(
          "exit:output",
          [
            { x: output.x, y: outBottom },
            { x: output.x, y: busY2 - turnB },
            { x: output.x - turnB, y: busY2 },
            { x: joinX, y: busY2 },
            { x: joinX - (isMobile ? 6 : 12), y: busY },
            { x: railX, y: busY },
          ],
          { from: "output", to: null, layer: "front", exit: true }
        )
      );

      traceMap = Object.fromEntries(traces.map((t) => [t.id, t]));

      // Short dead-end PCB fan-out stubs with via tips for hardware realism
      stubs = [];
      const stubSpecs = [
        { id: "source", side: "top", off: -16, dx: 0, dy: -16, diagX: -8, diagY: -8 },
        { id: "source", side: "top", off: 12, dx: 0, dy: -12, diagX: 6, diagY: -6 },
        { id: "lexer", side: "top", off: 14, dx: 0, dy: -14, diagX: 8, diagY: -8 },
        { id: "parser", side: "bottom", off: -12, dx: 0, dy: 14, diagX: -8, diagY: 8 },
        { id: "javac", side: "top", off: 14, dx: 0, dy: -15, diagX: 8, diagY: -8 },
        { id: "javac", side: "bottom", off: -14, dx: 0, dy: 16, diagX: -8, diagY: 8 },
        { id: "bytecode", side: "top", off: -14, dx: 0, dy: -12, diagX: -7, diagY: -7 },
        { id: "jvm", side: "left", off: 10, dx: -14, dy: 0, diagX: -8, diagY: 8 },
        { id: "jit", side: "right", off: -6, dx: 10, dy: 0, diagX: 6, diagY: -6 },
        { id: "interp", side: "left", off: 6, dx: -16, dy: 0, diagX: -8, diagY: 8 },
        { id: "output", side: "right", off: 6, dx: 10, dy: 0, diagX: 6, diagY: 6 },
      ];
      const stubScale = isMobile ? 0.58 : isTablet ? 0.8 : 1;
      for (const s of stubSpecs) {
        const n = nodeMap[s.id];
        if (!n) continue;
        const p0 = pinPoint(n, s.side, s.off * stubScale);
        const p1 = { x: p0.x + s.dx * stubScale, y: p0.y + s.dy * stubScale };
        const p2 = { x: p1.x + s.diagX * stubScale, y: p1.y + s.diagY * stubScale };
        if (p2.x > 6 && p2.x < W - 6 && p2.y > 6 && p2.y < H - 6) {
          stubs.push([p0, p1, p2]);
        }
      }

      // Open edge-bleed traces off top/right/bottom edges
      const lexTop = pinPoint(nodeMap.lexer, "top", -10);
      const bcTop = pinPoint(nodeMap.bytecode, "top", 8);
      const bcRight = pinPoint(nodeMap.bytecode, "right", -4);
      const jitRight = pinPoint(nodeMap.jit, "right", 4);
      const outRight = pinPoint(nodeMap.output, "right", -4);
      const outBot = pinPoint(nodeMap.output, "bottom", 12);

      if (!isMobile) {
        traces.push(
          buildTrace("bleed:lexer-top", [lexTop, { x: lexTop.x, y: lexTop.y - 36 }, { x: lexTop.x - 24, y: lexTop.y - 60 }, { x: lexTop.x - 24, y: -6 }], { from: "lexer", to: "edge", layer: "back" }),
          buildTrace("bleed:bc-top", [bcTop, { x: bcTop.x, y: -6 }], { from: "bytecode", to: "edge", layer: "back" }),
          buildTrace("bleed:bc-right", [bcRight, { x: bcRight.x + 28, y: bcRight.y }, { x: bcRight.x + 48, y: bcRight.y - 20 }, { x: W + 8, y: bcRight.y - 20 }], { from: "bytecode", to: "edge", layer: "back" }),
          buildTrace("bleed:jit-right", [jitRight, { x: W + 8, y: jitRight.y }], { from: "jit", to: "edge", layer: "back" }),
          buildTrace("bleed:out-right", [outRight, { x: W + 8, y: outRight.y }], { from: "output", to: "edge", layer: "back" }),
          buildTrace("bleed:out-bot", [outBot, { x: outBot.x, y: H + 8 }], { from: "output", to: "edge", layer: "back" })
        );
      } else {
        // Subtle right-edge & upper-right bleed traces tying the board into the hero copy area
        traces.push(
          buildTrace("bleed:bc-top-m", [bcTop, { x: bcTop.x, y: Math.round(H * 0.28) }, { x: Math.min(W - 18, bcTop.x + 36), y: Math.round(H * 0.22) }, { x: Math.min(W - 18, bcTop.x + 36), y: -6 }], { from: "bytecode", to: "edge", layer: "back" }),
          buildTrace("bleed:jit-right-m", [jitRight, { x: W + 8, y: jitRight.y }], { from: "jit", to: "edge", layer: "back" }),
          buildTrace("bleed:out-right-m", [outRight, { x: W + 8, y: outRight.y }], { from: "output", to: "edge", layer: "back" })
        );
      }

      renderStaticBoard();
      resetSimulation();
    }

    // Cache the static PCB layer (two quiet copper layers, vias, stubs, chip pins)
    function renderStaticBoard() {
      staticCanvas.width = Math.round(W * dpr);
      staticCanvas.height = Math.round(H * dpr);
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      sctx.clearRect(0, 0, W, H);

      // 1. Back copper layer traces (very dim, thin neutral)
      for (const t of traces) {
        if (t.layer !== "back") continue;
        sctx.beginPath();
        sctx.moveTo(t.pts[0].x, t.pts[0].y);
        for (let i = 1; i < t.pts.length; i++) sctx.lineTo(t.pts[i].x, t.pts[i].y);
        sctx.strokeStyle = "rgba(166, 173, 169, 0.065)";
        sctx.lineWidth = 0.85;
        sctx.lineJoin = "round";
        sctx.stroke();
      }

      // 2. Dead-end fan-out stubs + small via rings
      for (const pts of stubs) {
        sctx.beginPath();
        sctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) sctx.lineTo(pts[i].x, pts[i].y);
        sctx.strokeStyle = "rgba(166, 173, 169, 0.08)";
        sctx.lineWidth = 0.85;
        sctx.stroke();

        const tip = pts[pts.length - 1];
        sctx.beginPath();
        sctx.arc(tip.x, tip.y, 1.6, 0, Math.PI * 2);
        sctx.fillStyle = PALETTE.bg;
        sctx.fill();
        sctx.strokeStyle = "rgba(166, 173, 169, 0.16)";
        sctx.lineWidth = 0.8;
        sctx.stroke();
      }

      // 3. Front copper layer traces (low-contrast dark hardware)
      for (const t of traces) {
        if (t.layer !== "front") continue;
        sctx.beginPath();
        sctx.moveTo(t.pts[0].x, t.pts[0].y);
        for (let i = 1; i < t.pts.length; i++) sctx.lineTo(t.pts[i].x, t.pts[i].y);
        sctx.strokeStyle = t.exit ? "rgba(166, 173, 169, 0.11)" : "rgba(166, 173, 169, 0.135)";
        sctx.lineWidth = 1;
        sctx.lineJoin = "round";
        sctx.stroke();

        // Subtle bend vias where segments have breathing room
        let lastVia = t.pts[0];
        for (let i = 1; i < t.pts.length - 1; i++) {
          const p = t.pts[i];
          const dPrev = Math.hypot(p.x - lastVia.x, p.y - lastVia.y);
          const dEnd = Math.hypot(p.x - t.pts[t.pts.length - 1].x, p.y - t.pts[t.pts.length - 1].y);
          if (dPrev < 22 || dEnd < 18) continue;
          lastVia = p;
          sctx.beginPath();
          sctx.arc(p.x, p.y, 1.5, 0, Math.PI * 2);
          sctx.fillStyle = PALETTE.bg;
          sctx.fill();
          sctx.strokeStyle = "rgba(166, 173, 169, 0.18)";
          sctx.lineWidth = 0.8;
          sctx.stroke();
        }

        // Small pin pads
        const padPts = t.exit ? [t.pts[0]] : [t.pts[0], t.pts[t.pts.length - 1]];
        for (const p of padPts) {
          sctx.beginPath();
          sctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
          sctx.fillStyle = "rgba(166, 173, 169, 0.22)";
          sctx.fill();
        }
      }

      // Rail exit handoff via
      if (exitPoint) {
        sctx.beginPath();
        sctx.arc(exitPoint.x, exitPoint.y, isMobile ? 2.2 : 2.8, 0, Math.PI * 2);
        sctx.fillStyle = PALETTE.bg;
        sctx.fill();
        sctx.strokeStyle = "rgba(58, 160, 255, 0.36)";
        sctx.lineWidth = 1;
        sctx.stroke();
      }

      // 4. Static IC pins
      for (const n of nodes) {
        const x = n.x - n.w / 2;
        const y = n.y - n.h / 2;

        sctx.strokeStyle = "rgba(166, 173, 169, 0.13)";
        sctx.lineWidth = 0.85;
        const topPins = n.big ? 6 : 4;
        for (let i = 0; i < topPins; i++) {
          const px = x + ((i + 1) * n.w) / (topPins + 1);
          sctx.beginPath();
          sctx.moveTo(px, y - 3.2);
          sctx.lineTo(px, y);
          sctx.moveTo(px, y + n.h);
          sctx.lineTo(px, y + n.h + 3.2);
          sctx.stroke();
        }
        const sidePins = n.big ? 3 : 2;
        for (let i = 0; i < sidePins; i++) {
          const py = y + ((i + 1) * n.h) / (sidePins + 1);
          sctx.beginPath();
          sctx.moveTo(x - 3.2, py);
          sctx.lineTo(x, py);
          sctx.moveTo(x + n.w, py);
          sctx.lineTo(x + n.w + 3.2, py);
          sctx.stroke();
        }
      }
    }

    // Geometry helpers along a trace polyline
    function pointOnTrace(trace, u) {
      const clamped = Math.max(0, Math.min(1, u));
      const dist = clamped * trace.total;
      for (let i = 0; i < trace.segs.length; i++) {
        const s = trace.segs[i];
        if (dist <= s.start + s.len || i === trace.segs.length - 1) {
          const t = s.len ? (dist - s.start) / s.len : 0;
          return {
            x: s.a.x + s.dx * t,
            y: s.a.y + s.dy * t,
            nx: s.len ? -s.dy / s.len : 0,
            ny: s.len ? s.dx / s.len : -1,
          };
        }
      }
      const p0 = trace.pts[0];
      return { x: p0.x, y: p0.y, nx: 0, ny: -1 };
    }

    function sliceTrace(trace, u0, u1) {
      const a = Math.max(0, Math.min(1, u0)) * trace.total;
      const b = Math.max(0, Math.min(1, u1)) * trace.total;
      if (b <= a) return [];
      const out = [];
      for (let i = 0; i < trace.segs.length; i++) {
        const s = trace.segs[i];
        const segEnd = s.start + s.len;
        if (segEnd < a) continue;
        if (s.start > b) break;
        const t0 = s.len ? Math.max(0, (a - s.start) / s.len) : 0;
        const t1 = s.len ? Math.min(1, (b - s.start) / s.len) : 1;
        if (out.length === 0) {
          out.push({ x: s.a.x + s.dx * t0, y: s.a.y + s.dy * t0 });
        }
        out.push({ x: s.a.x + s.dx * t1, y: s.a.y + s.dy * t1 });
      }
      return out;
    }

    // Pipeline story engine
    function schedule(delay, fn) {
      scheduled.push({ delay, fn });
    }

    function triggerChip(chipId, duration, onDone, intensity = 1) {
      const chip = nodeMap[chipId];
      if (!chip) {
        if (onDone) onDone();
        return;
      }
      chip.glow = Math.max(chip.glow, Math.min(1.2, intensity));
      chip.processing = duration;
      chip.procDuration = duration;
      chip.procPhase = 0;
      if (onDone) schedule(duration, onDone);
    }

    function emitPulse(traceId, opts = {}) {
      const trace = traceMap[traceId];
      if (!trace) return;
      const pxSpeed = opts.pxSpeed || (isMobile ? 74 : 96);
      const speed = pxSpeed / Math.max(trace.total, 60);
      activePulses.push({
        trace,
        pos: 0,
        speed: Math.max(0.16, Math.min(0.72, speed)),
        color: opts.color || PALETTE.accent,
        intensity: opts.intensity || 0.85,
        tailLen: opts.tailLen || 0.15,
        onArrive: opts.onArrive || null,
      });
    }

    function startPipelineRun() {
      runCount += 1;
      let branchesDone = 0;
      function finishBranch() {
        branchesDone += 1;
        if (branchesDone === 2) {
          schedule(3.6, startPipelineRun);
        }
      }

      // Main.java -> lexer -> parser -> javac -> bytecode -> JVM -> interpreter / JIT -> output
      triggerChip("source", 0.34, () => {
        emitPulse("source->lexer", {
          onArrive: () => {
            triggerChip("lexer", 0.34, () => {
              emitPulse("lexer->parser", {
                onArrive: () => {
                  triggerChip("parser", 0.36, () => {
                    emitPulse("parser->javac", {
                      onArrive: () => {
                        triggerChip("javac", 0.42, () => {
                          emitPulse("javac->bytecode", {
                            color: PALETTE.reply,
                            onArrive: () => {
                              triggerChip("bytecode", 0.32, () => {
                                emitPulse("bytecode->jvm", {
                                  onArrive: () => {
                                    triggerChip("jvm", 0.44, () => {
                                      // Interpreter path
                                      emitPulse("jvm->interp", {
                                        onArrive: () => {
                                          triggerChip("interp", 0.34, () => {
                                            emitPulse("interp->output", {
                                              onArrive: () => {
                                                triggerChip("output", 0.36, () => {
                                                  if (traceMap["exit:output"]) {
                                                    emitPulse("exit:output", {
                                                      pxSpeed: 105,
                                                      tailLen: 0.12,
                                                      intensity: 0.65,
                                                      onArrive: () => {
                                                        if (exitPoint) {
                                                          const rect = heroCanvas.getBoundingClientRect();
                                                          railBridge.handoff(rect.top + window.scrollY + exitPoint.y);
                                                        }
                                                      },
                                                    });
                                                  }
                                                  finishBranch();
                                                });
                                              },
                                            });
                                          });
                                        },
                                      });

                                      // JIT path fires gently after a small offset
                                      schedule(0.55, () => {
                                        emitPulse("jvm->jit", {
                                          onArrive: () => {
                                            triggerChip("jit", 0.34, () => {
                                              emitPulse("jit->output", {
                                                onArrive: () => {
                                                  triggerChip("output", 0.32, finishBranch);
                                                },
                                              });
                                            });
                                          },
                                        });
                                      });
                                    });
                                  },
                                });
                              });
                            },
                          });
                        });
                      },
                    });
                  });
                },
              });
            });
          },
        });
      });
    }

    function resetSimulation() {
      activePulses = [];
      ambientPulses = [];
      scheduled = [];
      runCount = 0;

      if (!prefersReduced) {
        schedule(0.6, startPipelineRun);
      }
    }

    // Drawing helpers for dynamic frame
    function drawCurvedPulse(trace, pos, tailLen, color, intensity, isAmbient) {
      const uStart = Math.max(0, pos - tailLen);
      const uEnd = Math.min(1, pos);
      const subPts = sliceTrace(trace, uStart, uEnd);
      if (subPts.length < 2) return;

      const isReply = color === PALETTE.reply;
      const glowRgb = isReply ? "150, 205, 255" : "58, 160, 255";
      const coreRgb = isReply ? "226, 240, 255" : "214, 234, 255";
      const head = subPts[subPts.length - 1];

      // Luminous electric current trail along the 45-deg bends
      const steps = Math.max(4, Math.min(10, Math.round(tailLen * 40)));
      for (let i = 0; i < steps; i++) {
        const f0 = i / steps;
        const f1 = (i + 1) / steps;
        const segPts = sliceTrace(trace, uStart + (uEnd - uStart) * f0, uStart + (uEnd - uStart) * f1);
        if (segPts.length < 2) continue;

        const pow = Math.pow(f1, 1.85);
        const alpha = pow * (isAmbient ? 0.22 : 0.88 * Math.min(1, intensity));

        // Soft outer bloom along the energized trace segment
        ctx.beginPath();
        ctx.moveTo(segPts[0].x, segPts[0].y);
        for (let k = 1; k < segPts.length; k++) ctx.lineTo(segPts[k].x, segPts[k].y);
        ctx.strokeStyle = "rgba(" + glowRgb + ", " + (alpha * 0.28).toFixed(3) + ")";
        ctx.lineWidth = isMobile ? 3.8 : 5.2;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();

        // Crisp electric core trace
        ctx.beginPath();
        ctx.moveTo(segPts[0].x, segPts[0].y);
        for (let k = 1; k < segPts.length; k++) ctx.lineTo(segPts[k].x, segPts[k].y);
        ctx.strokeStyle = "rgba(" + coreRgb + ", " + Math.min(0.95, alpha).toFixed(3) + ")";
        ctx.lineWidth = isMobile ? 1.1 + f1 * 0.7 : 1.3 + f1 * 0.95;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      }

      // Soft electric bloom halo at head
      const haloR = isAmbient ? 7 : isMobile ? 14 : 19;
      const halo = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, haloR);
      halo.addColorStop(0, "rgba(226, 240, 255, " + (isAmbient ? "0.35" : "0.85") + ")");
      halo.addColorStop(0.28, "rgba(" + glowRgb + ", " + (isAmbient ? "0.18" : "0.48") + ")");
      halo.addColorStop(0.65, "rgba(58, 160, 255, " + (isAmbient ? "0.05" : "0.13") + ")");
      halo.addColorStop(1, "rgba(58, 160, 255, 0)");
      ctx.beginPath();
      ctx.arc(head.x, head.y, haloR, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();

      // White-hot energy core
      ctx.beginPath();
      ctx.arc(head.x, head.y, isAmbient ? 1.3 : isMobile ? 1.85 : 2.3, 0, Math.PI * 2);
      ctx.fillStyle = isAmbient ? "rgba(" + coreRgb + ", 0.7)" : "rgba(240, 248, 255, 0.98)";
      ctx.fill();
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
      if (nodeMap.output) {
        nodeMap.output.replyGlow = 1;
        nodeMap.output.glow = Math.max(nodeMap.output.glow, 0.75);
      }
      if (nodeMap.interp) {
        nodeMap.interp.replyGlow = 0.85;
        nodeMap.interp.glow = Math.max(nodeMap.interp.glow, 0.65);
      }
    };

    function resizeHero() {
      const rect = heroCanvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      if (W < 2 || H < 2) return;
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

    function drawCircuit(dt) {
      if (W < 2 || H < 2) return;
      boardTime += dt;

      // 1. Blit cached static PCB
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(staticCanvas, 0, 0, W, H);

      const activeChip = pinnedNode || hoveredNode;

      // 2. Step scheduled story events
      if (!prefersReduced && dt > 0) {
        for (let i = scheduled.length - 1; i >= 0; i--) {
          scheduled[i].delay -= dt;
          if (scheduled[i].delay <= 0) {
            const fn = scheduled[i].fn;
            scheduled.splice(i, 1);
            fn();
          }
        }
      }

      // 3. Decay chip & trace states gently
      const decay = Math.pow(0.16, dt);
      for (const t of traces) {
        t.glow *= decay;
      }
      for (const n of nodes) {
        if (n.processing > 0 && !prefersReduced) {
          n.processing = Math.max(0, n.processing - dt);
          n.procPhase += dt;
          n.glow = Math.min(1, n.glow + dt * 3.2);
        } else {
          n.glow *= Math.pow(0.28, dt);
        }
        n.replyGlow *= Math.pow(0.22, dt);
      }

      // Energized trace highlight for hovered/pinned chip or active electric signal
      for (const t of traces) {
        const hoverBoost =
          activeChip && (t.from === activeChip.id || t.to === activeChip.id) ? 0.45 : 0;
        const g = Math.max(t.glow, hoverBoost);
        if (g > 0.03) {
          ctx.beginPath();
          ctx.moveTo(t.pts[0].x, t.pts[0].y);
          for (let i = 1; i < t.pts.length; i++) ctx.lineTo(t.pts[i].x, t.pts[i].y);
          ctx.strokeStyle = "rgba(58, 160, 255, " + Math.min(0.18, g * 0.16).toFixed(3) + ")";
          ctx.lineWidth = isMobile ? 3 : 3.8;
          ctx.lineJoin = "round";
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(t.pts[0].x, t.pts[0].y);
          for (let i = 1; i < t.pts.length; i++) ctx.lineTo(t.pts[i].x, t.pts[i].y);
          ctx.strokeStyle = "rgba(58, 160, 255, " + Math.min(0.48, g * 0.44).toFixed(3) + ")";
          ctx.lineWidth = 1.2;
          ctx.lineJoin = "round";
          ctx.stroke();
        }
      }

      // 4. Main story pulses along front-layer traces
      if (!prefersReduced) {
        for (let i = activePulses.length - 1; i >= 0; i--) {
          const p = activePulses[i];
          p.pos += p.speed * dt;
          p.trace.glow = Math.max(p.trace.glow, 0.72 * p.intensity);

          if (p.pos >= 1) {
            const cb = p.onArrive;
            activePulses.splice(i, 1);
            if (cb) cb();
            continue;
          }

          drawCurvedPulse(p.trace, p.pos, p.tailLen, p.color, p.intensity, false);
        }
      } else {
        // Static quiet board for prefers-reduced-motion
        if (traceMap["javac->bytecode"]) {
          drawCurvedPulse(traceMap["javac->bytecode"], 0.62, 0.16, PALETTE.accent, 0.75, false);
        }
      }

      // 5. Render chips (near-black body, quiet border that brightens in electric blue when signal passes)
      const rect = heroCanvas.getBoundingClientRect();
      const mx = mouse.x - rect.left;
      const my = mouse.y - rect.top;

      for (const n of nodes) {
        const hoverDist = Math.hypot(mx - n.x, my - n.y);
        const proximity = hoverDist < 85 ? (1 - hoverDist / 85) * 0.25 : 0;
        const isActive = activeChip && activeChip.id === n.id;
        const staticLit = prefersReduced && (n.id === "javac" || n.id === "jvm") ? 0.45 : 0;
        const g = isActive ? 0.92 : Math.min(1, Math.max(n.glow, proximity, staticLit));

        const x = n.x - n.w / 2;
        const y = n.y - n.h / 2;

        // Quiet dark chip body
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, n.w, n.h, 3.5);
        ctx.fillStyle = PALETTE.surf;
        if (g > 0.12) {
          ctx.shadowColor = "rgba(58, 160, 255, " + (g * 0.36).toFixed(3) + ")";
          ctx.shadowBlur = 10 * g;
        }
        ctx.fill();

        // Border brightens softly in electric blue when signal passes
        ctx.strokeStyle = isActive
          ? "rgba(58, 160, 255, 0.82)"
          : g > 0.05
          ? "rgba(58, 160, 255, " + (0.15 + g * 0.62).toFixed(3) + ")"
          : "rgba(166, 173, 169, 0.14)";
        ctx.lineWidth = isActive ? 1.25 : 1;
        ctx.stroke();
        ctx.restore();

        // Chip label & subtitle (subtle syntax-inspired tones, gently lifted on signal)
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        const labelAlpha = Math.min(0.96, 0.68 + g * 0.28);
        const labelColor = n.id === "source"
          ? "rgba(203, 179, 138, " + labelAlpha.toFixed(3) + ")"
          : n.id === "javac" || n.id === "jvm"
          ? "rgba(240, 239, 235, " + labelAlpha.toFixed(3) + ")"
          : "rgba(222, 226, 224, " + labelAlpha.toFixed(3) + ")";
        ctx.fillStyle = labelColor;
        ctx.font = (n.big ? "600 " : "500 ") + (isMobile ? "9px" : W < 960 ? "10px" : "11px") + ' "IBM Plex Mono", monospace';
        ctx.fillText(n.label, n.x, n.y - (isMobile ? 4 : 5));

        const subAlpha = Math.min(0.95, 0.85 + g * 0.1);
        ctx.fillStyle = g > 0.25
          ? "rgba(168, 212, 255, " + subAlpha.toFixed(3) + ")"
          : "rgba(143, 175, 203, " + subAlpha.toFixed(3) + ")";
        ctx.font = "400 " + (isMobile ? "9px" : W < 960 ? "8.5px" : "9px") + ' "IBM Plex Mono", monospace';
        ctx.fillText(n.sub, n.x, n.y + (isMobile ? 6.5 : 8.5));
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
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(resizeHero);
    }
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
      if (prefersReduced || document.hidden) return;
      const activeDown = railPulses.filter((p) => p.dir === 1).length;
      if (activeDown >= 3) return;
      lastDownAt = performance.now();
      railPulses.push({
        dir: 1,
        docY,
        speed: 88 + Math.random() * 18,
        hit: new WeakSet(),
        replied: false,
      });
    }

    function spawnReplyPulse(docY, branchLen) {
      if (prefersReduced || document.hidden) return;
      const activeUp = railPulses.filter((p) => p.dir === -1).length;
      if (activeUp >= 3) return;
      railPulses.push({
        dir: -1,
        docY,
        speed: 78 + Math.random() * 16,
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

      const isPhone = rW <= 640;
      const isTab = rW > 640 && rW < 960;
      const navH = isPhone ? 52 : 58;
      const wrapEl = document.querySelector(".wrap");
      const wrapLeft = wrapEl ? wrapEl.getBoundingClientRect().left : 120;
      const railX = getRailX();
      const scrollY = window.scrollY;
      const docH = document.body.scrollHeight;

      rctx.beginPath();
      rctx.moveTo(railX, navH);
      rctx.lineTo(railX, rH);
      rctx.strokeStyle = isPhone ? "rgba(166, 173, 169, 0.1)" : "rgba(166, 173, 169, 0.12)";
      rctx.lineWidth = isPhone ? 0.85 : 1;
      rctx.stroke();

      const maxScroll = Math.max(1, docH - rH);
      const progress = scrollY / maxScroll;
      const scrollTickY = navH + 16 + progress * (rH - navH - 48);

      rctx.beginPath();
      rctx.arc(railX, scrollTickY, isPhone ? 1.8 : 2.2, 0, Math.PI * 2);
      rctx.fillStyle = "rgba(58, 160, 255, 0.42)";
      rctx.fill();

      const targets = Array.from(document.querySelectorAll("[data-rail], [data-rail-sub]")).map((el) => {
        const rect = el.getBoundingClientRect();
        const isMain = el.hasAttribute("data-rail");
        const y = rect.top + (isMain ? (isPhone ? 62 : 104) : 36);
        const branchLen = isPhone ? (isMain ? 7 : 4) : isTab ? (isMain ? 12 : 8) : isMain ? 26 : 18;
        return {
          el,
          isMain,
          label: el.getAttribute("data-rail") || el.getAttribute("data-rail-sub") || "",
          y,
          docY: y + scrollY,
          branchLen,
        };
      });

      if (!prefersReduced && dt > 0) {
        const now = performance.now();
        const hasVisibleDown = railPulses.some((p) => {
          if (p.dir !== 1) return false;
          const vy = p.docY - scrollY;
          return vy >= 40 && vy <= rH;
        });
        if (!hasVisibleDown && now - lastDownAt > 6500) {
          const startDocY = scrollY > 120 ? scrollY + navH : railBridge.exitDocY || scrollY + rH * 0.85;
          spawnDownPulse(startDocY);
        }

        const topLimit = Math.max(navH, railBridge.exitDocY || navH);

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

                if (t.isMain && !p.replied && t.y >= navH + 12 && t.y <= rH - 30) {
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

        if (t.y < navH + 6 || t.y > rH - 18) return;

        const branchEnd = railX + t.branchLen;
        rctx.beginPath();
        rctx.moveTo(railX, t.y - (isPhone ? 3 : 6));
        rctx.lineTo(railX + (isPhone ? 3 : 6), t.y);
        rctx.lineTo(branchEnd, t.y);
        rctx.strokeStyle =
          g > 0.1
            ? "rgba(58, 160, 255, " + (0.24 + g * 0.56).toFixed(2) + ")"
            : t.isMain
            ? "rgba(166, 173, 169, 0.22)"
            : "rgba(166, 173, 169, 0.12)";
        rctx.lineWidth = isPhone ? 0.8 : 0.9;
        rctx.stroke();

        rctx.beginPath();
        rctx.arc(branchEnd, t.y, (isPhone ? 1.5 : 2.1) + g * 0.6, 0, Math.PI * 2);
        rctx.fillStyle = g > 0.2 ? "rgba(58, 160, 255, " + (g * 0.65).toFixed(2) + ")" : "#050606";
        rctx.fill();
        rctx.strokeStyle =
          g > 0.15
            ? "rgba(58, 160, 255, 0.82)"
            : t.isMain
            ? "rgba(143, 175, 203, 0.78)"
            : "rgba(166, 173, 169, 0.22)";
        rctx.stroke();

        if (!isPhone && !isTab && wrapLeft > 130) {
          rctx.font = '400 10px "IBM Plex Mono", monospace';
          rctx.fillStyle =
            g > 0.15
              ? "rgba(168, 212, 255, " + (0.72 + g * 0.28).toFixed(2) + ")"
              : t.isMain
              ? "rgba(143, 175, 203, 0.82)"
              : "rgba(166, 173, 169, 0.78)";
          rctx.textAlign = "left";
          rctx.textBaseline = "middle";
          rctx.fillText(t.label, branchEnd + 7, t.y);
        }
      });

      for (const s of branchSparks) {
        const y = s.docY - scrollY;
        if (y < navH || y > rH) continue;
        const x = railX + s.pos * s.branchLen;
        rctx.beginPath();
        rctx.arc(x, y, isPhone ? 1.6 : 2.1, 0, Math.PI * 2);
        rctx.fillStyle = "#3aa0ff";
        rctx.fill();
      }

      for (const p of railPulses) {
        const y = p.docY - scrollY;
        if (y < 40 || y > rH + 40) continue;

        if (p.dir === 1) {
          const tailY = Math.max(navH, y - (isPhone ? 28 : 42));
          const grad = rctx.createLinearGradient(railX, tailY, railX, y);
          grad.addColorStop(0, "rgba(58, 160, 255, 0)");
          grad.addColorStop(1, "rgba(58, 160, 255, 0.78)");
          rctx.beginPath();
          rctx.moveTo(railX, tailY);
          rctx.lineTo(railX, y);
          rctx.strokeStyle = grad;
          rctx.lineWidth = isPhone ? 1.3 : 1.7;
          rctx.stroke();

          const haloR = isPhone ? 6.5 : 9;
          const halo = rctx.createRadialGradient(railX, y, 0, railX, y, haloR);
          halo.addColorStop(0, "rgba(226, 240, 255, 0.75)");
          halo.addColorStop(0.38, "rgba(58, 160, 255, 0.42)");
          halo.addColorStop(1, "rgba(58, 160, 255, 0)");
          rctx.beginPath();
          rctx.arc(railX, y, haloR, 0, Math.PI * 2);
          rctx.fillStyle = halo;
          rctx.fill();

          rctx.beginPath();
          rctx.arc(railX, y, isPhone ? 1.4 : 1.8, 0, Math.PI * 2);
          rctx.fillStyle = "rgba(240, 248, 255, 0.96)";
          rctx.fill();
        } else if (p.branchPos > 0) {
          const x = railX + p.branchPos * p.branchLen;
          rctx.beginPath();
          rctx.arc(x, y, 1.6, 0, Math.PI * 2);
          rctx.fillStyle = "rgba(168, 212, 255, 0.85)";
          rctx.fill();
        } else {
          const tailY = Math.min(rH, y + (isPhone ? 24 : 34));
          const grad = rctx.createLinearGradient(railX, tailY, railX, y);
          grad.addColorStop(0, "rgba(150, 205, 255, 0)");
          grad.addColorStop(1, "rgba(150, 205, 255, 0.62)");
          rctx.beginPath();
          rctx.moveTo(railX, tailY);
          rctx.lineTo(railX, y);
          rctx.strokeStyle = grad;
          rctx.lineWidth = isPhone ? 1.2 : 1.5;
          rctx.stroke();

          const haloR = isPhone ? 5.5 : 8;
          const halo = rctx.createRadialGradient(railX, y, 0, railX, y, haloR);
          halo.addColorStop(0, "rgba(226, 240, 255, 0.68)");
          halo.addColorStop(0.4, "rgba(58, 160, 255, 0.32)");
          halo.addColorStop(1, "rgba(58, 160, 255, 0)");
          rctx.beginPath();
          rctx.arc(railX, y, haloR, 0, Math.PI * 2);
          rctx.fillStyle = halo;
          rctx.fill();

          rctx.beginPath();
          rctx.arc(railX, y, isPhone ? 1.3 : 1.6, 0, Math.PI * 2);
          rctx.fillStyle = "rgba(240, 248, 255, 0.9)";
          rctx.fill();
        }
      }
    }

    function loopRail(now) {
      railRaf = 0;
      if (document.hidden || prefersReduced) return;
      const dt = Math.min((now - lastRail) / 1000, 0.05);
      lastRail = now;
      drawRail(dt);
      railRaf = requestAnimationFrame(loopRail);
    }

    function syncRailLoop() {
      if (!document.hidden && !prefersReduced) {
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
      ctx.fillStyle = "#0b0d0d";
      ctx.strokeStyle = n.share >= 0.45 ? cfg.color : "rgba(35, 41, 41, 0.95)";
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
      ctx.fillStyle = "#a6ada9";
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
    // On phones the hero badges get taller transparent padding so they are easier to tap
    const padY = item.type === "bytecode" && window.innerWidth <= 640 ? 12 : 0;
    const canvasH = item.h + padY * 2;
    if (item.canvas.width !== item.w * dpr || item.canvas.height !== canvasH * dpr) {
      item.canvas.width = item.w * dpr;
      item.canvas.height = canvasH * dpr;
    }
    item.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    item.ctx.clearRect(0, 0, item.w, canvasH);
    item.ctx.translate(0, padY);
  }

  function drawGlyph(item, t) {
    const { ctx, type, w, h } = item;
    if (!ctx) return;
    setupGlyphCanvas(item);

    if (type === "bytecode") {
      // 4-cell JVM bytecode shift-register strip (0xCA FE BA BE)
      const bytes = ["CA", "FE", "BA", "BE"];
      const active = Math.floor(t * 0.4) % bytes.length;
      const gap = 4;
      const padX = 2;
      const cellW = (w - padX * 2 - gap * (bytes.length - 1)) / bytes.length;
      for (let i = 0; i < bytes.length; i++) {
        const x = padX + i * (cellW + gap);
        const isOn = i === active;
        ctx.fillStyle = isOn ? "rgba(58, 160, 255, 0.14)" : "#0b0d0d";
        ctx.strokeStyle = isOn ? "rgba(58, 160, 255, 0.85)" : "rgba(166, 173, 169, 0.5)";
        ctx.lineWidth = isOn ? 1.2 : 1;
        ctx.beginPath();
        ctx.roundRect(x, 3, cellW, h - 6, 3.5);
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 9.5px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isOn ? "#c6d6e4" : "#8fafcb";
        ctx.fillText(bytes[i], x + cellW / 2, h / 2 + 0.5);
      }
      return;
    }

    if (type === "tokens") {
      // Lexer token stream sliding gently along a PCB trace (muted syntax hues)
      const tokens = [
        { text: "{ }", color: "#c4c9c5" },
        { text: "=>", color: "#9aa8d6" },
        { text: "<T>", color: "#cbb38a" },
        { text: ";", color: "#c6d6e4" },
      ];
      const cy = h / 2;
      ctx.beginPath();
      ctx.moveTo(4, cy);
      ctx.lineTo(w - 4, cy);
      ctx.strokeStyle = "rgba(166, 173, 169, 0.28)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      const activeIdx = Math.floor(t * 0.35) % tokens.length;
      const step = (w - 14) / tokens.length;
      tokens.forEach((tok, i) => {
        const cx = 7 + step * i + step / 2;
        const isLit = i === activeIdx;
        const bw = 31;
        const bh = 19;
        ctx.fillStyle = isLit ? "rgba(58, 160, 255, 0.14)" : "#0b0d0d";
        ctx.strokeStyle = isLit ? "rgba(58, 160, 255, 0.85)" : "rgba(166, 173, 169, 0.32)";
        ctx.lineWidth = isLit ? 1.2 : 1;
        ctx.beginPath();
        ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 3.5);
        ctx.fill();
        ctx.stroke();

        ctx.font = '600 9.5px "IBM Plex Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = isLit ? "#f0efeb" : tok.color;
        ctx.fillText(tok.text, cx, cy + 0.5);
      });
      return;
    }

    if (type === "ast") {
      // Minimal AST tree with electric blue traversal pulse
      const root = { x: w / 2, y: 7 };
      const leaves = [
        { x: 16, y: h - 7 },
        { x: w / 2, y: h - 7 },
        { x: w - 16, y: h - 7 },
      ];
      const activeLeaf = Math.floor(t * 0.35) % leaves.length;
      const phase = (t * 0.35) % 1;

      leaves.forEach((lf, i) => {
        ctx.beginPath();
        ctx.moveTo(root.x, root.y);
        ctx.lineTo(lf.x, lf.y);
        ctx.strokeStyle = i === activeLeaf ? "rgba(58, 160, 255, 0.72)" : "rgba(166, 173, 169, 0.3)";
        ctx.lineWidth = i === activeLeaf ? 1.35 : 1.1;
        ctx.stroke();
      });

      const target = leaves[activeLeaf];
      const px = root.x + (target.x - root.x) * phase;
      const py = root.y + (target.y - root.y) * phase;
      const halo = ctx.createRadialGradient(px, py, 0, px, py, 6);
      halo.addColorStop(0, "rgba(226, 240, 255, 0.9)");
      halo.addColorStop(0.45, "rgba(58, 160, 255, 0.55)");
      halo.addColorStop(1, "rgba(58, 160, 255, 0)");
      ctx.beginPath();
      ctx.arc(px, py, 6, 0, Math.PI * 2);
      ctx.fillStyle = halo;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(px, py, 2.2, 0, Math.PI * 2);
      ctx.fillStyle = "#eef6ff";
      ctx.fill();

      const leafColors = ["#9aa8d6", "#c6d6e4", "#8fafcb"];
      [root, ...leaves].forEach((pt, idx) => {
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, idx === 0 ? 4.2 : 3.4, 0, Math.PI * 2);
        ctx.fillStyle = "#0b0d0d";
        ctx.fill();
        ctx.strokeStyle = idx === 0 ? "#8fafcb" : idx - 1 === activeLeaf ? "#3aa0ff" : leafColors[idx - 1];
        ctx.lineWidth = 1.4;
        ctx.stroke();
      });
      return;
    }

    if (type === "stack") {
      // JVM call-stack / heap frame monitor bars
      const frames = [
        { w: 0.88, color: "#3aa0ff" },
        { w: 0.68, color: "#8fafcb" },
        { w: 0.52, color: "#c6d6e4" },
        { w: 0.36, color: "#6f8fab" },
      ];
      const activeCount = 2 + (Math.floor(t * 0.32) % 3);
      const barH = 5;
      const gap = 3;
      frames.forEach((f, i) => {
        const y = h - 4 - (i + 1) * (barH + gap) + gap;
        const visible = i < activeCount;
        ctx.fillStyle = visible ? f.color : "rgba(166, 173, 169, 0.22)";
        ctx.globalAlpha = visible ? 0.92 : 0.45;
        ctx.beginPath();
        ctx.roundRect(4, y, (w - 8) * f.w, barH, 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
      return;
    }

    if (type === "steam") {
      // Minimalist geometric Java coffee cup with gentle rising steam wisps
      const cx = w / 2 - 2;
      const cupTop = h - 18;
      const cupH = 15;
      const cupW = 20;

      // Saucer
      ctx.beginPath();
      ctx.moveTo(cx - cupW / 2 - 4, h - 2);
      ctx.lineTo(cx + cupW / 2 + 4, h - 2);
      ctx.strokeStyle = "rgba(212, 214, 209, 0.68)";
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Cup body
      ctx.fillStyle = "#0b0d0d";
      ctx.strokeStyle = "rgba(212, 214, 209, 0.82)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(cx - cupW / 2, cupTop, cupW, cupH, [1.5, 1.5, 6, 6]);
      ctx.fill();
      ctx.stroke();

      // Handle
      ctx.beginPath();
      ctx.arc(cx + cupW / 2 + 1, cupTop + cupH / 2 - 0.5, 4.5, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();

      // 3 smooth steam wisps (center wisp electric blue)
      for (let i = 0; i < 3; i++) {
        const sx = cx - 5 + i * 5;
        const drift = Math.sin(t * 2.1 + i * 1.6) * 2;
        const rise = (t * 0.5 + i * 0.33) % 1;
        const alpha = Math.sin(rise * Math.PI) * 0.88;
        ctx.beginPath();
        ctx.moveTo(sx, cupTop - 2.5);
        ctx.quadraticCurveTo(sx + drift, cupTop - 9, sx - drift * 0.6, cupTop - 16.5);
        ctx.strokeStyle =
          i === 1
            ? "rgba(58, 160, 255, " + alpha.toFixed(2) + ")"
            : "rgba(143, 175, 203, " + (alpha * 0.85).toFixed(2) + ")";
        ctx.lineWidth = 1.35;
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

  // Click/tap/keyboard tooltip for compiler glyphs (no hover popups)
  const glyphTooltip = document.getElementById("glyph-tooltip");
  let activeGlyphEl = null;

  function positionGlyphTooltip(el) {
    if (!glyphTooltip || !el) return;
    const r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2;
    const halfW = Math.min(135, (glyphTooltip.offsetWidth || 240) / 2);
    const clampedX = Math.max(halfW + 12, Math.min(window.innerWidth - halfW - 12, cx));
    let placeBelow = r.top < 90;
    glyphTooltip.style.width = "";
    glyphTooltip.style.maxWidth = "";
    glyphTooltip.style.transform = "";

    // On phones the hero badges sit right above the headline, so open above them
    if (window.innerWidth <= 640 && el.classList.contains("glyph-hero")) {
      glyphTooltip.style.width = "max-content";
      glyphTooltip.style.maxWidth = Math.min(270, window.innerWidth - 24) + "px";
      const half = glyphTooltip.offsetWidth / 2;
      glyphTooltip.style.left = Math.max(half + 12, Math.min(window.innerWidth - half - 12, cx)) + "px";
      const header = document.querySelector(".site-header");
      const headerBottom = header ? header.getBoundingClientRect().bottom : 0;
      const tipH = glyphTooltip.offsetHeight;
      let top = r.top - 8 - tipH;
      if (top < headerBottom + 4) {
        // Not enough room above the badges, so sit just under the header but above the headline
        const title = document.querySelector(".hero-title");
        const titleTop = title ? title.getBoundingClientRect().top : r.bottom + 12;
        top = Math.max(4, Math.min(headerBottom + 4, titleTop - 4 - tipH));
      }
      glyphTooltip.style.top = top + "px";
      glyphTooltip.style.transform = "translate(-50%, 0)";
      glyphTooltip.classList.remove("is-below");
      return;
    }

    glyphTooltip.style.left = clampedX + "px";
    glyphTooltip.style.top = (placeBelow ? r.bottom : r.top) + "px";
    glyphTooltip.classList.toggle("is-below", placeBelow);
  }

  function closeGlyphTooltip() {
    if (!glyphTooltip) return;
    if (activeGlyphEl) {
      activeGlyphEl.setAttribute("aria-expanded", "false");
      activeGlyphEl = null;
    }
    glyphTooltip.classList.remove("is-open");
    glyphTooltip.setAttribute("aria-hidden", "true");
  }

  function openGlyphTooltip(el) {
    if (!glyphTooltip || !el) return;
    const text = el.getAttribute("aria-label") || "";
    if (!text) return;
    if (activeGlyphEl && activeGlyphEl !== el) {
      activeGlyphEl.setAttribute("aria-expanded", "false");
    }
    activeGlyphEl = el;
    el.setAttribute("aria-expanded", "true");

    glyphTooltip.textContent = "";
    const p = document.createElement("p");
    p.className = "chip-tooltip-desc";
    p.textContent = text;
    glyphTooltip.append(p);

    glyphTooltip.classList.add("is-open");
    glyphTooltip.setAttribute("aria-hidden", "false");
    positionGlyphTooltip(el);
  }

  if (glyphTooltip && glyphEls.length > 0) {
    glyphEls.forEach((el) => {
      el.addEventListener("click", (e) => {
        e.stopPropagation();
        if (activeGlyphEl === el) {
          closeGlyphTooltip();
        } else {
          openGlyphTooltip(el);
        }
      });

      el.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (activeGlyphEl === el) {
            closeGlyphTooltip();
          } else {
            openGlyphTooltip(el);
          }
        }
      });
    });

    document.addEventListener("click", (e) => {
      if (!activeGlyphEl) return;
      if (e.target === activeGlyphEl || glyphTooltip.contains(e.target)) return;
      closeGlyphTooltip();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && activeGlyphEl) {
        closeGlyphTooltip();
      }
    });

    window.addEventListener(
      "scroll",
      () => {
        if (activeGlyphEl) positionGlyphTooltip(activeGlyphEl);
      },
      { passive: true }
    );

    window.addEventListener("resize", () => {
      if (activeGlyphEl) positionGlyphTooltip(activeGlyphEl);
    });
  }

  // Certificates: open thumbnail in a simple lightbox
  const certLinks = document.querySelectorAll(".cert-thumb");
  const lightbox = document.getElementById("cert-lightbox");

  if (lightbox && certLinks.length > 0) {
    const lightboxImg = lightbox.querySelector(".lightbox-img");
    const lightboxLink = lightbox.querySelector(".lightbox-link");
    const lightboxClose = lightbox.querySelector(".lightbox-close");
    let lastCert = null;

    function openLightbox(link) {
      const thumb = link.querySelector("img");
      lastCert = link;
      lightboxImg.src = link.dataset.cert;
      lightboxImg.alt = thumb.alt;
      lightboxLink.href = link.href;
      lightbox.hidden = false;
      document.body.classList.add("lightbox-open");
      lightboxClose.focus();
    }

    function closeLightbox() {
      lightbox.hidden = true;
      document.body.classList.remove("lightbox-open");
      lightboxImg.src = "";
      if (lastCert) lastCert.focus();
    }

    certLinks.forEach((link) => {
      link.addEventListener("click", (e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        openLightbox(link);
      });
    });

    lightboxClose.addEventListener("click", closeLightbox);

    lightbox.addEventListener("click", (e) => {
      if (e.target === lightbox) closeLightbox();
    });

    document.addEventListener("keydown", (e) => {
      if (lightbox.hidden) return;
      if (e.key === "Escape") closeLightbox();
      if (e.key === "Tab") {
        // keep focus inside the lightbox
        const items = [lightboxClose, lightboxLink];
        const i = items.indexOf(document.activeElement);
        e.preventDefault();
        const next = e.shiftKey ? i - 1 : i + 1;
        items[(next + items.length) % items.length].focus();
      }
    });
  }
})();
