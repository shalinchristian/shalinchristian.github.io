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

  // 3. Custom cursor (desktop fine pointer only)
  const cursorDot = document.querySelector(".cursor-dot");
  const cursorRing = document.querySelector(".cursor-ring");
  const mouse = { x: -999, y: -999, rx: -999, ry: -999, active: false };

  if (isFinePointer && !prefersReduced && cursorDot && cursorRing) {
    window.addEventListener("mousemove", (e) => {
      mouse.x = e.clientX;
      mouse.y = e.clientY;
      if (!mouse.active) {
        mouse.rx = mouse.x;
        mouse.ry = mouse.y;
        mouse.active = true;
        document.body.classList.add("has-cursor");
      }
      cursorDot.style.left = mouse.x + "px";
      cursorDot.style.top = mouse.y + "px";
    });

    document.addEventListener("mouseleave", () => {
      mouse.active = false;
      document.body.classList.remove("has-cursor");
    });

    const interactiveSel = "a, button, .project-card, .skill-tag";
    document.addEventListener("mouseover", (e) => {
      if (e.target.closest(interactiveSel)) document.body.classList.add("cursor-hover");
    });
    document.addEventListener("mouseout", (e) => {
      if (e.target.closest(interactiveSel)) document.body.classList.remove("cursor-hover");
    });

    function tickCursor() {
      if (mouse.active) {
        mouse.rx += (mouse.x - mouse.rx) * 0.18;
        mouse.ry += (mouse.y - mouse.ry) * 0.18;
        cursorRing.style.left = mouse.rx + "px";
        cursorRing.style.top = mouse.ry + "px";
      }
      requestAnimationFrame(tickCursor);
    }
    requestAnimationFrame(tickCursor);
  }

  // 4. Hero Java Compiler & Interpreter PCB Circuit Board
  const heroCanvas = document.getElementById("hero-circuit");
  if (heroCanvas) {
    const ctx = heroCanvas.getContext("2d");
    let W = 0;
    let H = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let nodes = [];
    let traces = [];
    let pulses = [];

    function buildCircuitLayout() {
      const mobile = W < 960;
      const ox = mobile ? 0.04 : 0.50;
      const spanX = mobile ? 0.92 : 0.46;
      const oy = mobile ? 0.08 : 0.12;
      const spanY = mobile ? 0.84 : 0.78;

      const pt = (u, v) => ({ x: Math.round((ox + u * spanX) * W), y: Math.round((oy + v * spanY) * H) });

      nodes = [
        { id: "source", label: "Main.java", sub: "source", ...pt(0.04, 0.50), w: mobile ? 72 : 90, h: 40, accent: "copper" },
        { id: "lexer", label: "lexer", sub: "tokens", ...pt(0.27, 0.18), w: mobile ? 66 : 86, h: 42, accent: "copper" },
        { id: "parser", label: "parser", sub: "AST", ...pt(0.27, 0.76), w: mobile ? 68 : 86, h: 42, accent: "green" },
        { id: "javac", label: "javac", sub: "compile", ...pt(0.51, 0.45), w: mobile ? 72 : 94, h: 46, accent: "copper", big: true },
        { id: "bytecode", label: "bytecode", sub: ".class", ...pt(0.72, 0.14), w: mobile ? 70 : 90, h: 42, accent: "blue" },
        { id: "jvm", label: "JVM", sub: "runtime", ...pt(0.74, 0.54), w: mobile ? 70 : 92, h: 46, accent: "green", big: true },
        { id: "interp", label: "interpreter", sub: "exec", ...pt(0.53, 0.88), w: mobile ? 82 : 96, h: 40, accent: "green" },
        { id: "jit", label: "JIT", sub: "hotspot", ...pt(0.96, 0.34), w: mobile ? 58 : 80, h: 42, accent: "copper" },
        { id: "output", label: "output", sub: "stdout", ...pt(0.95, 0.82), w: mobile ? 64 : 84, h: 40, accent: "green" },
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

        let total = 0;
        const segs = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
          segs.push({ a: pts[i], b: pts[i + 1], len, start: total });
          total += len;
        }
        return { from: aId, to: bId, pts, segs, total, color };
      }

      traces = [
        route("source", "lexer", "#e07a5f", -6, 0),
        route("source", "parser", "#5cd6a0", 6, 0),
        route("lexer", "javac", "#e07a5f", 4, -8),
        route("parser", "javac", "#5cd6a0", -4, 8),
        route("javac", "bytecode", "#7aa8e8", -8, 4),
        route("javac", "jvm", "#5cd6a0", 6, -4),
        route("bytecode", "jvm", "#7aa8e8", 6, -12),
        route("bytecode", "jit", "#e07a5f", -4, -4),
        route("jvm", "interp", "#5cd6a0", 10, -4),
        route("jvm", "jit", "#e07a5f", -6, 6),
        route("jvm", "output", "#5cd6a0", 6, -6),
        route("interp", "output", "#5cd6a0", 0, 8),
        route("jit", "output", "#e07a5f", 0, -10),
      ];

      pulses = traces.map((t, i) => ({
        trace: t,
        pos: (i * 0.23) % 1,
        speed: 0.16 + (i % 4) * 0.045,
      }));
    }

    function resizeHero() {
      const rect = heroCanvas.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      heroCanvas.width = Math.round(W * dpr);
      heroCanvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
        ctx.strokeStyle = "rgba(138, 148, 166, 0.22)";
        ctx.lineWidth = 1.15;
        ctx.stroke();

        for (let i = 1; i < t.pts.length - 1; i++) {
          ctx.beginPath();
          ctx.arc(t.pts[i].x, t.pts[i].y, 2.3, 0, Math.PI * 2);
          ctx.fillStyle = "#06080b";
          ctx.fill();
          ctx.strokeStyle = "rgba(138, 148, 166, 0.36)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
      for (const n of nodes) n.glow *= 0.93;

      for (const p of pulses) {
        if (!prefersReduced) {
          p.pos += p.speed * dt;
          if (p.pos >= 1) {
            p.pos -= 1;
            const target = byId[p.trace.to];
            if (target) target.glow = 1;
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

      for (const n of nodes) {
        const hoverDist = Math.hypot(mx - n.x, my - n.y);
        const hoverGlow = hoverDist < 95 ? 1 - hoverDist / 95 : 0;
        const g = Math.max(n.glow, hoverGlow);

        const x = n.x - n.w / 2;
        const y = n.y - n.h / 2;

        ctx.strokeStyle = "rgba(138, 148, 166, 0.35)";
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
        ctx.fillStyle = g > 0.15 ? "#101622" : "#0a0e14";
        ctx.strokeStyle =
          g > 0.15
            ? n.accent === "green"
              ? "rgba(92, 214, 160, " + alpha + ")"
              : n.accent === "blue"
              ? "rgba(122, 168, 232, " + alpha + ")"
              : "rgba(224, 122, 95, " + alpha + ")"
            : "rgba(56, 68, 88, 0.85)";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(x, y, n.w, n.h, 4);
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x + 6, y + 6, 1.4, 0, Math.PI * 2);
        ctx.fillStyle =
          n.accent === "green" ? "#5cd6a0" : n.accent === "blue" ? "#7aa8e8" : "#e07a5f";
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

    resizeHero();
    window.addEventListener("resize", resizeHero);

    if (!prefersReduced) {
      let last = performance.now();
      function loopHero(now) {
        const dt = Math.min((now - last) / 1000, 0.05);
        last = now;
        drawCircuit(dt);
        requestAnimationFrame(loopHero);
      }
      requestAnimationFrame(loopHero);
    }
  }

  // 5. Left vertical circuit trace rail (desktop)
  const railCanvas = document.getElementById("rail-canvas");
  if (railCanvas) {
    const rctx = railCanvas.getContext("2d");
    let rW = 0;
    let rH = 0;
    let rDpr = 1;

    function resizeRail() {
      rW = window.innerWidth;
      rH = window.innerHeight;
      rDpr = Math.min(window.devicePixelRatio || 1, 2);
      railCanvas.width = Math.round(rW * rDpr);
      railCanvas.height = Math.round(rH * rDpr);
      rctx.setTransform(rDpr, 0, 0, rDpr, 0, 0);
    }

    function drawRail() {
      rctx.clearRect(0, 0, rW, rH);
      if (rW < 960) return;

      const wrapEl = document.querySelector(".wrap");
      const wrapLeft = wrapEl ? wrapEl.getBoundingClientRect().left : 120;
      const railX = Math.max(26, Math.min(54, wrapLeft * 0.35));

      rctx.beginPath();
      rctx.moveTo(railX, 58);
      rctx.lineTo(railX, rH);
      rctx.strokeStyle = "rgba(138, 148, 166, 0.2)";
      rctx.lineWidth = 1;
      rctx.stroke();

      const maxScroll = Math.max(1, document.body.scrollHeight - rH);
      const progress = window.scrollY / maxScroll;
      const pulseY = 74 + progress * (rH - 110);

      const pGrad = rctx.createLinearGradient(railX, pulseY - 40, railX, pulseY + 12);
      pGrad.addColorStop(0, "rgba(224, 122, 95, 0)");
      pGrad.addColorStop(0.8, "rgba(224, 122, 95, 0.9)");
      pGrad.addColorStop(1, "rgba(224, 122, 95, 0)");
      rctx.beginPath();
      rctx.moveTo(railX, pulseY - 40);
      rctx.lineTo(railX, pulseY + 12);
      rctx.strokeStyle = pGrad;
      rctx.lineWidth = 2;
      rctx.stroke();

      rctx.beginPath();
      rctx.arc(railX, pulseY, 3, 0, Math.PI * 2);
      rctx.fillStyle = "#e07a5f";
      rctx.fill();

      const targets = document.querySelectorAll("[data-rail], [data-rail-sub]");
      targets.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const y = rect.top + (el.hasAttribute("data-rail") ? 104 : 36);
        if (y < 64 || y > rH - 20) return;

        const isMain = el.hasAttribute("data-rail");
        const label = el.getAttribute("data-rail") || el.getAttribute("data-rail-sub") || "";
        const branchEnd = railX + (isMain ? 26 : 18);

        rctx.beginPath();
        rctx.moveTo(railX, y - 6);
        rctx.lineTo(railX + 6, y);
        rctx.lineTo(branchEnd, y);
        rctx.strokeStyle = isMain ? "rgba(224, 122, 95, 0.45)" : "rgba(138, 148, 166, 0.28)";
        rctx.lineWidth = 1;
        rctx.stroke();

        rctx.beginPath();
        rctx.arc(branchEnd, y, 2.3, 0, Math.PI * 2);
        rctx.fillStyle = "#06080b";
        rctx.fill();
        rctx.strokeStyle = isMain ? "#e07a5f" : "rgba(138, 148, 166, 0.5)";
        rctx.stroke();

        if (wrapLeft > 130) {
          rctx.font = '400 10px "IBM Plex Mono", monospace';
          rctx.fillStyle = isMain ? "rgba(224, 122, 95, 0.85)" : "rgba(138, 148, 166, 0.55)";
          rctx.textAlign = "left";
          rctx.textBaseline = "middle";
          rctx.fillText(label, branchEnd + 7, y);
        }
      });
    }

    resizeRail();
    drawRail();
    window.addEventListener("resize", () => {
      resizeRail();
      drawRail();
    });
    window.addEventListener("scroll", drawRail, { passive: true });
  }

  // 6. Mini procedural schematic canvases for Project cards
  const projConfigs = {
    resqora: {
      nodes: [
        { x: 0.16, y: 0.5, label: "PDF", sub: "upload" },
        { x: 0.42, y: 0.28, label: "parser", sub: "extract" },
        { x: 0.42, y: 0.72, label: "Spring", sub: "API" },
        { x: 0.68, y: 0.5, label: "Postgres", sub: "store" },
        { x: 0.88, y: 0.5, label: "React", sub: "score" },
      ],
      edges: [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 3],
        [3, 4],
      ],
      color: "#5cd6a0",
    },
    jobfit: {
      nodes: [
        { x: 0.18, y: 0.5, label: "Auth", sub: "MVC" },
        { x: 0.5, y: 0.5, label: "ASP.NET", sub: "filter" },
        { x: 0.82, y: 0.5, label: "SQL", sub: "status" },
      ],
      edges: [
        [0, 1],
        [1, 2],
      ],
      color: "#e07a5f",
    },
    nestify: {
      nodes: [
        { x: 0.18, y: 0.5, label: "Search", sub: "PHP 8" },
        { x: 0.5, y: 0.34, label: "OTP", sub: "verify" },
        { x: 0.5, y: 0.7, label: "Chat", sub: "agents" },
        { x: 0.82, y: 0.5, label: "MySQL", sub: "listings" },
      ],
      edges: [
        [0, 1],
        [0, 2],
        [1, 3],
        [2, 3],
      ],
      color: "#7aa8e8",
    },
    retaillens: {
      nodes: [
        { x: 0.18, y: 0.5, label: "CSV", sub: "clean" },
        { x: 0.5, y: 0.5, label: "Python", sub: "EDA" },
        { x: 0.82, y: 0.5, label: "PowerBI", sub: "insights" },
      ],
      edges: [
        [0, 1],
        [1, 2],
      ],
      color: "#e07a5f",
    },
  };

  const projCanvases = Array.from(document.querySelectorAll(".project-canvas")).map((canvas) => {
    const key = canvas.getAttribute("data-project");
    const cfg = projConfigs[key];
    return { canvas, ctx: canvas.getContext("2d"), cfg, t: Math.random() };
  });

  function drawProjectCanvas(item, dt) {
    const { canvas, ctx, cfg } = item;
    if (!cfg) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(rect.width * dpr) || canvas.height !== Math.round(rect.height * dpr)) {
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = "rgba(148, 163, 184, 0.08)";
    for (let gx = 16; gx < w; gx += 22) {
      for (let gy = 16; gy < h; gy += 22) {
        ctx.fillRect(gx, gy, 1, 1);
      }
    }

    if (!prefersReduced) item.t = (item.t + dt * 0.28) % 1;

    cfg.edges.forEach(([ai, bi], idx) => {
      const a = cfg.nodes[ai];
      const b = cfg.nodes[bi];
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
      ctx.strokeStyle = "rgba(138, 148, 166, 0.24)";
      ctx.lineWidth = 1.1;
      ctx.stroke();

      const u = (item.t + idx * 0.27) % 1;
      let px, py;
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
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = cfg.color;
      ctx.fill();
    });

    const bw = w > 420 ? 74 : 60;
    const bh = w > 420 ? 38 : 32;
    cfg.nodes.forEach((n) => {
      const nx = n.x * w - bw / 2;
      const ny = n.y * h - bh / 2;
      ctx.fillStyle = "#0b0f15";
      ctx.strokeStyle = "rgba(56, 68, 88, 0.9)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(nx, ny, bw, bh, 4);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#e6ecf5";
      ctx.font = '500 10px "IBM Plex Mono", monospace';
      ctx.fillText(n.label, n.x * w, n.y * h - 5);
      ctx.fillStyle = "#768296";
      ctx.font = '400 8.5px "IBM Plex Mono", monospace';
      ctx.fillText(n.sub, n.x * w, n.y * h + 7);
    });
  }

  projCanvases.forEach((item) => drawProjectCanvas(item, 0));
  if (!prefersReduced) {
    let lastP = performance.now();
    function loopProjects(now) {
      const dt = Math.min((now - lastP) / 1000, 0.05);
      lastP = now;
      projCanvases.forEach((item) => drawProjectCanvas(item, dt));
      requestAnimationFrame(loopProjects);
    }
    requestAnimationFrame(loopProjects);
  }

  // 7. Original tiny pixel-art compiler/interpreter sprites
  const palette = {
    ".": null,
    K: "#121722",
    W: "#f4f6f9",
    G: "#5cd6a0",
    C: "#e07a5f",
    B: "#7aa8e8",
    S: "#8a94a6",
    D: "#2b3648",
  };

  const sprites = {
    jvm: [
      [
        ".....CC.....",
        ".....C......",
        "...DDDDDD...",
        "..DGGGGGGD..",
        "..DGWGGWGD..",
        "..DGKGGKGD..",
        "..DGGGGGGD..",
        "..DGGCCGGD..",
        "...DDDDDD...",
        "....D..D....",
        "...DD..DD...",
      ],
      [
        ".....CC.....",
        "......C.....",
        "...DDDDDD...",
        "..DGGGGGGD..",
        "..DGKGGKGD..",
        "..DGKGGKGD..",
        "..DGGGGGGD..",
        "..DGGCCGGD..",
        "...DDDDDD...",
        "...D....D...",
        "..DD....DD..",
      ],
    ],
    lexer: [
      [
        "..D......D..",
        ".DDDDDDDDDD.",
        ".DCCCCCCCCD.",
        ".DCWWCCWWCD.",
        ".DCKKCCKKCD.",
        ".DCCCCCCCCD.",
        ".DDDDDDDDDD.",
        "...D....D...",
        "..DD....DD..",
      ],
      [
        "..D......D..",
        ".DDDDDDDDDD.",
        ".DCCCCCCCCD.",
        ".DCKKCCWWCD.",
        ".DCWWCCKKCD.",
        ".DCCCCCCCCD.",
        ".DDDDDDDDDD.",
        "....D..D....",
        "...DD..DD...",
      ],
    ],
    ast: [
      [
        "....BBBB....",
        "...BWWWWB...",
        "...BKWWKB...",
        "....BBBB....",
        ".....DD.....",
        "..DDDDDDDD..",
        "..D......D..",
        ".GGG....CCC.",
        ".GGG....CCC.",
      ],
      [
        "....BBBB....",
        "...BWWWWB...",
        "...BWWWWB...",
        "....BBBB....",
        ".....DD.....",
        "..DDDDDDDD..",
        "..D......D..",
        ".CCC....GGG.",
        ".CCC....GGG.",
      ],
    ],
    jit: [
      [
        ".....GG.....",
        "....GGGG....",
        "..DDDDDDDD..",
        ".DBBBBBBBBD.",
        ".DBWWBBWWBD.",
        ".DBKKBBKKBD.",
        ".DBBBBBBBBD.",
        "..DDDDDDDD..",
        "...D....D...",
      ],
      [
        "....GGGG....",
        ".....GG.....",
        "..DDDDDDDD..",
        ".DBBBBBBBBD.",
        ".DBWWBBWWBD.",
        ".DBKKBBKKBD.",
        ".DBBCCCCBBD.",
        "..DDDDDDDD..",
        "....D..D....",
      ],
    ],
    sleepy: [
      [
        "........SSS.",
        ".........S..",
        "........SSS.",
        "............",
        "...DDDDDD...",
        "..DGGGGGGD..",
        "..DGKGGKGD..",
        "..DGGGGGGD..",
        "..DGGDDGGD..",
        "...DDDDDD...",
        "....D..D....",
      ],
      [
        "............",
        "......SSS...",
        ".......S....",
        "......SSS...",
        "...DDDDDD...",
        "..DGGGGGGD..",
        "..DGKGGKGD..",
        "..DGGGGGGD..",
        "..DGGDDGGD..",
        "...DDDDDD...",
        "....D..D....",
      ],
    ],
  };

  const spriteEls = Array.from(document.querySelectorAll(".pixel-sprite"));
  let spriteFrame = 0;

  function renderSprites() {
    spriteEls.forEach((canvas) => {
      const name = canvas.getAttribute("data-sprite");
      const frames = sprites[name];
      if (!frames) return;
      const grid = frames[spriteFrame % frames.length];
      const ctx = canvas.getContext("2d");
      const px = 3;
      const gw = grid[0].length * px;
      const gh = grid.length * px;
      const ox = Math.floor((canvas.width - gw) / 2);
      const oy = Math.floor((canvas.height - gh) / 2);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let r = 0; r < grid.length; r++) {
        for (let c = 0; c < grid[r].length; c++) {
          const col = palette[grid[r][c]];
          if (!col) continue;
          ctx.fillStyle = col;
          ctx.fillRect(ox + c * px, oy + r * px, px, px);
        }
      }
    });
  }

  renderSprites();
  if (!prefersReduced) {
    setInterval(() => {
      spriteFrame = (spriteFrame + 1) % 2;
      renderSprites();
    }, 850);
  }
})();
