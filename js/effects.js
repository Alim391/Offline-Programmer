// Visual effects: animated background, cursor glow, ripples, card tilt, confetti, count-up, code highlighting.
(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // ---- Background: connected particles + drifting code glyphs ----
  function initBackground() {
    const c = document.getElementById("bg-canvas");
    const ctx = c.getContext("2d");
    // A calm "chaos" of programming symbols: brackets, operators, keywords drifting and turning in all directions.
    const glyphs = ["{", "}", "[", "]", "(", ")", "<", ">", "</>", "/", "÷", "*", "+", "-", "=", "==", "!=", "<=", ">=", "=>", "->",
      "?", "!", ":", ";", "::", "%", "#", "&&", "||", "&", "|", "^", "~", "@", "$", "λ", "Σ", "π", "∞", "\\n", "0", "1", "01",
      "{ }", "[ ]", "( )", "def", "if", "else", "for", "while", "return", "class", "import", "print()", "len()", "True", "None",
      "let", "const", "fn", "SELECT", "x²", "i++", "/* */", "//", "**", "...", "<div>", "async", "await", "++", "≠", "≤", "≥"];
    let W, H, pts = [], words = [];
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = c.width = innerWidth * dpr; H = c.height = innerHeight * dpr;
      c.style.width = innerWidth + "px"; c.style.height = innerHeight + "px";
      const n = Math.min(70, Math.floor((innerWidth * innerHeight) / 22000));
      pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .35 * dpr, vy: (Math.random() - .5) * .35 * dpr }));
      const nw = Math.min(110, Math.floor((innerWidth * innerHeight) / 13000));
      words = Array.from({ length: nw }, () => {
        const ang = Math.random() * Math.PI * 2, sp = (.08 + Math.random() * .3) * dpr;
        return { x: Math.random() * W, y: Math.random() * H, s: (9 + Math.random() * 22) * dpr, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp,
          r: Math.random() * Math.PI * 2, vr: (Math.random() - .5) * .004, t: glyphs[Math.floor(Math.random() * glyphs.length)],
          a: .04 + Math.random() * .13, ph: Math.random() * Math.PI * 2, hue: Math.random() < .2 ? 1 : 0 };
      });
    }
    resize();
    addEventListener("resize", resize);
    function frame() {
      ctx.clearRect(0, 0, W, H);
      const link = 140 * (W / innerWidth);
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;
      }
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x, dy = pts[i].y - pts[j].y, d = Math.hypot(dx, dy);
          if (d < link) {
            ctx.strokeStyle = `rgba(46,232,143,${(1 - d / link) * .22})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
          }
        }
        ctx.fillStyle = "rgba(120,255,190,.55)";
        ctx.beginPath(); ctx.arc(pts[i].x, pts[i].y, 1.6, 0, Math.PI * 2); ctx.fill();
      }
      const now = performance.now() / 1000;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      for (const w of words) {
        w.x += w.vx; w.y += w.vy; w.r += w.vr;
        const m = 60;
        if (w.x < -m) w.x = W + m; else if (w.x > W + m) w.x = -m;
        if (w.y < -m) w.y = H + m; else if (w.y > H + m) w.y = -m;
        const alpha = w.a * (0.65 + 0.35 * Math.sin(now * 0.8 + w.ph)); // gentle twinkle
        ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(w.r);
        ctx.font = `${w.s}px Consolas, "Fira Code", monospace`;
        ctx.fillStyle = w.hue ? `rgba(160,255,215,${alpha})` : `rgba(46,232,143,${alpha})`;
        ctx.fillText(w.t, 0, 0);
        ctx.restore();
      }
      if (!document.hidden) requestAnimationFrame(frame); else setTimeout(() => requestAnimationFrame(frame), 500);
    }
    if (!reduce) frame();
  }

  // ---- Cursor glow ----
  function initGlow() {
    const g = document.getElementById("glow");
    addEventListener("pointermove", (e) => { g.style.left = e.clientX + "px"; g.style.top = e.clientY + "px"; }, { passive: true });
  }

  // ---- Ripple on buttons ----
  function initRipple() {
    document.addEventListener("pointerdown", (e) => {
      const b = e.target.closest(".btn");
      if (!b || reduce) return;
      const r = b.getBoundingClientRect();
      const s = document.createElement("span");
      const size = Math.max(r.width, r.height);
      s.className = "ripple";
      s.style.width = s.style.height = size + "px";
      s.style.left = e.clientX - r.left - size / 2 + "px";
      s.style.top = e.clientY - r.top - size / 2 + "px";
      b.appendChild(s);
      setTimeout(() => s.remove(), 650);
    });
  }

  // ---- 3D tilt on course cards ----
  function tilt(root) {
    if (reduce) return;
    root.querySelectorAll(".course-card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        card.style.transform = `perspective(900px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg) translateY(-6px)`;
      });
      card.addEventListener("pointerleave", () => { card.style.transform = ""; });
    });
  }

  // ---- Confetti ----
  function confetti(amount) {
    if (reduce) return;
    const c = document.getElementById("confetti");
    const ctx = c.getContext("2d");
    c.width = innerWidth; c.height = innerHeight;
    const colors = ["#2ee88f", "#7af5ff", "#ffd479", "#b6ffd9", "#14b870", "#ffffff"];
    const parts = Array.from({ length: amount || 160 }, () => ({
      x: innerWidth / 2 + (Math.random() - .5) * 200, y: innerHeight * .35,
      vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 4, g: .35 + Math.random() * .2,
      w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, r: Math.random() * Math.PI, vr: (Math.random() - .5) * .3,
      c: colors[Math.floor(Math.random() * colors.length)]
    }));
    let t = 0;
    (function step() {
      ctx.clearRect(0, 0, c.width, c.height);
      for (const p of parts) {
        p.vy += p.g; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c;
        ctx.globalAlpha = Math.max(0, 1 - t / 160);
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
      }
      if (++t < 170) requestAnimationFrame(step); else ctx.clearRect(0, 0, c.width, c.height);
    })();
  }

  // ---- Count-up numbers ----
  function countUp(root) {
    root.querySelectorAll("[data-count]").forEach((el) => {
      const target = parseFloat(el.dataset.count), suffix = el.dataset.suffix || "";
      if (reduce) { el.textContent = target + suffix; return; }
      const t0 = performance.now(), dur = 1100;
      (function step(now) {
        const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        el.textContent = Math.round(target * e) + suffix;
        if (k < 1) requestAnimationFrame(step);
      })(t0);
    });
  }

  // ---- Lightweight syntax highlighting ----
  const KW = {
    python: "def|return|if|elif|else|for|while|in|import|from|as|class|True|False|None|and|or|not|with|try|except|finally|lambda|async|await|pass|break|continue|print|input|int|str|float|bool|type",
    javascript: "const|let|var|function|return|if|else|for|while|of|in|new|class|true|false|null|undefined|typeof|async|await|import|export|from|console|alert|prompt|confirm",
    sql: "SELECT|FROM|WHERE|AND|OR|NOT|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|TABLE|DATABASE|DROP|USE|SHOW|TABLES|DATABASES|DESCRIBE|PRIMARY|KEY|AUTO_INCREMENT|NOT NULL|NULL|UNIQUE|DEFAULT|INT|INTEGER|VARCHAR|TEXT|DATETIME|SERIAL|CHECK|RETURNING|LIKE|IN|BETWEEN|IS|AS|DISTINCT|ORDER|BY|LIMIT|NUMERIC|BOOLEAN|UUID|JSONB|ARRAY|ANY|CAST|INTERVAL|DATE|TIMESTAMPTZ|CURRENT_DATE|CURRENT_TIMESTAMP",
    bash: "docker|run|pull|ps|exec|logs|stop|start|rm|rmi|images|pip|install|python|fastapi|dev|psql|system|prune|compose|build|push|network|volume|inspect|stats|cp|buildx|swarm|service|stack|kubectl|sudo|curl|cd|mkdir|cat|echo",
    dockerfile: "FROM|AS|RUN|CMD|LABEL|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL",
    yaml: "true|false|null|services|image|build|ports|volumes|networks|environment|env_file|depends_on|command|healthcheck|restart|deploy|profiles|secrets|configs|name|apiVersion|kind|metadata|spec|on|jobs|steps|uses|with",
    cpp: "alignas|alignof|auto|bool|break|case|catch|char|class|concept|const|consteval|constexpr|continue|co_await|co_return|co_yield|default|delete|do|double|else|enum|explicit|export|false|final|float|for|friend|if|import|inline|int|long|module|mutable|namespace|new|noexcept|nullptr|operator|override|private|protected|public|requires|return|short|signed|sizeof|static|static_assert|static_cast|dynamic_cast|struct|switch|template|this|throw|true|try|typename|unsigned|using|virtual|void|while|#include|#pragma|#define|#ifndef|#ifdef|#endif",
    csharp: "abstract|as|async|await|base|bool|break|byte|case|catch|char|class|const|continue|decimal|default|delegate|do|double|else|enum|event|explicit|extension|false|finally|float|for|foreach|get|if|implicit|in|init|int|interface|internal|is|lock|long|namespace|new|not|null|object|operator|out|override|params|partial|private|protected|public|readonly|record|ref|required|return|sealed|set|static|string|struct|switch|this|throw|true|try|typeof|using|value|var|virtual|void|when|where|while|with|yield",
    go: "any|bool|break|byte|case|chan|const|continue|default|defer|else|error|fallthrough|false|float64|for|func|go|if|import|int|int64|interface|iota|make|map|nil|package|range|return|rune|select|string|struct|switch|true|type|uint8|var|append|len|cap|new|copy|close|delete|panic|recover",
    html: ""
  };
  function highlight(root) {
    root.querySelectorAll(".code").forEach((box) => {
      const lang = (box.querySelector(".code-head span").textContent || "").toLowerCase();
      const code = box.querySelector("code");
      const key = lang === "js" ? "javascript" : lang;
      const src = code.textContent;
      const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      let re;
      if (key === "html") {
        re = /(<!--[\s\S]*?-->)|("[^"]*")|(<\/?[a-zA-Z!][a-zA-Z0-9-]*)/g;
        code.innerHTML = tokenize(src, re, ["tok-c", "tok-s", "tok-k"], esc);
        return;
      }
      if (!KW[key]) return;
      const comment = key === "sql" ? "--[^\\n]*" : (["javascript", "cpp", "csharp", "go"].includes(key) ? "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/" : "#[^\\n]*");
      re = new RegExp(`(${comment})|("(?:[^"\\\\]|\\\\.)*"|'(?:[^'\\\\]|\\\\.)*'|\`[^\`]*\`)|(\\b\\d+(?:\\.\\d+)?\\b)|((?:\\b|(?=#))(?:${KW[key]})\\b)`, key === "sql" ? "gi" : "g");
      code.innerHTML = tokenize(src, re, ["tok-c", "tok-s", "tok-n", "tok-k"], esc);
    });
  }
  function tokenize(src, re, classes, esc) {
    let out = "", last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      const gi = m.slice(1).findIndex((g) => g !== undefined);
      out += `<span class="${classes[gi]}">${esc(m[0])}</span>`;
      last = m.index + m[0].length;
      if (m[0].length === 0) re.lastIndex++;
    }
    return out + esc(src.slice(last));
  }

  // ---- Typewriter ----
  function typewriter(el, lines) {
    let li = 0, ci = 0, del = false;
    (function step() {
      if (!el.isConnected) return;
      const s = lines[li];
      el.textContent = s.slice(0, ci);
      if (!del && ci < s.length) ci++;
      else if (!del) { del = true; return setTimeout(step, 1600); }
      else if (ci > 0) ci--;
      else { del = false; li = (li + 1) % lines.length; }
      setTimeout(step, del ? 28 : 65);
    })();
  }

  window.FX = { initBackground, initGlow, initRipple, tilt, confetti, countUp, highlight, typewriter };
})();
