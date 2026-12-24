"use strict";
/* The files of the program, on a phone. They live in memory and in the browser's own database. A change
   counts as saved only when the database says so: until then the program is told to wait. */
const Files = (() => {
  const dirs = new Set(["/"]), files = new Map(), open = new Map(), dirty = new Set();
  let db, next = 10, waiting = [], busy = false, lost = false; // lost: the browser has closed the database, and only a new start gets it back
  const now = () => Date.now();
  const err = code => Object.assign(new Error(code), { code });
  const clean = p => { const out = []; for (const s of String(p).split("/")) if (s === "..") out.pop(); else if (s && s !== ".") out.push(s); return "/" + out.join("/"); };
  const parent = p => p.slice(0, p.lastIndexOf("/")) || "/";
  const O = { O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_EXCL: 128, O_TRUNC: 512, O_APPEND: 1024, O_DIRECTORY: 65536, O_SYNC: 1052672 };
  const S_DIR = 0o040755, S_FILE = 0o100644;

  const ask = r => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  async function load(name) {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    db = await ask(r);
    db.onversionchange = () => { lost = true; db.close(); };
    db.onclose = () => { lost = true; };
    const t = db.transaction("files").objectStore("files"), [keys, vals] = await Promise.all([ask(t.getAllKeys()), ask(t.getAll())]);
    keys.forEach((k, i) => { files.set(k, { b: vals[i].b, n: vals[i].b.length, at: vals[i].at }); addDirs(parent(k)); });
  }
  function addDirs(p) { for (; !dirs.has(p); p = parent(p)) dirs.add(p); }

  // flush writes everything that changed in one go: all of it is kept, or nothing.
  function flush() {
    return new Promise((ok, no) => { waiting.push([ok, no]); if (!busy) turn(); });
  }
  function turn() {
    const l = waiting; waiting = [];
    const done = e => { busy = false; for (const [ok, no] of l) e ? no(e) : ok(); if (waiting.length) turn(); };
    const paths = [...dirty].filter(p => !p.endsWith(".tmp")); // half-written files are of no use after a restart
    dirty.clear();
    busy = true;
    if (!paths.length) return done();
    if (lost) { paths.forEach(p => dirty.add(p)); return done(err("EIO")); }
    let t;
    try {
      t = db.transaction("files", "readwrite", { durability: "strict" });
      const s = t.objectStore("files");
      for (const p of paths) { const f = files.get(p); if (f) s.put({ b: f.b.slice(0, f.n), at: f.at }, p); else s.delete(p); }
    } catch (e) { lost = true; paths.forEach(p => dirty.add(p)); return done(e); }
    t.oncomplete = () => done();
    t.onabort = () => { lost ||= gone(t.error); paths.forEach(p => dirty.add(p)); done(t.error || err("EIO")); };
  }
  const gone = e => ["InvalidStateError", "UnknownError"].includes(e?.name);
  // check writes something and takes it away again, to see whether the database still does its work.
  function check() {
    return new Promise(ok => {
      if (lost) return ok(false);
      let t;
      try { t = db.transaction("files", "readwrite", { durability: "strict" }); const s = t.objectStore("files"); s.put({ b: new Uint8Array(1), at: 0 }, "/check"); s.delete("/check"); } catch { lost = true; return ok(false); }
      t.oncomplete = () => ok(true); t.onabort = () => { lost ||= gone(t.error); ok(!lost); }; // no room left is not cured by a new start
    });
  }
  const saved = cb => flush().then(() => cb(null), e => { console.warn("not saved:", e); cb(err("EIO")); });

  function room(f, n) {
    if (n <= f.b.length) return;
    const b = new Uint8Array(Math.max(n, f.b.length * 2, 4096)); b.set(f.b.subarray(0, f.n)); f.b = b;
  }
  function stat(p) {
    const f = files.get(p), d = dirs.has(p);
    if (!f && !d) throw err("ENOENT");
    const at = f ? f.at : 0;
    return { dev: 1, ino: 0, mode: d ? S_DIR : S_FILE, nlink: 1, uid: 0, gid: 0, rdev: 0, size: f ? f.n : 0, blksize: 4096, blocks: 0, atimeMs: at, mtimeMs: at, ctimeMs: at, isDirectory: () => d };
  }
  const answer = (cb, f) => { let v; try { v = f(); } catch (e) { return cb(e.code ? e : err("EIO")); } cb(null, v); };
  const handle = fd => { const h = open.get(fd); if (!h) throw err("EBADF"); return h; };
  let line = "";
  const text = new TextDecoder();

  const fs = {
    constants: O,
    writeSync(fd, b) { line += text.decode(b); const l = line.split("\n"); line = l.pop(); l.forEach(x => console.log(x)); return b.length; },
    open(p, flags, mode, cb) {
      answer(cb, () => {
        p = clean(p);
        if (dirs.has(p)) { if (flags & 3) throw err("EISDIR"); const fd = next++; open.set(fd, { p, dir: true }); return fd; }
        let f = files.get(p);
        if (!f) {
          if (!(flags & O.O_CREAT) || !dirs.has(parent(p))) throw err("ENOENT");
          files.set(p, f = { b: new Uint8Array(0), n: 0, at: now() }); dirty.add(p);
        } else if (flags & O.O_CREAT && flags & O.O_EXCL) throw err("EEXIST");
        if (flags & O.O_TRUNC && f.n) { files.set(p, f = { b: new Uint8Array(0), n: 0, at: now() }); dirty.add(p); }
        const fd = next++; open.set(fd, { p, f, at: flags & O.O_APPEND ? f.n : 0 }); return fd;
      });
    },
    close(fd, cb) { answer(cb, () => { handle(fd); open.delete(fd); }); },
    fstat(fd, cb) { answer(cb, () => stat(handle(fd).p)); },
    stat(p, cb) { answer(cb, () => stat(clean(p))); },
    lstat(p, cb) { answer(cb, () => stat(clean(p))); },
    read(fd, buf, off, len, pos, cb) {
      answer(cb, () => {
        const h = handle(fd); if (h.dir) throw err("EISDIR");
        const at = pos ?? h.at, n = Math.max(0, Math.min(len, h.f.n - at));
        buf.set(h.f.b.subarray(at, at + n), off); if (pos == null) h.at += n;
        return n;
      });
    },
    write(fd, buf, off, len, pos, cb) {
      if (fd === 1 || fd === 2) return cb(null, fs.writeSync(fd, buf.subarray(off, off + len)));
      answer(cb, () => {
        const h = handle(fd), at = pos ?? h.at; if (h.dir) throw err("EISDIR");
        room(h.f, at + len); h.f.b.set(buf.subarray(off, off + len), at); h.f.n = Math.max(h.f.n, at + len); h.f.at = now();
        if (pos == null) h.at += len;
        dirty.add(h.p); return len;
      });
    },
    fsync(fd, cb) { cb(null); }, // the rename that follows waits for the database
    ftruncate(fd, n, cb) { answer(cb, () => { const h = handle(fd); room(h.f, n); h.f.b.fill(0, Math.min(n, h.f.n)); h.f.n = n; dirty.add(h.p); }); },
    truncate(p, n, cb) { answer(cb, () => { p = clean(p); const f = files.get(p); if (!f) throw err("ENOENT"); room(f, n); f.b.fill(0, Math.min(n, f.n)); f.n = n; dirty.add(p); }); },
    mkdir(p, mode, cb) { answer(cb, () => { p = clean(p); if (dirs.has(p) || files.has(p)) throw err("EEXIST"); if (!dirs.has(parent(p))) throw err("ENOENT"); dirs.add(p); }); },
    readdir(p, cb) {
      answer(cb, () => {
        p = clean(p); if (!dirs.has(p)) throw err(files.has(p) ? "ENOTDIR" : "ENOENT");
        return [...files.keys(), ...dirs].filter(x => x !== "/" && parent(x) === p).map(x => x.slice(x.lastIndexOf("/") + 1));
      });
    },
    unlink(p, cb) { answer(cb, () => { p = clean(p); if (dirs.has(p)) throw err("EPERM"); if (!files.delete(p)) throw err("ENOENT"); dirty.add(p); }); },
    rmdir(p, cb) { answer(cb, () => { p = clean(p); if (!dirs.has(p)) throw err(files.has(p) ? "ENOTDIR" : "ENOENT"); if ([...files.keys(), ...dirs].some(x => x !== "/" && x !== p && parent(x) === p)) throw err("ENOTEMPTY"); dirs.delete(p); }); },
    rename(a, b, cb) {
      a = clean(a); b = clean(b);
      const f = files.get(a), was = files.get(b);
      if (!f || dirs.has(b)) return cb(err(f ? "EISDIR" : "ENOENT"));
      files.set(b, f); files.delete(a); dirty.add(a); dirty.add(b);
      saved(e => { if (e && files.get(b) === f) { files.set(a, f); if (was) files.set(b, was); else files.delete(b); } cb(e); });
    },
    chmod(p, m, cb) { cb(null); }, fchmod(fd, m, cb) { cb(null); }, chown(p, u, g, cb) { cb(null); }, fchown(fd, u, g, cb) { cb(null); }, lchown(p, u, g, cb) { cb(null); },
    utimes(p, a, m, cb) { answer(cb, () => { const f = files.get(clean(p)); if (f) f.at = m * 1000; }); },
    link(a, b, cb) { cb(err("ENOSYS")); }, symlink(a, b, cb) { cb(err("ENOSYS")); }, readlink(p, cb) { cb(err("EINVAL")); },
  };
  return { fs, load, flush, check, lost: () => lost, pending: () => dirty.size > 0 };
})();

