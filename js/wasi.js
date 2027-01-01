// A small WASI (preview 1) system for wasm programs: files in memory, output and input through callbacks.
// The Go compiler and linker run on it, and so do the learner's compiled C++ and Go programs.
(function () {
  const E = { OK: 0, BADF: 8, EXIST: 20, INVAL: 28, ISDIR: 31, NOENT: 44, NOSYS: 52, NOTDIR: 54, NOTEMPTY: 55, SPIPE: 70 };
  const DIR = 3, FILE = 4, CHAR = 2;
  const enc = new TextEncoder(), dec = new TextDecoder();
  class Exit extends Error { constructor(code) { super("exit " + code); this.code = code; } }

  const split = (p) => { const out = []; for (const s of p.split("/")) { if (s === "..") out.pop(); else if (s && s !== ".") out.push(s); } return out; };
  const isDir = (n) => n instanceof Map;

  // Folder = Map(name -> node); file = { data: Uint8Array, size }.
  class FS {
    constructor() { this.root = new Map([["tmp", new Map()]]); }
    find(path) { let n = this.root; for (const s of split(path)) { if (!isDir(n)) return undefined; n = n.get(s); if (!n) return undefined; } return n; }
    parent(path) { const s = split(path), name = s.pop(); return [this.find(s.join("/")), name]; }
    write(path, data) {
      const s = split(path), name = s.pop(); let n = this.root;
      for (const d of s) { if (!n.has(d)) n.set(d, new Map()); n = n.get(d); }
      if (typeof data === "string") data = enc.encode(data);
      n.set(name, { data, size: data.length });
    }
    read(path) { const f = this.find(path); return f && !isDir(f) ? f.data.subarray(0, f.size) : null; }
    untar(buf, prefix = "") {
      for (let o = 0; o + 512 <= buf.length;) {
        const str = (a, n) => { const b = buf.subarray(o + a, o + a + n); const z = b.indexOf(0); return dec.decode(z < 0 ? b : b.subarray(0, z)); };
        const name = str(0, 100); if (!name) break;
        const size = parseInt(str(124, 12), 8) || 0, type = str(156, 1), pre = str(345, 155);
        if (type === "0" || type === "") this.write(prefix + (pre ? pre + "/" : "") + name, buf.subarray(o + 512, o + 512 + size));
        o += 512 + Math.ceil(size / 512) * 512;
      }
    }
  }

  // opts: { args, env, fs, stdout(bytes), stderr(bytes), stdin() -> Uint8Array | null (end of input), sleep(ms) }
  function run(module, opts) {
    const { fs, args = [], env = {} } = opts;
    let mem, view;
    const dv = () => (view && view.buffer === mem.buffer ? view : (view = new DataView(mem.buffer)));
    const u8 = (p, n) => new Uint8Array(mem.buffer, p, n);
    const str = (p, n) => dec.decode(u8(p, n));
    const fds = [{ tty: 0 }, { tty: 1 }, { tty: 2 }, { node: fs.root, path: "" }];
    let pending = null; // input that did not fit into the previous read
    const now = () => BigInt(Math.round((performance.timeOrigin + performance.now()) * 1e6));
    const mono = () => BigInt(Math.round(performance.now() * 1e6));
    const inos = new WeakMap(); let ino = 1n;
    const inode = (n) => { if (!inos.has(n)) inos.set(n, ino++); return inos.get(n); };
    const resolve = (fd, p, n) => { const d = fds[fd]; return d && isDir(d.node) ? d.path + "/" + str(p, n) : null; };
    const stat = (p, n) => {
      const v = dv(); for (let i = 0; i < 64; i += 8) v.setBigUint64(p + i, 0n, true);
      v.setBigUint64(p + 8, n.tty === undefined ? inode(n) : 0n, true);
      v.setUint8(p + 16, n.tty !== undefined ? CHAR : isDir(n) ? DIR : FILE); v.setBigUint64(p + 24, 1n, true);
      v.setBigUint64(p + 32, BigInt(isDir(n) || n.tty !== undefined ? 0 : n.size), true);
    };
    const list = (items, ptrs, buf) => { for (const s of items) { dv().setUint32(ptrs, buf, true); ptrs += 4; const b = enc.encode(s + "\0"); u8(buf, b.length).set(b); buf += b.length; } return E.OK; };
    const sizes = (items, n, size) => { dv().setUint32(n, items.length, true); dv().setUint32(size, items.reduce((a, s) => a + enc.encode(s).length + 1, 0), true); return E.OK; };
    const envs = Object.entries(env).map(([k, v]) => k + "=" + v);
    const vecs = (p, n) => { const out = [], v = dv(); for (let i = 0; i < n; i++) out.push([v.getUint32(p + i * 8, true), v.getUint32(p + i * 8 + 4, true)]); return out; };

    function put(f, at, chunk) {
      const end = at + chunk.length;
      if (end > f.data.length || !f.own) { const d = new Uint8Array(Math.max(end, f.size, Math.min(f.data.length * 2, f.data.length + (1 << 24)), 256)); d.set(f.data.subarray(0, f.size)); f.data = d; f.own = true; }
      f.data.set(chunk, at); f.size = Math.max(f.size, end);
    }
    function write(fd, iovs, n, at, res) {
      const d = fds[fd]; if (!d) return E.BADF;
      let total = 0;
      if (d.tty !== undefined) {
        const parts = vecs(iovs, n).map(([p, l]) => u8(p, l)); total = parts.reduce((a, b) => a + b.length, 0);
        const all = new Uint8Array(total); let o = 0; for (const b of parts) { all.set(b, o); o += b.length; }
        if (total) (fd === 2 ? opts.stderr : opts.stdout)(all);
      } else {
        if (isDir(d.node)) return E.ISDIR;
        let pos = at ?? (d.append ? d.node.size : d.pos);
        for (const [p, l] of vecs(iovs, n)) { put(d.node, pos, u8(p, l)); pos += l; total += l; }
        if (at === undefined) d.pos = pos;
      }
      dv().setUint32(res, total, true); return E.OK;
    }
    function read(fd, iovs, n, at, res) {
      const d = fds[fd]; if (!d) return E.BADF;
      let total = 0;
      if (d.tty !== undefined) {
        const room = vecs(iovs, n).filter(([, l]) => l);
        if (room.length && !pending) pending = opts.stdin();
        for (const [p, l] of room) { if (!pending) break; const k = Math.min(l, pending.length); u8(p, k).set(pending.subarray(0, k)); total += k; pending = k < pending.length ? pending.subarray(k) : null; }
      } else {
        if (isDir(d.node)) return E.ISDIR;
        let pos = at ?? d.pos;
        for (const [p, l] of vecs(iovs, n)) { const k = Math.max(0, Math.min(l, d.node.size - pos)); u8(p, k).set(d.node.data.subarray(pos, pos + k)); pos += k; total += k; if (k < l) break; }
        if (at === undefined) d.pos = pos;
      }
      dv().setUint32(res, total, true); return E.OK;
    }

    const api = {
      args_sizes_get: (n, s) => sizes(args, n, s), args_get: (p, b) => list(args, p, b),
      environ_sizes_get: (n, s) => sizes(envs, n, s), environ_get: (p, b) => list(envs, p, b),
      clock_res_get: (_, p) => { dv().setBigUint64(p, 1000n, true); return E.OK; },
      clock_time_get: (id, _, p) => { dv().setBigUint64(p, id === 0 ? now() : mono(), true); return E.OK; },
      random_get: (p, n) => { for (let i = 0; i < n; i += 65536) { const b = new Uint8Array(Math.min(65536, n - i)); crypto.getRandomValues(b); u8(p + i, b.length).set(b); } return E.OK; },
      proc_exit: (code) => { throw new Exit(code); }, proc_raise: () => { throw new Exit(134); }, sched_yield: () => E.OK,
      fd_write: (fd, i, n, r) => write(fd, i, n, undefined, r), fd_pwrite: (fd, i, n, at, r) => write(fd, i, n, Number(at), r),
      fd_read: (fd, i, n, r) => read(fd, i, n, undefined, r), fd_pread: (fd, i, n, at, r) => read(fd, i, n, Number(at), r),
      fd_close: (fd) => { if (!fds[fd]) return E.BADF; delete fds[fd]; return E.OK; },
      fd_renumber: (a, b) => { if (!fds[a]) return E.BADF; fds[b] = fds[a]; delete fds[a]; return E.OK; },
      fd_seek: (fd, off, whence, p) => {
        const d = fds[fd]; if (!d) return E.BADF; if (d.tty !== undefined) return E.SPIPE; if (isDir(d.node)) return E.ISDIR;
        const pos = Number(off) + (whence === 0 ? 0 : whence === 1 ? d.pos : d.node.size); if (pos < 0) return E.INVAL;
        d.pos = pos; dv().setBigUint64(p, BigInt(pos), true); return E.OK;
      },
      fd_tell: (fd, p) => { const d = fds[fd]; if (!d) return E.BADF; if (d.tty !== undefined) return E.SPIPE; dv().setBigUint64(p, BigInt(d.pos), true); return E.OK; },
      fd_fdstat_get: (fd, p) => {
        const d = fds[fd]; if (!d) return E.BADF; const v = dv();
        v.setUint8(p, d.tty !== undefined ? CHAR : isDir(d.node) ? DIR : FILE); v.setUint8(p + 1, 0); v.setUint16(p + 2, d.append ? 1 : 0, true);
        // A terminal has no seek and tell rights: that is how C programs see they write to a terminal and show each line at once.
        const rights = d.tty !== undefined ? 0x1fffffffn & ~0x24n : 0x1fffffffn;
        v.setBigUint64(p + 8, rights, true); v.setBigUint64(p + 16, 0x1fffffffn, true); return E.OK;
      },
      fd_filestat_get: (fd, p) => { const d = fds[fd]; if (!d) return E.BADF; stat(p, d.tty !== undefined ? d : d.node); return E.OK; },
      fd_filestat_set_size: (fd, n) => { const d = fds[fd]; if (!d || !d.node || isDir(d.node)) return E.BADF; n = Number(n); const f = d.node; if (n > f.size) put(f, f.size, new Uint8Array(n - f.size)); f.size = n; return E.OK; },
      fd_allocate: () => E.OK,
      fd_prestat_get: (fd, p) => { if (fd !== 3 || !fds[3]) return E.BADF; dv().setUint32(p, 0, true); dv().setUint32(p + 4, 1, true); return E.OK; },
      fd_prestat_dir_name: (fd, p) => { if (fd !== 3) return E.BADF; u8(p, 1)[0] = 47; return E.OK; },
      fd_readdir: (fd, buf, len, cookie, res) => {
        const d = fds[fd]; if (!d) return E.BADF; if (!isDir(d.node)) return E.NOTDIR;
        const items = [[".", d.node], ["..", d.node], ...d.node]; let used = 0;
        for (let i = Number(cookie); i < items.length && used < len; i++) {
          const name = enc.encode(items[i][0]), rec = new Uint8Array(24 + name.length), v = new DataView(rec.buffer);
          v.setBigUint64(0, BigInt(i + 1), true); v.setBigUint64(8, inode(items[i][1]), true); v.setUint32(16, name.length, true); v.setUint8(20, isDir(items[i][1]) ? DIR : FILE); rec.set(name, 24);
          const k = Math.min(rec.length, len - used); u8(buf + used, k).set(rec.subarray(0, k)); used += k;
        }
        dv().setUint32(res, used, true); return E.OK;
      },
      path_open: (fd, _, p, n, oflags, rights, _2, fdflags, res) => {
        const path = resolve(fd, p, n); if (path === null) return E.BADF;
        let node = fs.find(path);
        if (!node) {
          if (!(oflags & 1)) return E.NOENT;
          const [dir, name] = fs.parent(path); if (!isDir(dir)) return E.NOENT;
          node = { data: new Uint8Array(0), size: 0, own: true }; dir.set(name, node);
        } else if (oflags & 4) return E.EXIST;
        if (oflags & 2 && !isDir(node)) return E.NOTDIR;
        if (oflags & 8 && !isDir(node)) { node.size = 0; }
        let k = 4; while (fds[k]) k++;
        fds[k] = { node, pos: 0, path, append: !!(fdflags & 1) };
        dv().setUint32(res, k, true); return E.OK;
      },
      path_filestat_get: (fd, _, p, n, res) => { const path = resolve(fd, p, n); if (path === null) return E.BADF; const f = fs.find(path); if (!f) return E.NOENT; stat(res, f); return E.OK; },
      path_create_directory: (fd, p, n) => { const path = resolve(fd, p, n); if (path === null) return E.BADF; if (fs.find(path)) return E.EXIST; const [d, name] = fs.parent(path); if (!isDir(d)) return E.NOENT; d.set(name, new Map()); return E.OK; },
      path_unlink_file: (fd, p, n) => { const path = resolve(fd, p, n); if (path === null) return E.BADF; const f = fs.find(path); if (!f) return E.NOENT; if (isDir(f)) return E.ISDIR; const [d, name] = fs.parent(path); d.delete(name); return E.OK; },
      path_remove_directory: (fd, p, n) => { const path = resolve(fd, p, n); if (path === null) return E.BADF; const f = fs.find(path); if (!f) return E.NOENT; if (!isDir(f)) return E.NOTDIR; if (f.size) return E.NOTEMPTY; const [d, name] = fs.parent(path); d.delete(name); return E.OK; },
      path_rename: (fd, p, n, fd2, p2, n2) => { const a = resolve(fd, p, n), b = resolve(fd2, p2, n2); if (a === null || b === null) return E.BADF; const f = fs.find(a); if (!f) return E.NOENT; const [d, x] = fs.parent(a), [d2, y] = fs.parent(b); if (!isDir(d2)) return E.NOENT; d.delete(x); d2.set(y, f); return E.OK; },
      poll_oneoff: (subs, out, n, res) => {
        // Each record: userdata u64, tag u8 (0 clock, 1 read, 2 write), then the details.
        const v = dv(); let wait = Infinity, first = 0, count = 0; const ready = [];
        for (let i = 0; i < n; i++) {
          const s = subs + i * 48, tag = v.getUint8(s + 8);
          if (tag !== 0) { ready.push([s, tag]); continue; }
          const id = v.getUint32(s + 16, true); let t = v.getBigUint64(s + 24, true);
          if (v.getUint16(s + 40, true) & 1) t -= id === 0 ? now() : mono();
          const ms = Math.max(0, Number(t) / 1e6);
          if (ms < wait) { wait = ms; first = s; }
        }
        if (!ready.length) {
          if (wait > 0 && wait < Infinity) opts.sleep(wait);
          ready.push([first, 0]);
        }
        const w = dv();
        for (const [s, tag] of ready) { const o = out + count * 32; for (let i = 0; i < 32; i += 8) w.setBigUint64(o + i, 0n, true); w.setBigUint64(o, w.getBigUint64(s, true), true); w.setUint8(o + 10, tag); if (tag === 1) w.setBigUint64(o + 16, 1n, true); count++; }
        w.setUint32(res, count, true); return E.OK;
      }
    };
    const imports = {};
    for (const { module: m, name } of WebAssembly.Module.imports(module)) (imports[m] = imports[m] || {})[name] = api[name] || (/^(fd_(sync|datasync|advise|fdstat_set|filestat_set)|path_filestat_set)/.test(name) ? () => E.OK : () => E.NOSYS);
    const inst = new WebAssembly.Instance(module, imports);
    mem = inst.exports.memory;
    try { inst.exports._start(); return 0; } catch (e) { if (e instanceof Exit) return e.code; throw e; }
  }

  self.Wasi = { FS, run, Exit };
})();
