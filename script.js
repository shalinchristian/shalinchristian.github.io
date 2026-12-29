(function () {
  "use strict";

  const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const GITHUB_USER = "shalinchristian";
  const CACHE_PREFIX = "gh_repo_v2_";
  const RATE_LIMIT_KEY = "gh_rl_v2";
  const CACHE_TTL_MS = 30 * 60 * 1000;

  // 1. Mobile nav
  const navToggle = document.querySelector(".nav-toggle");
  const mobileNav = document.querySelector(".mobile-nav");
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

  // 2. Nav spy
  const navLinks = Array.from(document.querySelectorAll(".nav-links a"));
  const sections = Array.from(document.querySelectorAll("main section[id]"));
  if ("IntersectionObserver" in window && sections.length && navLinks.length) {
    const spy = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          navLinks.forEach((a) => {
            a.classList.toggle("active", a.getAttribute("href") === "#" + e.target.id);
          });
        });
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 }
    );
    sections.forEach((sec) => spy.observe(sec));
  }

  // 3. Staggered Bento card fade-in
  const bentoCards = Array.from(document.querySelectorAll(".bento-card"));
  if (!prefersReduced && "IntersectionObserver" in window) {
    bentoCards.forEach((card) => card.classList.add("is-hidden"));
    const cardObs = new IntersectionObserver(
      (entries) => {
        let batchIdx = 0;
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          const card = e.target;
          card.style.transitionDelay = Math.min(batchIdx * 65, 260) + "ms";
          card.classList.remove("is-hidden");
          card.classList.add("is-visible");
          cardObs.unobserve(card);
          batchIdx += 1;
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.05 }
    );
    bentoCards.forEach((c) => cardObs.observe(c));
  }

  // 4. Slowly rotating 3D wireframe AST in hero background (pauses off-screen)
  const astCanvas = document.getElementById("ast-hero-canvas");
  if (astCanvas) {
    const ctx = astCanvas.getContext("2d");

    // Abstract Syntax Tree nodes in 3D normalized space
    const treeNodes = [
      { id: 0, x: 0, y: -1.15, z: 0, label: "CompilationUnit" },
      { id: 1, x: -0.78, y: -0.45, z: 0.35, label: "ClassDecl" },
      { id: 2, x: 0.78, y: -0.45, z: -0.35, label: "Import" },
      { id: 3, x: -1.15, y: 0.3, z: -0.25, label: "MethodDecl" },
      { id: 4, x: -0.35, y: 0.35, z: 0.85, label: "FieldDecl" },
      { id: 5, x: 0.55, y: 0.3, z: -0.75, label: "TypeRef" },
      { id: 6, x: 1.15, y: 0.32, z: 0.35, label: "Symbol" },
      { id: 7, x: -1.35, y: 1.05, z: 0.3, label: "Block" },
      { id: 8, x: -0.75, y: 1.08, z: -0.7, label: "Return" },
      { id: 9, x: -0.1, y: 1.02, z: 0.65, label: "Expr" },
      { id: 10, x: 0.72, y: 1.05, z: -0.2, label: "0xCAFEBABE" },
    ];
    const treeEdges = [
      [0, 1], [0, 2],
      [1, 3], [1, 4],
      [2, 5], [2, 6],
      [3, 7], [3, 8],
      [4, 9], [5, 10],
      [1, 5], [3, 9],
    ];
    const opcodes = ["aload_0", "invokespecial", "iload_1", "iadd", "ireturn", "0xCAFEBABE"];

    let visible = true;
    let raf = 0;
    let angle = 0.35;
    let lastTs = 0;

    function drawAST() {
      const rect = astCanvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const tw = Math.round(rect.width * dpr);
      const th = Math.round(rect.height * dpr);
      if (astCanvas.width !== tw || astCanvas.height !== th) {
        astCanvas.width = tw;
        astCanvas.height = th;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const w = rect.width;
      const h = rect.height;
      ctx.clearRect(0, 0, w, h);

      const compact = w < 820;
      const cx = compact ? w * 0.76 : w * 0.74;
      const cy = h * 0.5;
      const scale = compact ? Math.min(w, h) * 0.24 : Math.min(w, h) * 0.3;

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const tilt = 0.22;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      const projected = treeNodes.map((n) => {
        const rx = n.x * cosA - n.z * sinA;
        const rz = n.x * sinA + n.z * cosA;
        const ry = n.y * cosT - rz * sinT;
        const rz2 = n.y * sinT + rz * cosT;
        const depth = 3.6 / (3.6 - rz2);
        return {
          x: cx + rx * scale * depth,
          y: cy + ry * scale * depth,
          depth,
          label: n.label,
        };
      });

      // Subtle edges
      treeEdges.forEach(([a, b]) => {
        const pa = projected[a];
        const pb = projected[b];
        const alpha = Math.min(0.36, Math.max(0.12, ((pa.depth + pb.depth) * 0.5 - 0.65) * 0.34));
        ctx.strokeStyle = "rgba(143, 175, 203, " + alpha.toFixed(3) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pa.x, pa.y);
        ctx.lineTo(pb.x, pb.y);
        ctx.stroke();
      });

      // Nodes + faint mono labels on front-most nodes
      projected.forEach((p, idx) => {
        const alpha = Math.min(0.72, Math.max(0.24, (p.depth - 0.68) * 0.68));
        ctx.fillStyle = "rgba(18, 22, 21, 0.9)";
        ctx.strokeStyle = "rgba(143, 175, 203, " + alpha.toFixed(3) + ")";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 3.2 * p.depth, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (!compact && (idx === 0 || idx === 1 || idx === 3 || idx === 10)) {
          ctx.font = '400 10px "IBM Plex Mono", monospace';
          ctx.fillStyle = "rgba(166, 173, 169, " + Math.min(0.68, alpha * 0.88).toFixed(3) + ")";
          ctx.fillText(p.label, p.x + 8, p.y + 3);
        }
      });

      // Quiet ambient bytecode column on far right edge (desktop only)
      if (!compact) {
        ctx.font = '400 10px "IBM Plex Mono", monospace';
        opcodes.forEach((op, i) => {
          const y = h * 0.2 + ((i * 58 + angle * 42) % (h * 0.65));
          ctx.fillStyle = "rgba(143, 175, 203, 0.18)";
          ctx.fillText(op, w - 118, y);
        });
      }
    }

    function loopAST(now) {
      raf = 0;
      if (document.hidden || !visible || prefersReduced) return;
      const dt = Math.min((now - lastTs) / 1000, 0.05);
      lastTs = now;
      angle += dt * 0.11;
      drawAST();
      raf = requestAnimationFrame(loopAST);
    }

    function syncAST() {
      if (!document.hidden && visible && !prefersReduced) {
        if (!raf) {
          lastTs = performance.now();
          raf = requestAnimationFrame(loopAST);
        }
      } else if (raf) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    }

    if ("IntersectionObserver" in window) {
      new IntersectionObserver((es) => {
        visible = es[0].isIntersecting;
        syncAST();
      }, { threshold: 0.05 }).observe(astCanvas);
    }
    document.addEventListener("visibilitychange", syncAST);
    window.addEventListener("resize", drawAST);
    drawAST();
    syncAST();
  }

  // 5. Live GitHub projects + calm dynamic language diagrams
  function ecosystemHint(lang, blob) {
    const l = String(lang || "").toLowerCase();
    if (l === "java") return blob.includes("spring") ? { label: "Spring", sub: "JVM" } : { label: "Java", sub: "JVM" };
    if (l === "c#") return blob.includes("asp.net") ? { label: "ASP.NET", sub: "C#" } : { label: "C#", sub: ".NET" };
    if (l === "php") return { label: "PHP", sub: "server" };
    if (l === "python") return blob.includes("pandas") || blob.includes("analytics") ? { label: "Python", sub: "pandas" } : { label: "Python", sub: "runtime" };
    if (l === "javascript") return blob.includes("react") ? { label: "React", sub: "JS" } : { label: "JS", sub: "client" };
    if (l === "typescript") return { label: "TS", sub: "typed" };
    return { label: (lang || "Core").slice(0, 8), sub: "module" };
  }

  function buildDiagramConfig(repo, isFeatured) {
    const blob = ((repo.topics || []).join(" ") + " " + (repo.description || "")).toLowerCase();
    let entries = [];
    if (repo.languageBytes && typeof repo.languageBytes === "object") {
      const pairs = Object.entries(repo.languageBytes).filter(([, b]) => b > 0).sort((a, b) => b[1] - a[1]);
      const total = pairs.reduce((s, [, b]) => s + b, 0);
      if (total > 0) {
        entries = pairs.map(([lang, b]) => ({
          lang,
          share: b / total,
          pct: Math.max(1, Math.round((b / total) * 100)) + "%",
        }));
      }
    }
    if (!entries.length) {
      entries = [{ lang: repo.primaryLanguage || repo.language || repo.fallbackLang || "Code", share: 0.65, pct: null }];
    }
    const maxNodes = isFeatured ? 4 : 3;
    const nodes = [];
    const used = new Set();
    for (const e of entries) {
      if (nodes.length >= maxNodes - 1) break;
      const hint = ecosystemHint(e.lang, blob);
      if (used.has(hint.label)) continue;
      used.add(hint.label);
      nodes.push({ label: hint.label, sub: e.pct || hint.sub, share: e.share });
    }
    const extras = [
      { test: "postgres", label: "Postgres", sub: "DB" },
      { test: "mysql", label: "MySQL", sub: "DB" },
      { test: "sql server", label: "SQL Srv", sub: "DB" },
      { test: "react", label: "React", sub: "UI" },
      { test: "power bi", label: "PowerBI", sub: "dash" },
    ];
    for (const ex of extras) {
      if (nodes.length >= maxNodes) break;
      if (blob.includes(ex.test) && !used.has(ex.label)) {
        used.add(ex.label);
        nodes.push({ label: ex.label, sub: ex.sub, share: 0.25 });
      }
    }
    for (const fb of [{ label: "src", sub: "in", share: 0.25 }, { label: "core", sub: "run", share: 0.4 }, { label: "out", sub: "build", share: 0.25 }]) {
      if (nodes.length >= 3) break;
      if (!used.has(fb.label)) nodes.push(fb);
    }
    return { nodes };
  }

  let projItems = [];
  let projRaf = 0;
  let lastProjTs = 0;
  let projObs = null;

  function drawProj(item, dt) {
    const { canvas, ctx, cfg } = item;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const tw = Math.round(rect.width * dpr);
    const th = Math.round(rect.height * dpr);
    if (canvas.width !== tw || canvas.height !== th) {
      canvas.width = tw;
      canvas.height = th;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = rect.width;
    const h = rect.height;
    ctx.clearRect(0, 0, w, h);

    if (!prefersReduced) item.phase = (item.phase + dt * (item.hovered ? 0.34 : 0.14)) % 1;

    const count = cfg.nodes.length;
    const padX = Math.max(38, w * 0.14);
    const stepX = count > 1 ? (w - padX * 2) / (count - 1) : 0;
    const cy = h * 0.5;

    ctx.strokeStyle = "rgba(240, 239, 235, 0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padX, cy);
    ctx.lineTo(w - padX, cy);
    ctx.stroke();

    const px = padX + (w - padX * 2) * item.phase;
    ctx.fillStyle = "#8fafcb";
    ctx.beginPath();
    ctx.arc(px, cy, 2.2, 0, Math.PI * 2);
    ctx.fill();

    const bw = Math.min(72, Math.max(50, (w - 30) / count - 12));
    const bh = 32;
    cfg.nodes.forEach((n, i) => {
      const cx = count > 1 ? padX + i * stepX : w * 0.5;
      ctx.fillStyle = "#121615";
      ctx.strokeStyle = i === 0 ? "rgba(143, 175, 203, 0.55)" : "rgba(240, 239, 235, 0.14)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 5);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillStyle = "#f0efeb";
      ctx.font = '500 9.5px "IBM Plex Mono", monospace';
      ctx.fillText(n.label, cx, cy - 5);
      ctx.fillStyle = "#a6ada9";
      ctx.font = '400 8px "IBM Plex Mono", monospace';
      ctx.fillText(n.sub, cx, cy + 6);
    });
  }

  function loopProj(now) {
    projRaf = 0;
    if (document.hidden || prefersReduced) return;
    if (!projItems.some((i) => i.visible)) return;
    const dt = Math.min((now - lastProjTs) / 1000, 0.05);
    lastProjTs = now;
    projItems.forEach((i) => { if (i.visible) drawProj(i, dt); });
    projRaf = requestAnimationFrame(loopProj);
  }

  function syncProj() {
    if (!document.hidden && !prefersReduced && projItems.some((i) => i.visible)) {
      if (!projRaf) {
        lastProjTs = performance.now();
        projRaf = requestAnimationFrame(loopProj);
      }
    } else if (projRaf) {
      cancelAnimationFrame(projRaf);
      projRaf = 0;
    }
  }

  function initProjectCanvases(repos) {
    if (projObs) projObs.disconnect();
    projItems = Array.from(document.querySelectorAll(".project-canvas")).map((canvas, idx) => {
      const card = canvas.closest(".project-card");
      const isFeatured = card && card.classList.contains("project-featured");
      const repo = repos && repos[idx] ? repos[idx] : {
        name: canvas.dataset.project || "project",
        fallbackLang: canvas.dataset.lang || "",
        description: card ? (card.querySelector(".body-copy")?.textContent || "") : "",
        topics: [],
      };
      const item = {
        canvas,
        ctx: canvas.getContext("2d"),
        cfg: buildDiagramConfig(repo, isFeatured),
        phase: (idx * 0.25) % 1,
        hovered: false,
        visible: true,
      };
      if (card) {
        card.addEventListener("mouseenter", () => { item.hovered = true; });
        card.addEventListener("mouseleave", () => { item.hovered = false; });
      }
      drawProj(item, 0);
      return item;
    });
    if ("IntersectionObserver" in window) {
      projObs = new IntersectionObserver((es) => {
        es.forEach((e) => {
          const it = projItems.find((p) => p.canvas === e.target);
          if (it) it.visible = e.isIntersecting;
        });
        syncProj();
      }, { threshold: 0.05 });
      projItems.forEach((it) => projObs.observe(it.canvas));
    }
    syncProj();
  }

  document.addEventListener("visibilitychange", syncProj);
  window.addEventListener("resize", () => projItems.forEach((i) => drawProj(i, 0)));
  initProjectCanvases(null);

  function readCache(k) {
    try {
      const raw = sessionStorage.getItem(k);
      if (!raw) return null;
      const p = JSON.parse(raw);
      if (p && p.exp > Date.now()) return p.val;
    } catch (_) {}
    return null;
  }

  function writeCache(k, val, ttl) {
    try { sessionStorage.setItem(k, JSON.stringify({ val, exp: Date.now() + ttl })); } catch (_) {}
  }

  async function fetchTimeout(url, ms) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), ms);
    try { return await fetch(url, { signal: ctrl.signal }); } finally { clearTimeout(timer); }
  }

  async function loadLiveProjects() {
    const endpoints = [
      "https://api.kremilly.com/github?user=" + GITHUB_USER,
      "https://gh-pinned-repos.egoist.dev/?username=" + GITHUB_USER,
    ];
    let pinned = null;
    for (const url of endpoints) {
      try {
        const res = await fetchTimeout(url, 5500);
        if (!res.ok) continue;
        const raw = await res.json();
        const list = Array.isArray(raw) ? raw : raw.data || raw.pins || [];
        const norm = list.map((item) => ({
          name: item.repo || item.name,
          description: item.description || item.desc || "",
          language: item.language || item.primaryLanguage || "",
          topics: Array.isArray(item.topics) ? item.topics : [],
          link: item.link || item.url || item.html_url,
          homepage: (item.homepage || item.home || "").trim() || null,
        })).filter((r) => r.name && r.link);
        if (norm.length) { pinned = norm; break; }
      } catch (_) {}
    }
    if (!pinned) return;

    const rl = readCache(RATE_LIMIT_KEY);
    let limited = Boolean(rl && rl > Date.now());
    const enriched = [];
    for (const repo of pinned) {
      let ownerRepo = null;
      try {
        const parts = new URL(repo.link).pathname.split("/").filter(Boolean);
        if (parts.length >= 2) ownerRepo = parts.slice(0, 2).join("/");
      } catch (_) {}
      const cached = ownerRepo ? readCache(CACHE_PREFIX + ownerRepo) : null;
      if (cached) { enriched.push({ ...repo, ...cached }); continue; }
      if (!ownerRepo || limited) { enriched.push(repo); continue; }
      try {
        const metaRes = await fetchTimeout("https://api.github.com/repos/" + ownerRepo, 4500);
        if (metaRes.status === 403 || metaRes.status === 429) {
          limited = true;
          writeCache(RATE_LIMIT_KEY, Date.now() + 600000, 600000);
          enriched.push(repo);
          continue;
        }
        let homepage = repo.homepage;
        let primaryLanguage = repo.language;
        let topics = repo.topics;
        let languageBytes = null;
        if (metaRes.ok) {
          const meta = await metaRes.json();
          homepage = (meta.homepage || "").trim() || homepage || null;
          if (meta.language) primaryLanguage = meta.language;
          if (Array.isArray(meta.topics) && meta.topics.length) topics = meta.topics;
          const langRes = await fetchTimeout("https://api.github.com/repos/" + ownerRepo + "/languages", 4500);
          if (langRes.ok) languageBytes = await langRes.json();
        }
        const extra = { homepage, primaryLanguage, topics, languageBytes };
        writeCache(CACHE_PREFIX + ownerRepo, extra, CACHE_TTL_MS);
        enriched.push({ ...repo, ...extra });
      } catch (_) { enriched.push(repo); }
    }

    const grid = document.getElementById("projects-grid");
    if (!grid) return;
    grid.innerHTML = "";
    enriched.forEach((repo, idx) => {
      const isFeatured = idx === 0;
      const article = document.createElement("article");
      article.className = isFeatured ? "bento-card project-card project-featured is-visible" : "bento-card project-card is-visible";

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
      if (repo.primaryLanguage || repo.language) {
        const badge = document.createElement("span");
        badge.className = "project-language";
        badge.textContent = repo.primaryLanguage || repo.language;
        titleRow.appendChild(badge);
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
      repoLink.innerHTML = 'REPOSITORY <span class="arrow-right" aria-hidden="true">→</span>';
      links.appendChild(repoLink);

      if (repo.homepage) {
        const liveLink = document.createElement("a");
        liveLink.href = repo.homepage;
        liveLink.target = "_blank";
        liveLink.rel = "noreferrer";
        liveLink.className = "live-link";
        liveLink.innerHTML = '<span class="live-dot" aria-hidden="true"></span>LIVE SITE';
        links.appendChild(liveLink);
      }

      content.appendChild(links);
      article.appendChild(visual);
      article.appendChild(content);
      grid.appendChild(article);
    });
    initProjectCanvases(enriched);
  }

  loadLiveProjects();

  // 6. Certificate lightbox
  const lightbox = document.getElementById("cert-lightbox");
  const certLinks = Array.from(document.querySelectorAll(".cert-thumb"));
  if (lightbox && certLinks.length) {
    const lightboxImg = lightbox.querySelector(".lightbox-img");
    const lightboxLink = lightbox.querySelector(".lightbox-link");
    const lightboxClose = lightbox.querySelector(".lightbox-close");
    let lastCert = null;

    function openLightbox(link) {
      const thumb = link.querySelector("img");
      lastCert = link;
      lightboxImg.src = link.dataset.cert;
      lightboxImg.alt = thumb ? thumb.alt : "";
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
    lightbox.addEventListener("click", (e) => { if (e.target === lightbox) closeLightbox(); });
    document.addEventListener("keydown", (e) => { if (!lightbox.hidden && e.key === "Escape") closeLightbox(); });
  }
})();