"use strict";
/* The program itself, in the background of the app. The page sends requests, as it would to the program
   on the computer, and gets the answers back. */
globalThis.fs = Files.fs;
globalThis.process = { pid: 1, ppid: 0, getuid: () => 0, getgid: () => 0, geteuid: () => 0, getegid: () => 0, getgroups: () => [], umask: () => 0o022, cwd: () => "/", chdir() {} };
let ready, failed;
const running = new Promise((ok, no) => { ready = ok; failed = no; });
running.catch(() => {});
globalThis.pogoReady = () => { ready(); postMessage({ ready: true }); };
globalThis.pogoFailed = t => { failed(new Error(t)); postMessage({ failed: t }); };

// Two copies working on one list would overwrite each other, so only one may run.
const alone = () => new Promise((ok, no) => {
  if (!navigator.locks) return ok();
  const wait = setTimeout(() => no(new Error("PoGo Manager is open a second time, maybe in Safari. Close that one, then open this again.")), 6000);
  navigator.locks.request("pogo", () => { clearTimeout(wait); ok(); return new Promise(() => {}); });
});

async function start(packed) {
  await alone();
  await Files.load("pogo");
  await new Promise(r => fs.mkdir("/data", 0, () => r()));
  const go = new Go(), wasm = new Response(new Blob([packed]).stream().pipeThrough(new DecompressionStream("gzip")), { headers: { "Content-Type": "application/wasm" } });
  const { instance } = await (WebAssembly.instantiateStreaming ? WebAssembly.instantiateStreaming(wasm, go.importObject) : wasm.arrayBuffer().then(b => WebAssembly.instantiate(b, go.importObject)));
  go.run(instance).then(() => { failed(new Error("stopped")); postMessage({ failed: "The app has stopped. Open it again." }); });
}
onmessage = async e => {
  const m = e.data;
  if (m.check) return postMessage({ id: m.id, ok: await Files.check() });
  if (m.start) { try { await start(m.start); } catch (x) { console.error(x); pogoFailed(x.message || String(x)); } return; }
  try {
    await running;
    const r = await pogoAsk(m.method, m.path, m.body && new Uint8Array(m.body), m.type || "");
    if (Files.pending()) await Files.flush().catch(x => console.warn("not saved:", x));
    postMessage({ id: m.id, status: r.status, head: r.head, body: r.body.buffer, lost: Files.lost() }, [r.body.buffer]);
  } catch (x) { postMessage({ id: m.id, error: x.message || String(x) }); }
};

