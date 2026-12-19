(() => {
  "use strict";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  /* ---------- Python highlighter ---------- */
  const KW = /^(def|class|return|async|await|for|in|if|not|is|or|and|None|True|False|break|continue|yield|import|from|as|with|self|super|lambda)$/;
  const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  function highlight(src) {
    const re = /(#[^\n]*)|(f?"(?:[^"\\\n]|\\.)*"|f?'(?:[^'\\\n]|\\.)*')|(@\w+(?:\.\w+)*)|\b(\d+(?:\.\d+)?)\b|\b([A-Za-z_]\w*)\b(\s*\()?/g;
    let out = "", last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      if (m[1]) out += `<span class="tok-c">${esc(m[1])}</span>`;
      else if (m[2]) out += `<span class="tok-s">${esc(m[2])}</span>`;
      else if (m[3]) out += `<span class="tok-d">${esc(m[3])}</span>`;
      else if (m[4]) out += `<span class="tok-n">${m[4]}</span>`;
      else if (m[5]) {
        const w = m[5];
        if (KW.test(w)) out += `<span class="tok-k">${w}</span>`;
        else if (m[6]) out += `<span class="tok-f">${w}</span>`;
        else out += w;
        if (m[6]) out += m[6];
      }
      last = re.lastIndex;
    }
    return out + esc(src.slice(last));
  }
  $$("code.lang-py").forEach((el) => (el.innerHTML = highlight(el.textContent)));

  /* ---------- Nav ---------- */
  const nav = $("#nav");
  const onScrollNav = () => nav.classList.toggle("is-solid", window.scrollY > 40);
  window.addEventListener("scroll", onScrollNav, { passive: true });
  onScrollNav();
  const navLinks = $$(".nav__links a");
  const NAV = { experience: 0, paper2code: 1, hieroglyphics: 1, rov: 1, skills: 2, certifications: 2, contact: 3 };
  const navIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      navLinks.forEach((a, i) => a.classList.toggle("is-active", i === NAV[e.target.id]));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  Object.keys(NAV).forEach((id) => { const el = document.getElementById(id); if (el) navIO.observe(el); });

  /* ---------- Hero title split ---------- */
  const title = $("[data-split]");
  title.innerHTML = title.textContent.trim().split(" ")
    .map((w, i) => `<span class="w"><span style="transition-delay:${0.15 + i * 0.12}s">${w}</span></span>`).join(" ");
  requestAnimationFrame(() => requestAnimationFrame(() => title.classList.add("is-in")));

  /* ---------- Counters ---------- */
  function countUp(el) {
    const to = +el.dataset.count;
    if (reduce) { el.textContent = to; return; }
    const t0 = performance.now(), dur = 1600;
    const tick = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  /* ---------- Reveal ---------- */
  const revealIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in");
      $$("[data-count]", e.target).forEach(countUp);
      revealIO.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
  $$(".reveal").forEach((el, i) => {
    if (el.closest(".hero")) el.style.transitionDelay = `${0.5 + (i % 5) * 0.12}s`;
    revealIO.observe(el);
  });

  /* ---------- Visibility helper: run loops only on screen ---------- */
  function whenVisible(el, start, stop) {
    new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop())).observe(el);
  }

  /* ---------- Hieroglyph field with detections ---------- */
  const GLYPHS = [
    [0x132F9, "S34", "ankh · life"], [0x13080, "D10", "wedjat eye"], [0x131A3, "L1", "scarab · ḫpr"],
    [0x131F3, "N5", "sun · rꜥ"], [0x132B9, "R8", "god · nṯr"], [0x13153, "G17", "owl · m"],
    [0x13000, "A1", "seated man"], [0x13216, "N35", "water · n"], [0x133CF, "X1", "bread · t"],
    [0x1309D, "D36", "forearm · ꜥ"], [0x130C0, "D58", "foot · b"], [0x1313F, "G1", "vulture · ꜣ"],
    [0x131CB, "M17", "reed · i"], [0x13250, "O1", "house · pr"], [0x132AA, "Q3", "stool · p"],
    [0x132F4, "S29", "cloth · s"], [0x1339B, "V28", "wick · ḥ"], [0x13191, "I9", "viper · f"],
    [0x1308B, "D21", "mouth · r"], [0x1337F, "V13", "tether · ṯ"], [0x1320E, "N29", "hill · q"],
    [0x13283, "O34", "bolt · z"], [0x1340D, "Aa1", "placenta · ḫ"], [0x13171, "G43", "quail chick · w"],
    [0x131EF, "N1", "sky · pt"], [0x13050, "B1", "seated woman"], [0x13184, "H6", "feather · mꜣꜥt"],
  ].map(([cp, code, name]) => ({ ch: String.fromCodePoint(cp), code, name }));

  function glyphField(canvas, { cell = 64, alpha = 0.13, maxDet = 4, every = 900, bias = 0.4 } = {}) {
    const ctx = canvas.getContext("2d");
    const base = document.createElement("canvas");
    const bctx = base.getContext("2d");
    let W = 0, H = 0, dpr = 1, cols = 0, rows = 0, grid = [], dets = [], raf = 0, lastSpawn = 0, running = false, cs = cell;

    function layout() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      W = r.width; H = r.height;
      if (!W || !H) return;
      cs = W < 640 ? cell * 0.72 : cell;
      canvas.width = base.width = Math.round(W * dpr);
      canvas.height = base.height = Math.round(H * dpr);
      cols = Math.ceil(W / cs) + 1; rows = Math.ceil(H / cs) + 1;
      grid = [];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) grid.push({ x, y, g: pick(GLYPHS) });
      bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      bctx.clearRect(0, 0, W, H);
      bctx.font = `${cs * 0.56}px "Noto Sans Egyptian Hieroglyphs", "Segoe UI Historic", serif`;
      bctx.textAlign = "center"; bctx.textBaseline = "middle";
      for (const c of grid) {
        bctx.fillStyle = `rgba(236,235,230,${alpha * rand(0.55, 1.25)})`;
        bctx.fillText(c.g.ch, c.x * cs + cs / 2 - cs * 0.3, c.y * cs + cs / 2);
      }
      dets = [];
      draw(performance.now());
    }

    function spawn(t) {
      for (let tries = 0; tries < 12; tries++) {
        const c = pick(grid);
        const px = c.x * cs - cs * 0.3;
        if (px < cs || px > W - cs * 3 || c.y * cs < 80 || c.y * cs > H - cs * 2) continue;
        if (W > 900 && px / W < bias && Math.random() < 0.85) continue;
        if (W <= 900 && bias > 0 && c.y * cs > H * 0.22 && c.y * cs < H * 0.78) continue;
        if (dets.some((d) => Math.abs(d.c.x - c.x) < 4 && Math.abs(d.c.y - c.y) < 2)) continue;
        dets.push({ c, t0: t, life: rand(2600, 3600), conf: rand(0.86, 0.99).toFixed(2) });
        return;
      }
    }

    function draw(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(base, 0, 0, W, H);
      // scan line
      if (!reduce) {
        const sy = ((t / 9000) % 1) * (H + 200) - 100;
        const g = ctx.createLinearGradient(0, sy - 80, 0, sy);
        g.addColorStop(0, "rgba(232,195,122,0)"); g.addColorStop(1, "rgba(232,195,122,.05)");
        ctx.fillStyle = g; ctx.fillRect(0, sy - 80, W, 80);
      }
      ctx.font = `${cs * 0.56}px "Noto Sans Egyptian Hieroglyphs", "Segoe UI Historic", serif`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const d of dets) {
        const age = t - d.t0;
        const kin = Math.min(1, age / 420), kout = Math.max(0, Math.min(1, (d.life - age) / 500));
        const k = Math.min(kin, kout);
        const ease = 1 - Math.pow(1 - kin, 3);
        const cx = d.c.x * cs + cs / 2 - cs * 0.3, cy = d.c.y * cs + cs / 2;
        const half = cs * 0.42 * (1.5 - 0.5 * ease);
        // glyph highlight
        ctx.fillStyle = `rgba(7,8,10,${0.85 * k})`;
        ctx.fillRect(cx - half, cy - half, half * 2, half * 2);
        ctx.fillStyle = `rgba(232,195,122,${k})`;
        ctx.fillText(d.c.g.ch, cx, cy);
        // corner brackets
        ctx.strokeStyle = `rgba(232,195,122,${k})`; ctx.lineWidth = 1.5;
        const L = half * 0.45;
        ctx.beginPath();
        for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const x = cx + sx * half, y = cy + sy * half;
          ctx.moveTo(x - sx * L, y); ctx.lineTo(x, y); ctx.lineTo(x, y - sy * L);
        }
        ctx.stroke();
        ctx.strokeStyle = `rgba(232,195,122,${0.25 * k})`; ctx.lineWidth = 1;
        ctx.strokeRect(cx - half, cy - half, half * 2, half * 2);
        // label
        const label = `${d.c.g.code}  ${d.c.g.name}  ${d.conf}`;
        ctx.font = `500 11px "JetBrains Mono", monospace`;
        ctx.textAlign = "left";
        const tw = ctx.measureText(label).width + 14;
        const lx = cx - half, ly = cy - half - 24;
        ctx.fillStyle = `rgba(232,195,122,${0.95 * k})`;
        ctx.fillRect(lx, ly, tw * Math.min(1, age / 500), 19);
        if (age > 250) { ctx.fillStyle = `rgba(12,12,12,${k})`; ctx.fillText(label, lx + 7, ly + 10); }
        ctx.font = `${cs * 0.56}px "Noto Sans Egyptian Hieroglyphs", "Segoe UI Historic", serif`;
        ctx.textAlign = "center";
      }
    }

    function frame(t) {
      if (!running) return;
      dets = dets.filter((d) => t - d.t0 < d.life);
      if (t - lastSpawn > every && dets.length < maxDet) { spawn(t); lastSpawn = t; }
      draw(t);
      raf = requestAnimationFrame(frame);
    }

    const start = () => { if (reduce || running) return; running = true; raf = requestAnimationFrame(frame); };
    const stop = () => { running = false; cancelAnimationFrame(raf); };

    const init = () => {
      layout();
      if (reduce) { const t = performance.now(); for (let i = 0; i < maxDet; i++) spawn(t - 1000); dets.forEach((d) => (d.life = 1e12)); draw(t); }
      whenVisible(canvas, start, stop);
    };
    let rt;
    window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(layout, 150); });
    (document.fonts ? document.fonts.load('40px "Noto Sans Egyptian Hieroglyphs"', "\u{132F9}").then(init, init) : init());
    document.addEventListener("visibilitychange", () => (document.hidden ? stop() : canvas.getBoundingClientRect().bottom > 0 && start()));
  }
  glyphField($("#glyphs"), { cell: 68, alpha: 0.12, maxDet: 4, every: 850, bias: 0.42 });
  glyphField($("#glyphs2"), { cell: 56, alpha: 0.16, maxDet: 3, every: 1100, bias: 0 });

  /* ---------- Wiresploit pipeline packets ---------- */
  (() => {
    const svg = $(".pipeline__svg"); if (!svg) return;
    const g = $("#packets");
    const NS = "http://www.w3.org/2000/svg";
    const paths = { main: $("#p-main"), live: $("#p-live"), store: $("#p-store") };
    const len = Object.fromEntries(Object.entries(paths).map(([k, p]) => [k, p.getTotalLength()]));
    let pk = [], raf = 0, running = false, last = 0, lastT = 0;
    const make = (route, cls, speed) => {
      const c = document.createElementNS(NS, "circle");
      c.setAttribute("r", "4"); c.setAttribute("class", `pkt ${cls}`);
      g.appendChild(c); pk.push({ c, route, d: 0, speed });
    };
    function frame(t) {
      if (!running) return;
      const dt = Math.min(50, t - (lastT || t)); lastT = t;
      if (t - last > rand(140, 320)) { make("main", "pkt--in", 0.32); last = t; }
      pk = pk.filter((p) => {
        p.d += p.speed * dt;
        const L = len[p.route];
        if (p.d >= L) {
          p.c.remove();
          if (p.route === "main") { make("live", "pkt--live", 0.42); make("store", "pkt--store", 0.18); }
          return false;
        }
        const pt = paths[p.route].getPointAtLength(p.d);
        p.c.setAttribute("cx", pt.x); p.c.setAttribute("cy", pt.y);
        return true;
      });
      raf = requestAnimationFrame(frame);
    }
    if (reduce) {
      [["main", 0.5, "pkt--in"], ["live", 0.6, "pkt--live"], ["store", 0.4, "pkt--store"]].forEach(([r, f, cls]) => {
        make(r, cls, 0); const pt = paths[r].getPointAtLength(len[r] * f);
        pk[pk.length - 1].c.setAttribute("cx", pt.x); pk[pk.length - 1].c.setAttribute("cy", pt.y);
      });
      return;
    }
    whenVisible(svg, () => { if (!running) { running = true; lastT = 0; raf = requestAnimationFrame(frame); } },
      () => { running = false; cancelAnimationFrame(raf); });
  })();

  /* ---------- Live timeline rows ---------- */
  (() => {
    const list = $("#rows"); if (!list) return;
    const rate = $("#rate");
    const BUS = ["UART", "SPI", "I2C", "TCP", "UDP", "UART", "I2C"];
    const NODES = ["pi-a", "pi-b"];
    let clock = Date.now(), timer = 0, count = 0, lastRate = performance.now();
    const hex = (n) => Array.from({ length: n }, () => ((Math.random() * 256) | 0).toString(16).padStart(2, "0")).join(" ");
    const fmt = (ms) => { const d = new Date(ms); return d.toTimeString().slice(0, 8) + "." + String(d.getMilliseconds()).padStart(3, "0"); };
    function row(ts, late) {
      const li = document.createElement("li");
      if (late) li.className = "late";
      li.innerHTML = `<span>${fmt(ts)}</span><span class="bus">${pick(BUS)}</span><span class="node-id">${pick(NODES)}</span><span class="hex">${hex(12)}</span>`;
      return li;
    }
    for (let i = 0; i < 12; i++) { clock += rand(8, 60); list.prepend(row(clock)); }
    if (reduce) return;
    function tick() {
      clock += rand(8, 60); count++;
      if (Math.random() < 0.14 && list.children.length > 4) {
        // late packet: shown now, slotted into its place by timestamp
        list.insertBefore(row(clock - rand(70, 140), true), list.children[2]);
      } else {
        list.prepend(row(clock));
      }
      while (list.children.length > 16) list.lastElementChild.remove();
      const now = performance.now();
      if (now - lastRate > 1000) { rate.textContent = `${Math.round(count * 1000 / (now - lastRate))} pkt/s`; count = 0; lastRate = now; }
      timer = setTimeout(tick, rand(90, 380));
    }
    whenVisible(list, () => { if (!timer) tick(); }, () => { clearTimeout(timer); timer = 0; });
  })();

  /* ---------- Paper-to-Code cinematic ---------- */
  (() => {
    const sec = $("#paper2code"); if (!sec) return;
    const scenes = $$(".scene", sec), steps = $$("#cineSteps li"), titleEl = $("#stageTitle"), typed = $("#typed");
    const TITLES = ["reader.agent · extracting the method", "coder.agent · writing prototype.py", "sandbox · running prototype.py", "critic.agent · reviewing against the paper", "report · claim check"];
    const CODE = `class BasicBlock(nn.Module):
    def __init__(self, c_in, c_out, stride=1):
        super().__init__()
        self.conv1 = nn.Conv2d(c_in, c_out, 3, stride, 1, bias=False)
        self.bn1 = nn.BatchNorm2d(c_out)
        self.conv2 = nn.Conv2d(c_out, c_out, 3, 1, 1, bias=False)
        self.bn2 = nn.BatchNorm2d(c_out)

    def forward(self, x):
        out = F.relu(self.bn1(self.conv1(x)))
        out = self.bn2(self.conv2(out))
        return F.relu(out + x)   # F(x) + x`;
    let cur = -1, shown = -1;
    function update() {
      const r = sec.getBoundingClientRect();
      const total = sec.offsetHeight - window.innerHeight;
      const p = Math.max(0, Math.min(0.9999, -r.top / total));
      const n = scenes.length;
      const s = Math.floor(p * n), local = p * n - s;
      if (s !== cur) {
        cur = s;
        scenes.forEach((el, i) => el.classList.toggle("is-on", i === s));
        steps.forEach((el, i) => { el.classList.toggle("is-on", i === s); el.classList.toggle("is-done", i < s); });
        titleEl.textContent = TITLES[s];
      }
      const chars = s < 1 ? 0 : s > 1 ? CODE.length : Math.round(CODE.length * Math.min(1, local * 1.25));
      if (chars !== shown) { shown = chars; typed.innerHTML = highlight(CODE.slice(0, chars)) + (s === 1 && chars < CODE.length ? '<span class="tok-d">▍</span>' : ""); }
    }
    let ticking = false;
    window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { update(); ticking = false; }); } }, { passive: true });
    window.addEventListener("resize", update);
    update();
  })();

  /* ---------- Live prototype embed (click to load) ---------- */
  $$(".demo").forEach((demo) => {
    $(".demo__play", demo).addEventListener("click", () => {
      const f = document.createElement("iframe");
      f.src = demo.dataset.src; f.title = demo.dataset.title; f.loading = "lazy";
      f.allow = "camera; clipboard-write";
      demo.appendChild(f);
    });
  });
})();
