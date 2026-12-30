// Offline checks for tasks whose answer is a text: shell commands, Dockerfile, YAML (Compose, Kubernetes, CI) or a
// short answer. A task test is { check: "<JS expression>", label: "что проверяется" }; the expression sees the
// parsed answer through the helpers below. The same file runs in the browser and in tools/validate_lessons.js.
//   text        ans("137", "код 137")  — the whole answer equals one of the variants
//   all         has(re|str), code, lines
//   bash        cmd("docker run", c => ...), at("docker run"), cmds
//   dockerfile  D.has("RUN", /re/), D.at(...), D.from, D.stage("build"), D.last, D.env, D.exec("CMD") ...
//   yaml        y (first document), docs (all documents), svc("web")
(function (root) {
  const LANGS = ["bash", "dockerfile", "yaml", "text"];
  const squash = (s) => String(s ?? "").toLowerCase().replace(/ё/g, "е").replace(/[«»"'`]/g, "").replace(/\s+/g, " ").replace(/[.;,\s]+$/, "").trim();
  const strip = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
  const rel = (p) => { const s = strip(String(p)); return s === "." || s === "./" ? "." : s.replace(/^\.\//, ""); };

  // ---------- shell ----------
  function tokenize(src) {
    const out = []; let cur = [], w = null, i = 0;
    const word = () => { if (w !== null) cur.push(w); w = null; };
    const end = (sep) => { word(); if (cur.length) out.push({ words: cur, sep }); cur = []; };
    src = src.replace(/\r/g, "").replace(/\\\n/g, " ");
    while (i < src.length) {
      const ch = src[i];
      if (ch === "'") { const j = src.indexOf("'", i + 1); if (j < 0) throw new Error("Не закрыта кавычка '"); w = (w ?? "") + src.slice(i + 1, j); i = j + 1; }
      else if (ch === '"') {
        w = w ?? ""; i++;
        while (i < src.length && src[i] !== '"') { if (src[i] === "\\" && /["\\$`]/.test(src[i + 1] || "")) i++; w += src[i++]; }
        if (i >= src.length) throw new Error('Не закрыта кавычка "'); i++;
      } else if (ch === "$" && src[i + 1] === "(") {
        let d = 0, j = i + 1;
        do { if (src[j] === "(") d++; if (src[j] === ")") d--; j++; } while (d && j < src.length);
        w = (w ?? "") + src.slice(i, j); i = j;
      } else if (ch === "\\") { w = (w ?? "") + (src[i + 1] || ""); i += 2; }
      else if (ch === "#" && w === null) { while (i < src.length && src[i] !== "\n") i++; }
      else if (ch === "\n" || ch === ";") { end(ch); i++; }
      else if (ch === "&" && src[i + 1] === "&") { end("&&"); i += 2; }
      else if (ch === "|") { const two = src[i + 1] === "|"; end(two ? "||" : "|"); i += two ? 2 : 1; }
      else if (/\s/.test(ch)) { word(); i++; }
      else { w = (w ?? "") + ch; i++; }
    }
    end("\n");
    return out;
  }
  // Long forms and synonyms -> the short classic name.
  const ALIAS = [["docker container ls", "docker ps"], ["docker container list", "docker ps"], ["docker container ps", "docker ps"],
    ["docker image ls", "docker images"], ["docker image list", "docker images"], ["docker image rm", "docker rmi"], ["docker image remove", "docker rmi"],
    ["docker container inspect", "docker inspect"], ["docker image inspect", "docker inspect"], ["docker container", "docker"],
    ["docker image build", "docker build"], ["docker image pull", "docker pull"], ["docker image push", "docker push"], ["docker image tag", "docker tag"],
    ["docker image history", "docker history"], ["docker image save", "docker save"], ["docker image load", "docker load"],
    ["docker-compose", "docker compose"], ["docker volume remove", "docker volume rm"], ["docker network remove", "docker network rm"], ["docker volume list", "docker volume ls"], ["docker network list", "docker network ls"]];
  const GROUPS = ["compose", "network", "volume", "system", "buildx", "context", "stack", "service", "swarm", "node", "secret", "config", "scout", "builder", "manifest", "image", "plugin"];
  const BOOL = {
    "docker run": "d detach i interactive t tty P publish-all rm init privileged read-only no-healthcheck oom-kill-disable q quiet",
    "docker create": "i interactive t tty P publish-all rm init privileged read-only no-healthcheck",
    "docker exec": "d detach i interactive t tty privileged",
    "docker ps": "a all q quiet s size l latest no-trunc", "docker images": "a all q quiet digests no-trunc tree",
    "docker logs": "f follow t timestamps details", "docker rm": "f force v volumes l link", "docker rmi": "f force no-prune",
    "docker build": "q quiet no-cache pull push load rm force-rm squash check", "docker buildx build": "q quiet no-cache pull push load check", "docker buildx bake": "no-cache pull push load print check",
    "docker buildx create": "use bootstrap append", "docker stats": "a all no-stream no-trunc", "docker cp": "a archive L follow-link q quiet", "docker start": "a attach i interactive",
    "docker inspect": "s size", "docker history": "no-trunc q quiet H human", "docker pull": "a all-tags q quiet", "docker push": "a all-tags q quiet",
    "docker login": "password-stdin", "docker network create": "internal attachable ingress ipv6 config-only", "docker network ls": "q quiet no-trunc", "docker volume ls": "q quiet",
    "docker volume rm": "f force", "docker volume prune": "a all f force", "docker system prune": "a all f force volumes", "docker image prune": "a all f force", "docker container prune": "f force", "docker prune": "f force", "docker builder prune": "a all f force", "docker buildx prune": "a all f force", "docker network prune": "f force", "docker system df": "v verbose",
    "docker network disconnect": "f force", "docker compose up": "d detach build no-build force-recreate no-deps wait remove-orphans no-start watch w abort-on-container-exit abort-on-container-failure no-recreate V renew-anon-volumes quiet-pull",
    "docker compose down": "v volumes remove-orphans", "docker compose logs": "f follow t timestamps no-color no-log-prefix", "docker compose ps": "a all q quiet services orphans", "docker compose build": "no-cache pull push q quiet with-dependencies",
    "docker compose exec": "d detach T no-tty privileged i interactive t tty", "docker compose run": "d detach rm no-deps P service-ports T no-tty build i interactive use-aliases remove-orphans q quiet", "docker compose config": "q quiet services images volumes networks profiles no-interpolate variables environment", "docker compose watch": "no-up quiet prune",
    "docker compose pull": "q quiet ignore-pull-failures include-deps", "docker compose rm": "f force s stop v volumes", "docker compose push": "q quiet", "docker compose restart": "no-deps", "docker compose events": "json",
    "docker stack deploy": "prune with-registry-auth d detach q quiet", "docker service create": "d detach q quiet read-only init tty t", "docker service update": "d detach q quiet force rollback init read-only", "docker service ls": "q quiet", "docker service scale": "d detach", "docker service rollback": "d detach q quiet", "docker service logs": "f follow t timestamps", "docker swarm join-token": "q quiet rotate", "docker swarm init": "autolock force-new-cluster",
    kubectl: "A all-namespaces f-none w watch it i t stdin tty follow", curl: "I i s S f L k v sS fsS fsSL head silent fail location verbose insecure"
  };
  const SHORT = {
    "docker run": { d: "detach", i: "interactive", t: "tty", p: "publish", P: "publish-all", v: "volume", e: "env", m: "memory", u: "user", w: "workdir", h: "hostname", l: "label", c: "cpu-shares" },
    "docker exec": { d: "detach", i: "interactive", t: "tty", e: "env", u: "user", w: "workdir" },
    "docker build": { t: "tag", f: "file", o: "output", q: "quiet" }, "docker logs": { f: "follow", t: "timestamps", n: "tail" },
    "docker ps": { a: "all", q: "quiet", f: "filter", n: "last", l: "latest", s: "size" }, "docker images": { a: "all", q: "quiet", f: "filter" },
    "docker rm": { f: "force", v: "volumes" }, "docker rmi": { f: "force" }, "docker stop": { t: "time", s: "signal" }, "docker restart": { t: "time", s: "signal" }, "docker kill": { s: "signal" }, "docker inspect": { f: "format", s: "size" }, "docker system df": { v: "verbose" },
    "docker save": { o: "output" }, "docker load": { i: "input" }, "docker login": { u: "username", p: "password" }, "docker update": { m: "memory" }, "docker commit": { a: "author", m: "message", c: "change" },
    "docker network create": { d: "driver", o: "opt" }, "docker volume create": { d: "driver", o: "opt" }, "docker volume rm": { f: "force" },
    "docker compose up": { d: "detach", w: "watch", t: "timeout" }, "docker compose down": { v: "volumes", t: "timeout" }, "docker compose logs": { f: "follow", t: "timestamps", n: "tail" }, "docker compose exec": { d: "detach", T: "no-tty", u: "user", e: "env", w: "workdir" },
    "docker compose run": { d: "detach", e: "env", u: "user", v: "volume", p: "publish", w: "workdir", P: "service-ports", T: "no-tty" }, "docker compose ps": { a: "all", q: "quiet" }, "docker compose rm": { f: "force", s: "stop", v: "volumes" }, "docker compose config": { q: "quiet" },
    "docker stack deploy": { c: "compose-file", d: "detach" }, "docker service create": { p: "publish", e: "env", d: "detach", u: "user", w: "workdir", l: "label" }, "docker service logs": { f: "follow", n: "tail" }, kubectl: { n: "namespace", f: "filename", o: "output", l: "selector", A: "all-namespaces", c: "container", w: "watch", i: "stdin", t: "tty", k: "kustomize" }
  };
  SHORT["docker create"] = SHORT["docker run"]; SHORT["docker buildx build"] = SHORT["docker build"]; SHORT["docker buildx bake"] = { f: "file" };
  for (const n of ["system prune", "image prune", "prune", "builder prune", "buildx prune", "volume prune", "network prune"]) SHORT["docker " + n] = { a: "all", f: "force" };
  const COMPOSE_GLOBAL = { f: "file", p: "project-name", file: "file", "project-name": "project-name", profile: "profile", "env-file": "env-file", "project-directory": "project-directory", progress: "progress", ansi: "ansi" };

  function parseCmd({ words, sep }) {
    let w = words.slice(); const assign = {}, flags = [];
    while (w.length && /^[A-Za-z_]\w*=/.test(w[0])) { const k = w.shift(); assign[k.split("=")[0]] = k.slice(k.indexOf("=") + 1); }
    if (w[0] === "sudo") w.shift();
    for (const [a, b] of ALIAS) { const p = a.split(" "); if (p.every((x, i) => w[i] === x)) { w = [...b.split(" "), ...w.slice(p.length)]; break; } }
    let name = w.shift() || "";
    if (name === "docker") {
      if (/^-(H|c)$|^--(host|context)$/.test(w[0] || "")) { flags.push([/H|host/.test(w[0]) ? "host" : "context", w[1]]); w.splice(0, 2); }
      let sub = w[0] && !w[0].startsWith("-") ? w.shift() : "";
      if (sub) name += " " + sub;
      if (sub === "compose") while (w[0] && w[0].startsWith("-")) {
        const m = w.shift().match(/^--?([\w-]+)(?:=(.*))?$/), k = m && COMPOSE_GLOBAL[m[1]];
        if (!k) break;
        flags.push([k, m[2] !== undefined ? m[2] : w.shift()]);
      }
      if (GROUPS.includes(sub) && w[0] && !w[0].startsWith("-")) name += " " + w.shift();
    }
    const bool = new Set((BOOL[name] || "").split(" ")), short = SHORT[name] || {}, pos = [];
    const stopAtPos = /^docker (run|create|exec|compose exec|compose run|service create)$/.test(name);
    const known = name.startsWith("docker") || name === "kubectl";
    while (w.length) {
      const x = w.shift();
      if (x === "--") { pos.push(...w); break; }
      if (!known || !/^-./.test(x)) { pos.push(x); if (known && stopAtPos) { pos.push(...w); break; } continue; }
      const long = x.match(/^--([\w-]+)(?:=([\s\S]*))?$/);
      if (long) {
        const isBool = bool.has(long[1]);
        flags.push([long[1], long[2] !== undefined ? (isBool ? long[2] !== "false" : long[2]) : isBool || !w.length ? true : w.shift()]);
        continue;
      }
      let s = x.slice(1);
      while (s) {
        const c = s[0]; s = s.slice(1);
        const k = short[c] || c;
        if (bool.has(c)) { flags.push([k, true]); continue; }
        flags.push([k, s ? s.replace(/^=/, "") : w.length ? w.shift() : true]); s = "";
      }
    }
    const vals = (k) => flags.filter((f) => f[0] === k || (k === "network" && f[0] === "net")).map((f) => f[1]);
    const c = {
      name, pos, flags, assign, sep, words, text: words.join(" "), vals,
      on: (...ks) => ks.every((k) => vals(k).some((v) => v !== false && v !== undefined)),
      v: (k) => vals(k).slice(-1)[0],
      is: (k, ...vs) => vs.map(String).includes(String(vals(k).slice(-1)[0])),
      env: (k) => { const e = vals("env").map(String).reverse().find((x) => x.split("=")[0] === k); return e === undefined ? undefined : e.includes("=") ? e.slice(k.length + 1) : null; },
      port: (h, ct) => vals("publish").some((p) => portEq(p, h, ct)),
      // Volume or bind mount given with -v or --mount. Returns { type, src, ro } or null.
      mount: (src, dst) => {
        for (const v of vals("volume").map(String)) {
          const p = v.split(":"); const [s, d, o] = p.length === 1 ? ["", p[0], ""] : p;
          if (srcEq(src, s) && strip(d) === strip(dst)) return { type: /^[./~$]/.test(s) ? "bind" : "volume", src: s, ro: /(^|,)ro(,|$)/.test(o || "") };
        }
        for (const v of vals("mount").map(String)) {
          const m = {}; v.split(",").forEach((x) => { const [k, ...r] = x.split("="); m[k] = r.length ? r.join("=") : "true"; });
          const s = m.source ?? m.src ?? "", d = m.target ?? m.destination ?? m.dst ?? "";
          if (srcEq(src, s) && strip(d) === strip(dst)) return { type: m.type || "volume", src: s, ro: [m.readonly, m.ro].some((q) => q === "true" || q === "1") };
        }
        return null;
      },
      args: pos.slice(1).join(" ")
    };
    return c;
  }
  function srcEq(want, s) {
    if (want instanceof RegExp) return want.test(s);
    const n = (x) => rel(String(x).replace(/^\$\(pwd\)|^\$\{PWD\}|^\$PWD/, "."));
    return n(want) === n(s);
  }
  function portEq(p, h, ct) {
    if (p && typeof p === "object") return String(p.published ?? "") === String(h) && String(p.target) === String(ct);
    const s = String(p).replace(/\/tcp$/, "").replace(/^0\.0\.0\.0:/, "");
    return s === `${h}:${ct}`;
  }

  // ---------- Dockerfile ----------
  function dockerfile(src) {
    const L = src.replace(/\r/g, "").split("\n"), steps = [];
    for (let i = 0; i < L.length; i++) {
      let line = L[i];
      if (!line.trim() || /^\s*#/.test(line)) continue;
      while (/\\\s*$/.test(line) && i + 1 < L.length) {
        line = line.replace(/\\\s*$/, " ");
        do { i++; } while (i < L.length - 1 && (/^\s*#/.test(L[i]) || !L[i].trim()));
        line += (L[i] || "").trim();
      }
      const here = line.match(/<<-?\s*["']?(\w+)["']?/); let body = "";
      if (here) { i++; while (i < L.length && L[i].trim() !== here[1]) body += L[i++] + "\n"; if (i >= L.length) throw new Error("Нет завершающей строки " + here[1]); }
      const m = line.trim().match(/^([A-Za-z]+)(?:\s+([\s\S]*))?$/);
      if (!m) throw new Error("Непонятная строка: " + line.trim());
      const op = m[1].toUpperCase(); let arg = (m[2] || "").replace(/\s+/g, " ").trim(); const flags = [];
      if (!/^(FROM|RUN|CMD|LABEL|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL|MAINTAINER)$/.test(op)) throw new Error("Нет такой инструкции: " + m[1]);
      if (/^(FROM|COPY|ADD|RUN|HEALTHCHECK)$/.test(op)) { let f; while ((f = arg.match(/^--([\w-]+)(?:=(\S+))?\s*/))) { flags.push([f[1], f[2] ?? true]); arg = arg.slice(f[0].length); } }
      let json = null;
      if (/^\[/.test(arg)) { try { json = JSON.parse(arg); } catch (e) { if (/^(CMD|ENTRYPOINT)$/.test(op)) throw new Error(op + ": в квадратных скобках нужны двойные кавычки и запятые"); } }
      if (json && !json.every((x) => typeof x === "string")) json = null;
      steps.push({ op, arg, flags, json, body, full: arg + (body ? "\n" + body : ""), flag: (k) => (flags.filter((f) => f[0] === k).slice(-1)[0] || [])[1] });
    }
    if (!steps.length) throw new Error("Dockerfile пустой");
    const view = (list) => {
      const hit = (op, re) => (s) => s.op === op && (re === undefined || (re instanceof RegExp ? re.test(s.full) : s.arg === re));
      const lastOf = (op) => list.filter((s) => s.op === op).slice(-1)[0];
      const env = {}; const args = {};
      list.forEach((s) => {
        if (s.op === "ENV") {
          if (/^[\w.]+=/.test(s.arg)) (s.arg.match(/[\w.]+=(?:"(?:[^"\\]|\\.)*"|'[^']*'|\S)*/g) || []).forEach((p) => { env[p.split("=")[0]] = p.slice(p.indexOf("=") + 1).replace(/^(["'])([\s\S]*)\1$/, "$2"); });
          else { const p = s.arg.split(" "); env[p[0]] = p.slice(1).join(" "); }
        }
        if (s.op === "ARG") s.arg.split(" ").forEach((p) => { args[p.split("=")[0]] = p.includes("=") ? p.slice(p.indexOf("=") + 1).replace(/^(["'])([\s\S]*)\1$/, "$2") : null; });
      });
      const wd = lastOf("WORKDIR"), us = lastOf("USER");
      return {
        steps: list, env, args, workdir: wd && strip(wd.arg), user: us && us.arg,
        all: (op) => list.filter((s) => s.op === op), last: undefined,
        has: (op, re) => list.some(hit(op, re)), at: (op, re) => list.findIndex(hit(op, re)),
        count: (op) => list.filter((s) => s.op === op).length,
        before: (a, b) => { const i = list.findIndex(hit(...a)), j = list.findIndex(hit(...b)); return i >= 0 && j >= 0 && i < j; },
        // Exec-form array of the last CMD/ENTRYPOINT, or null when it is missing or in shell form.
        exec: (op) => { const s = lastOf(op); return s ? s.json : null; },
        words: (op) => { const s = lastOf(op); return s ? (s.json || s.arg.split(" ")).join(" ") : ""; },
        // Index of COPY/ADD src... dst (paths compared without "./" and a trailing "/"; dst "." equals WORKDIR).
        copy: (src, dst, from) => {
          let cwd = "/";
          for (let i = 0; i < list.length; i++) {
            const s = list[i];
            if (s.op === "WORKDIR") cwd = s.arg.startsWith("/") ? strip(s.arg) : strip(cwd) + "/" + s.arg;
            if (s.op !== "COPY" && s.op !== "ADD") continue;
            const p = (s.json || s.arg.split(" ")).slice(); const d = p.pop();
            const abs = (x) => { const r = rel(x); return r.startsWith("/") ? r : r === "." ? strip(cwd) : (cwd === "/" ? "" : strip(cwd)) + "/" + r; };
            const srcs = p.map(rel), okSrc = (Array.isArray(src) ? src : [src]).every((x) => (x instanceof RegExp ? srcs.some((q) => x.test(q)) : srcs.includes(rel(x))));
            const base = Array.isArray(src) || src instanceof RegExp ? "" : rel(src).split("/").pop();
            const okDst = dst === undefined || abs(d) === abs(dst) || (base && base !== "." && abs(d) + "/" + base === abs(dst)) || (base && base !== "." && abs(d) === abs(dst) + "/" + base);
            const f = s.flag("from");
            if (okSrc && okDst && (from === undefined ? true : String(f ?? "") === String(from))) return i;
          }
          return -1;
        }
      };
    };
    const D = view(steps), stages = []; let cur = null;
    steps.forEach((s) => { if (s.op === "FROM") { cur = []; stages.push(cur); } if (cur) cur.push(s); });
    D.from = stages.map((l) => { const s = l[0], p = s.arg.split(" "); return { image: p[0], as: /^as$/i.test(p[1] || "") ? p[2] : undefined, platform: s.flag("platform") }; });
    if (!D.from.length) throw new Error("Нет инструкции FROM");
    lintStages(stages, D.from);
    D.stages = stages.map(view);
    D.stage = (n) => D.stages[typeof n === "number" ? n : D.from.findIndex((f) => f.as === n)] || view([]);
    D.last = D.stages[D.stages.length - 1];
    return D;
  }

  // Mistakes with which a real build (or start) fails, whatever the task asks for.
  function lintStages(stages, from) {
    const SYSTEM_USERS = /^(\d+|root|nobody|node|nginx|nonroot|postgres|redis|www-data|daemon|caddy|\$.*)$/;
    stages.forEach((list, n) => {
      const own = from[n].as, parent = from.slice(0, n).some((f) => f.as && f.as === from[n].image);
      let copied = parent, user = parent;
      list.forEach((s) => {
        const src = s.flag("from");
        if ((s.op === "COPY" || s.op === "ADD") && src !== undefined && own && src === own) throw new Error("Этап " + own + " копирует файлы сам у себя: не хватает нового FROM");
        if (s.op === "COPY" || s.op === "ADD") copied = true;
        if (s.op !== "RUN") { if (s.op === "USER" && !user && !SYSTEM_USERS.test(s.arg.split(":")[0])) throw new Error("Пользователь " + s.arg + " не создан: нужна команда useradd или adduser"); return; }
        const text = [s.arg, s.flag("mount") || "", s.raw || ""].join(" ");
        if (/useradd|adduser|\/etc\/passwd/.test(text)) user = true;
        if (!copied && !/type=bind/.test(text) && /pip3? install[^&|;]*(-r|--requirement)|\bnpm (ci|run build)\b|\bgo build\b/.test(text)) throw new Error("Файлы для этой команды ещё не скопированы в этап: " + s.arg);
      });
    });
  }

  // ---------- YAML ----------
  // Compose merge tags (!override, !reset): the value is read as if the tag were not there.
  function loadYaml(code) {
    const Y = root.jsyaml, pass = (d) => d;
    const types = ["!override", "!reset"].flatMap((tag) => ["mapping", "sequence", "scalar"].map((kind) => new Y.Type(tag, { kind, construct: kind === "scalar" ? (d) => (d === "null" || d === "~" || d === "" ? null : d) : pass })));
    return Y.loadAll(code, null, { schema: Y.DEFAULT_SCHEMA.extend(types) });
  }
  function service(y, name) {
    const s = (y && y.services && y.services[name]) || null, r = s || {};
    const list = (v) => (v == null ? [] : Array.isArray(v) ? v : typeof v === "object" ? Object.keys(v) : [v]);
    const words = (v) => (Array.isArray(v) ? v.join(" ") : String(v ?? ""));
    return {
      ok: !!s, raw: r, image: r.image, build: typeof r.build === "string" ? { context: r.build } : r.build || null, command: words(r.command), entrypoint: words(r.entrypoint),
      env: (k) => { const e = r.environment; if (Array.isArray(e)) { const f = e.map(String).find((x) => x.split("=")[0] === k); return f === undefined ? undefined : f.slice(k.length + 1); } return e && k in e ? String(e[k] ?? "") : undefined; },
      envFile: list(r.env_file).map((x) => (x && x.path) || x).map(rel),
      port: (h, c) => list(r.ports).some((p) => portEq(p, h, c)), ports: list(r.ports),
      expose: list(r.expose).map(String),
      vol: (src, dst) => {
        for (const v of list(r.volumes)) {
          if (typeof v === "object") { if (srcEq(src, v.source ?? "") && strip(String(v.target)) === strip(dst)) return { type: v.type, ro: !!v.read_only }; continue; }
          const p = String(v).split(":"), [a, b, o] = p.length === 1 ? ["", p[0], ""] : p;
          if (srcEq(src, a) && strip(b) === strip(dst)) return { type: /^[./~$]/.test(a) ? "bind" : "volume", ro: /(^|,)ro(,|$)/.test(o || "") };
        }
        return null;
      },
      // undefined — no dependency; otherwise the condition.
      dep: (n) => { const d = r.depends_on; if (Array.isArray(d)) return d.includes(n) ? "service_started" : undefined; return d && d[n] !== undefined ? (d[n] || {}).condition || "service_started" : undefined; },
      nets: list(r.networks), profiles: list(r.profiles), secrets: list(r.secrets).map((x) => (x && x.source) || x),
      health: r.healthcheck ? { ...r.healthcheck, text: words(r.healthcheck.test) } : null,
      deploy: r.deploy || {}
    };
  }

  function scope(lang, code) {
    code = String(code || "");
    const lines = code.replace(/\r/g, "").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
    const S = { code, lines, has: (x) => (x instanceof RegExp ? x.test(lines.join("\n")) : lines.join("\n").includes(x)), hasLine: (...xs) => xs.every((x) => lines.includes(x)) };
    S.ans = (...vs) => { const a = squash(lines.join(" ")); return vs.some((v) => (v instanceof RegExp ? v.test(a) : squash(v) === a)); };
    if (lang === "bash") {
      S.cmds = tokenize(code).map(parseCmd);
      S.cmd = (name, f) => S.cmds.some((c) => c.name === name && (!f || f(c)));
      S.at = (name, f) => S.cmds.findIndex((c) => c.name === name && (!f || f(c)));
      S.order = (...i) => i.every((x, k) => x >= 0 && (!k || x > i[k - 1]));
    }
    if (lang === "dockerfile") S.D = dockerfile(code);
    if (lang === "text" && /^\s*(server|location|http|upstream)\b[^\n]*\{/m.test(code)) {
      const n = (re) => (lines.join("\n").match(re) || []).length;
      if (n(/\{/g) !== n(/\}/g)) throw new Error("Число открывающих и закрывающих фигурных скобок не совпадает");
    }
    if (lang === "yaml") {
      if (/^\s*\t/m.test(code)) throw new Error("В YAML нельзя делать отступы табуляцией, нужны пробелы");
      S.docs = loadYaml(code).filter((d) => d != null); S.y = S.docs[0] || {};
      if (typeof S.y !== "object") throw new Error("Это пока не YAML-структура вида «ключ: значение»");
      S.docs.forEach((d) => { if (d.kind && d.metadata && !d.apiVersion) throw new Error("У объекта " + d.kind + " не указан apiVersion"); });
      if (S.y.jobs) {
        if (!("on" in S.y)) throw new Error("Не указано, когда запускать: нет ключа on");
        Object.entries(S.y.jobs || {}).forEach(([k, j]) => { if (!j || (!j["runs-on"] && !j.uses)) throw new Error("У задачи " + k + " нет runs-on"); });
      }
      S.svc = (n) => service(S.y, n);
      S.kind = (k, n) => S.docs.find((d) => d.kind === k && (!n || (d.metadata || {}).name === n)) || {};
    }
    return S;
  }

  function check(lang, code, tests) {
    let S, parseError = "";
    if (!String(code || "").trim()) parseError = "Ответ пока пустой";
    else try { S = scope(lang, code); } catch (e) { parseError = e.message; }
    return tests.map((t) => {
      let pass = false, error = parseError;
      if (S) try { pass = !!new Function(...Object.keys(S), "return (" + t.check + ");")(...Object.values(S)); } catch (e) { pass = false; if (root.TEXTCHECK_DEBUG) error = e.message; }
      return { pass, label: t.label || t.check, error };
    });
  }
  root.TextCheck = { check, langs: LANGS, scope };
})(typeof window !== "undefined" ? window : globalThis);