// Copyright 2018 The Go Authors. All rights reserved.
// Use of this source code is governed by a BSD-style
// license that can be found in the LICENSE file.

"use strict";

(() => {
	const enosys = () => {
		const err = new Error("not implemented");
		err.code = "ENOSYS";
		return err;
	};

	if (!globalThis.fs) {
		let outputBuf = "";
		globalThis.fs = {
			constants: { O_WRONLY: -1, O_RDWR: -1, O_CREAT: -1, O_TRUNC: -1, O_APPEND: -1, O_EXCL: -1, O_DIRECTORY: -1 }, // unused
			writeSync(fd, buf) {
				outputBuf += decoder.decode(buf);
				const nl = outputBuf.lastIndexOf("\n");
				if (nl != -1) {
					console.log(outputBuf.substring(0, nl));
					outputBuf = outputBuf.substring(nl + 1);
				}
				return buf.length;
			},
			write(fd, buf, offset, length, position, callback) {
				if (offset !== 0 || length !== buf.length || position !== null) {
					callback(enosys());
					return;
				}
				const n = this.writeSync(fd, buf);
				callback(null, n);
			},
			chmod(path, mode, callback) { callback(enosys()); },
			chown(path, uid, gid, callback) { callback(enosys()); },
			close(fd, callback) { callback(enosys()); },
			fchmod(fd, mode, callback) { callback(enosys()); },
			fchown(fd, uid, gid, callback) { callback(enosys()); },
			fstat(fd, callback) { callback(enosys()); },
			fsync(fd, callback) { callback(null); },
			ftruncate(fd, length, callback) { callback(enosys()); },
			lchown(path, uid, gid, callback) { callback(enosys()); },
			link(path, link, callback) { callback(enosys()); },
			lstat(path, callback) { callback(enosys()); },
			mkdir(path, perm, callback) { callback(enosys()); },
			open(path, flags, mode, callback) { callback(enosys()); },
			read(fd, buffer, offset, length, position, callback) { callback(enosys()); },
			readdir(path, callback) { callback(enosys()); },
			readlink(path, callback) { callback(enosys()); },
			rename(from, to, callback) { callback(enosys()); },
			rmdir(path, callback) { callback(enosys()); },
			stat(path, callback) { callback(enosys()); },
			symlink(path, link, callback) { callback(enosys()); },
			truncate(path, length, callback) { callback(enosys()); },
			unlink(path, callback) { callback(enosys()); },
			utimes(path, atime, mtime, callback) { callback(enosys()); },
		};
	}

	if (!globalThis.process) {
		globalThis.process = {
			getuid() { return -1; },
			getgid() { return -1; },
			geteuid() { return -1; },
			getegid() { return -1; },
			getgroups() { throw enosys(); },
			pid: -1,
			ppid: -1,
			umask() { throw enosys(); },
			cwd() { throw enosys(); },
			chdir() { throw enosys(); },
		}
	}

	if (!globalThis.path) {
		globalThis.path = {
			resolve(...pathSegments) {
				return pathSegments.join("/");
			}
		}
	}

	if (!globalThis.crypto) {
		throw new Error("globalThis.crypto is not available, polyfill required (crypto.getRandomValues only)");
	}

	if (!globalThis.performance) {
		throw new Error("globalThis.performance is not available, polyfill required (performance.now only)");
	}

	if (!globalThis.TextEncoder) {
		throw new Error("globalThis.TextEncoder is not available, polyfill required");
	}

	if (!globalThis.TextDecoder) {
		throw new Error("globalThis.TextDecoder is not available, polyfill required");
	}

	const encoder = new TextEncoder("utf-8");
	const decoder = new TextDecoder("utf-8");

	globalThis.Go = class {
		constructor() {
			this.argv = ["js"];
			this.env = {};
			this.exit = (code) => {
				if (code !== 0) {
					console.warn("exit code:", code);
				}
			};
			this._exitPromise = new Promise((resolve) => {
				this._resolveExitPromise = resolve;
			});
			this._pendingEvent = null;
			this._scheduledTimeouts = new Map();
			this._nextCallbackTimeoutID = 1;

			const setInt64 = (addr, v) => {
				this.mem.setUint32(addr + 0, v, true);
				this.mem.setUint32(addr + 4, Math.floor(v / 4294967296), true);
			}

			const setInt32 = (addr, v) => {
				this.mem.setUint32(addr + 0, v, true);
			}

			const getInt64 = (addr) => {
				const low = this.mem.getUint32(addr + 0, true);
				const high = this.mem.getInt32(addr + 4, true);
				return low + high * 4294967296;
			}

			const loadValue = (addr) => {
				const f = this.mem.getFloat64(addr, true);
				if (f === 0) {
					return undefined;
				}
				if (!isNaN(f)) {
					return f;
				}

				const id = this.mem.getUint32(addr, true);
				return this._values[id];
			}

			const storeValue = (addr, v) => {
				const nanHead = 0x7FF80000;

				if (typeof v === "number" && v !== 0) {
					if (isNaN(v)) {
						this.mem.setUint32(addr + 4, nanHead, true);
						this.mem.setUint32(addr, 0, true);
						return;
					}
					this.mem.setFloat64(addr, v, true);
					return;
				}

				if (v === undefined) {
					this.mem.setFloat64(addr, 0, true);
					return;
				}

				let id = this._ids.get(v);
				if (id === undefined) {
					id = this._idPool.pop();
					if (id === undefined) {
						id = this._values.length;
					}
					this._values[id] = v;
					this._goRefCounts[id] = 0;
					this._ids.set(v, id);
				}
				this._goRefCounts[id]++;
				let typeFlag = 0;
				switch (typeof v) {
					case "object":
						if (v !== null) {
							typeFlag = 1;
						}
						break;
					case "string":
						typeFlag = 2;
						break;
					case "symbol":
						typeFlag = 3;
						break;
					case "function":
						typeFlag = 4;
						break;
				}
				this.mem.setUint32(addr + 4, nanHead | typeFlag, true);
				this.mem.setUint32(addr, id, true);
			}

			const loadSlice = (addr) => {
				const array = getInt64(addr + 0);
				const len = getInt64(addr + 8);
				return new Uint8Array(this._inst.exports.mem.buffer, array, len);
			}

			const loadSliceOfValues = (addr) => {
				const array = getInt64(addr + 0);
				const len = getInt64(addr + 8);
				const a = new Array(len);
				for (let i = 0; i < len; i++) {
					a[i] = loadValue(array + i * 8);
				}
				return a;
			}

			const loadString = (addr) => {
				const saddr = getInt64(addr + 0);
				const len = getInt64(addr + 8);
				return decoder.decode(new DataView(this._inst.exports.mem.buffer, saddr, len));
			}

			const testCallExport = (a, b) => {
				this._inst.exports.testExport0();
				return this._inst.exports.testExport(a, b);
			}

			const timeOrigin = Date.now() - performance.now();
			this.importObject = {
				_gotest: {
					add: (a, b) => a + b,
					callExport: testCallExport,
				},
				gojs: {
					// Go's SP does not change as long as no Go code is running. Some operations (e.g. calls, getters and setters)
					// may synchronously trigger a Go event handler. This makes Go code get executed in the middle of the imported
					// function. A goroutine can switch to a new stack if the current stack is too small (see morestack function).
					// This changes the SP, thus we have to update the SP used by the imported function.

					// func wasmExit(code int32)
					"runtime.wasmExit": (sp) => {
						sp >>>= 0;
						const code = this.mem.getInt32(sp + 8, true);
						this.exited = true;
						delete this._inst;
						delete this._values;
						delete this._goRefCounts;
						delete this._ids;
						delete this._idPool;
						this.exit(code);
					},

					// func wasmWrite(fd uintptr, p unsafe.Pointer, n int32)
					"runtime.wasmWrite": (sp) => {
						sp >>>= 0;
						const fd = getInt64(sp + 8);
						const p = getInt64(sp + 16);
						const n = this.mem.getInt32(sp + 24, true);
						fs.writeSync(fd, new Uint8Array(this._inst.exports.mem.buffer, p, n));
					},

					// func resetMemoryDataView()
					"runtime.resetMemoryDataView": (sp) => {
						sp >>>= 0;
						this.mem = new DataView(this._inst.exports.mem.buffer);
					},

					// func nanotime1() int64
					"runtime.nanotime1": (sp) => {
						sp >>>= 0;
						setInt64(sp + 8, (timeOrigin + performance.now()) * 1000000);
					},

					// func walltime() (sec int64, nsec int32)
					"runtime.walltime": (sp) => {
						sp >>>= 0;
						const msec = (new Date).getTime();
						setInt64(sp + 8, msec / 1000);
						this.mem.setInt32(sp + 16, (msec % 1000) * 1000000, true);
					},

					// func scheduleTimeoutEvent(delay int64) int32
					"runtime.scheduleTimeoutEvent": (sp) => {
						sp >>>= 0;
						const id = this._nextCallbackTimeoutID;
						this._nextCallbackTimeoutID++;
						this._scheduledTimeouts.set(id, setTimeout(
							() => {
								this._resume();
								while (this._scheduledTimeouts.has(id)) {
									// for some reason Go failed to register the timeout event, log and try again
									// (temporary workaround for https://github.com/golang/go/issues/28975)
									console.warn("scheduleTimeoutEvent: missed timeout event");
									this._resume();
								}
							},
							getInt64(sp + 8),
						));
						this.mem.setInt32(sp + 16, id, true);
					},

					// func clearTimeoutEvent(id int32)
					"runtime.clearTimeoutEvent": (sp) => {
						sp >>>= 0;
						const id = this.mem.getInt32(sp + 8, true);
						clearTimeout(this._scheduledTimeouts.get(id));
						this._scheduledTimeouts.delete(id);
					},

					// func getRandomData(r []byte)
					"runtime.getRandomData": (sp) => {
						sp >>>= 0;
						crypto.getRandomValues(loadSlice(sp + 8));
					},

					// func finalizeRef(v ref)
					"syscall/js.finalizeRef": (sp) => {
						sp >>>= 0;
						const id = this.mem.getUint32(sp + 8, true);
						this._goRefCounts[id]--;
						if (this._goRefCounts[id] === 0) {
							const v = this._values[id];
							this._values[id] = null;
							this._ids.delete(v);
							this._idPool.push(id);
						}
					},

					// func stringVal(value string) ref
					"syscall/js.stringVal": (sp) => {
						sp >>>= 0;
						storeValue(sp + 24, loadString(sp + 8));
					},

					// func valueGet(v ref, p string) ref
					"syscall/js.valueGet": (sp) => {
						sp >>>= 0;
						const result = Reflect.get(loadValue(sp + 8), loadString(sp + 16));
						sp = this._inst.exports.getsp() >>> 0; // see comment above
						storeValue(sp + 32, result);
					},

					// func valueSet(v ref, p string, x ref)
					"syscall/js.valueSet": (sp) => {
						sp >>>= 0;
						Reflect.set(loadValue(sp + 8), loadString(sp + 16), loadValue(sp + 32));
					},

					// func valueDelete(v ref, p string)
					"syscall/js.valueDelete": (sp) => {
						sp >>>= 0;
						Reflect.deleteProperty(loadValue(sp + 8), loadString(sp + 16));
					},

					// func valueIndex(v ref, i int) ref
					"syscall/js.valueIndex": (sp) => {
						sp >>>= 0;
						storeValue(sp + 24, Reflect.get(loadValue(sp + 8), getInt64(sp + 16)));
					},

					// valueSetIndex(v ref, i int, x ref)
					"syscall/js.valueSetIndex": (sp) => {
						sp >>>= 0;
						Reflect.set(loadValue(sp + 8), getInt64(sp + 16), loadValue(sp + 24));
					},

					// func valueCall(v ref, m string, args []ref) (ref, bool)
					"syscall/js.valueCall": (sp) => {
						sp >>>= 0;
						try {
							const v = loadValue(sp + 8);
							const m = Reflect.get(v, loadString(sp + 16));
							const args = loadSliceOfValues(sp + 32);
							const result = Reflect.apply(m, v, args);
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 56, result);
							this.mem.setUint8(sp + 64, 1);
						} catch (err) {
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 56, err);
							this.mem.setUint8(sp + 64, 0);
						}
					},

					// func valueInvoke(v ref, args []ref) (ref, bool)
					"syscall/js.valueInvoke": (sp) => {
						sp >>>= 0;
						try {
							const v = loadValue(sp + 8);
							const args = loadSliceOfValues(sp + 16);
							const result = Reflect.apply(v, undefined, args);
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 40, result);
							this.mem.setUint8(sp + 48, 1);
						} catch (err) {
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 40, err);
							this.mem.setUint8(sp + 48, 0);
						}
					},

					// func valueNew(v ref, args []ref) (ref, bool)
					"syscall/js.valueNew": (sp) => {
						sp >>>= 0;
						try {
							const v = loadValue(sp + 8);
							const args = loadSliceOfValues(sp + 16);
							const result = Reflect.construct(v, args);
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 40, result);
							this.mem.setUint8(sp + 48, 1);
						} catch (err) {
							sp = this._inst.exports.getsp() >>> 0; // see comment above
							storeValue(sp + 40, err);
							this.mem.setUint8(sp + 48, 0);
						}
					},

					// func valueLength(v ref) int
					"syscall/js.valueLength": (sp) => {
						sp >>>= 0;
						setInt64(sp + 16, parseInt(loadValue(sp + 8).length));
					},

					// valuePrepareString(v ref) (ref, int)
					"syscall/js.valuePrepareString": (sp) => {
						sp >>>= 0;
						const str = encoder.encode(String(loadValue(sp + 8)));
						storeValue(sp + 16, str);
						setInt64(sp + 24, str.length);
					},

					// valueLoadString(v ref, b []byte)
					"syscall/js.valueLoadString": (sp) => {
						sp >>>= 0;
						const str = loadValue(sp + 8);
						loadSlice(sp + 16).set(str);
					},

					// func valueInstanceOf(v ref, t ref) bool
					"syscall/js.valueInstanceOf": (sp) => {
						sp >>>= 0;
						this.mem.setUint8(sp + 24, (loadValue(sp + 8) instanceof loadValue(sp + 16)) ? 1 : 0);
					},

					// func copyBytesToGo(dst []byte, src ref) (int, bool)
					"syscall/js.copyBytesToGo": (sp) => {
						sp >>>= 0;
						const dst = loadSlice(sp + 8);
						const src = loadValue(sp + 32);
						if (!(src instanceof Uint8Array || src instanceof Uint8ClampedArray)) {
							this.mem.setUint8(sp + 48, 0);
							return;
						}
						const toCopy = src.subarray(0, dst.length);
						dst.set(toCopy);
						setInt64(sp + 40, toCopy.length);
						this.mem.setUint8(sp + 48, 1);
					},

					// func copyBytesToJS(dst ref, src []byte) (int, bool)
					"syscall/js.copyBytesToJS": (sp) => {
						sp >>>= 0;
						const dst = loadValue(sp + 8);
						const src = loadSlice(sp + 16);
						if (!(dst instanceof Uint8Array || dst instanceof Uint8ClampedArray)) {
							this.mem.setUint8(sp + 48, 0);
							return;
						}
						const toCopy = src.subarray(0, dst.length);
						dst.set(toCopy);
						setInt64(sp + 40, toCopy.length);
						this.mem.setUint8(sp + 48, 1);
					},

					"debug": (value) => {
						console.log(value);
					},
				}
			};
		}

		async run(instance) {
			if (!(instance instanceof WebAssembly.Instance)) {
				throw new Error("Go.run: WebAssembly.Instance expected");
			}
			this._inst = instance;
			this.mem = new DataView(this._inst.exports.mem.buffer);
			this._values = [ // JS values that Go currently has references to, indexed by reference id
				NaN,
				0,
				null,
				true,
				false,
				globalThis,
				this,
			];
			this._goRefCounts = new Array(this._values.length).fill(Infinity); // number of references that Go has to a JS value, indexed by reference id
			this._ids = new Map([ // mapping from JS values to reference ids
				[0, 1],
				[null, 2],
				[true, 3],
				[false, 4],
				[globalThis, 5],
				[this, 6],
			]);
			this._idPool = [];   // unused ids that have been garbage collected
			this.exited = false; // whether the Go program has exited

			// Pass command line arguments and environment variables to WebAssembly by writing them to the linear memory.
			let offset = 4096;

			const strPtr = (str) => {
				const ptr = offset;
				const bytes = encoder.encode(str + "\0");
				new Uint8Array(this.mem.buffer, offset, bytes.length).set(bytes);
				offset += bytes.length;
				if (offset % 8 !== 0) {
					offset += 8 - (offset % 8);
				}
				return ptr;
			};

			const argc = this.argv.length;

			const argvPtrs = [];
			this.argv.forEach((arg) => {
				argvPtrs.push(strPtr(arg));
			});
			argvPtrs.push(0);

			const keys = Object.keys(this.env).sort();
			keys.forEach((key) => {
				argvPtrs.push(strPtr(`${key}=${this.env[key]}`));
			});
			argvPtrs.push(0);

			const argv = offset;
			argvPtrs.forEach((ptr) => {
				this.mem.setUint32(offset, ptr, true);
				this.mem.setUint32(offset + 4, 0, true);
				offset += 8;
			});

			// The linker guarantees global data starts from at least wasmMinDataAddr.
			// Keep in sync with cmd/link/internal/ld/data.go:wasmMinDataAddr.
			const wasmMinDataAddr = 4096 + 8192;
			if (offset >= wasmMinDataAddr) {
				throw new Error("total length of command line and environment variables exceeds limit");
			}

			this._inst.exports.run(argc, argv);
			if (this.exited) {
				this._resolveExitPromise();
			}
			await this._exitPromise;
		}

		_resume() {
			if (this.exited) {
				throw new Error("Go program has already exited");
			}
			this._inst.exports.resume();
			if (this.exited) {
				this._resolveExitPromise();
			}
		}

		_makeFuncWrapper(id) {
			const go = this;
			return function () {
				const event = { id: id, this: this, args: arguments };
				go._pendingEvent = event;
				go._resume();
				return event.result;
			};
		}
	}
})();
