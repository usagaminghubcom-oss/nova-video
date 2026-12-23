/* Nova Video engine — Made by Rohan Thakare
   Free text-to-video in the browser: tries real AI video (free public GPU demo spaces),
   falls back to AI images + camera motion rendered on canvas. No keys, no server. */
(function () {
  'use strict';
  var NV = (window.NV = {});

  NV.err = function (code, msg) { var e = new Error(msg || code); e.code = code; return e; };
  NV.sleep = function (ms, signal) {
    return new Promise(function (res, rej) {
      var t = setTimeout(res, ms);
      if (signal) signal.addEventListener('abort', function () { clearTimeout(t); rej(NV.err('aborted', 'aborted')); });
    });
  };

  /* ---------- free public demo spaces (no key) ---------- */
  NV.SP = {
    wan:  { id: 'wan',  name: 'Wan 2.2 14B', host: 'https://upsampler-wan-2-2-14b-text-to-video.hf.space', fn: 'generate_video' },
    ltx2: { id: 'ltx2', name: 'LTX 2.3',     host: 'https://lightricks-ltx-2-3.hf.space',                  fn: 'generate_video' },
    ltxv: { id: 'ltxv', name: 'LTX Video',   host: 'https://lightricks-ltx-video-distilled.hf.space',      fn: 'text_to_video' },
    flux: { id: 'flux', name: 'FLUX',        host: 'https://black-forest-labs-flux-1-schnell.hf.space',    fn: 'infer' }
  };
  /* order the app tries for real AI video */
  NV.ROUTE_ORDER = ['wan', 'ltx2', 'ltxv'];

  NV.WAN_NEG = '色调艳丽, 过曝, 静态, 细节模糊不清, 字幕, 风格, 作品, 画作, 画面, 静止, 整体发灰, 最差质量, 低质量, JPEG压缩残留, 丑陋的, 残缺的, 多余的手指, 画得不好的手部, 画得不好的脸部, 畸形的, 毁容的, 形态畸形的肢体, 手指融合, 静止不动的画面, 杂乱的背景, 三条腿, 背景人很多, 倒着走';

  NV.classify = function (msg) {
    msg = String(msg || '');
    if (/quota|exceeded|ZeroGPU|0s left|too many requests|rate.?limit/i.test(msg)) return 'quota';
    if (/sleep|is starting|paused|building/i.test(msg)) return 'sleeping';
    return 'error';
  };

  NV._sess = Math.random().toString(36).slice(2, 12);

  /* ---------- Gradio 5/6 call API over plain fetch: POST /gradio_api/call/<fn> -> event_id, then SSE GET ---------- */
  NV.gradioCall = async function (space, data, opts) {
    opts = opts || {};
    var signal = opts.signal, host = space.host, fn = space.fn;
    var post = await fetch(host + '/gradio_api/call/' + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: data, session_hash: NV._sess }),
      signal: signal
    }).catch(function (e) { throw NV.err('network', String(e && e.message || e)); });
    var txt = await post.text();
    if (!post.ok) {
      var j0 = null; try { j0 = JSON.parse(txt); } catch (e) {}
      var m0 = (j0 && (j0.detail || j0.error || j0.message)) || txt.slice(0, 300);
      throw NV.err(NV.classify(m0), String(m0));
    }
    var j; try { j = JSON.parse(txt); } catch (e) { throw NV.err('bad_response', txt.slice(0, 200)); }
    if (!j.event_id) throw NV.err(NV.classify(txt), txt.slice(0, 200));
    var ev = j.event_id;
    if (opts.onEvent) opts.onEvent('queued', ev);
    var r = await fetch(host + '/gradio_api/call/' + fn + '/' + ev, {
      headers: { 'Accept': 'text/event-stream' }, signal: signal
    }).catch(function (e) { throw NV.err('network', String(e && e.message || e)); });
    if (!r.ok || !r.body) throw NV.err('sse_' + r.status, 'stream ' + r.status);
    var reader = r.body.getReader(), dec = new TextDecoder(), buf = '', evCount = 0;
    while (true) {
      var rd = await reader.read();
      if (rd.done) break;
      buf += dec.decode(rd.value, { stream: true });
      var idx;
      while ((idx = buf.indexOf('\n\n')) >= 0) {
        var block = buf.slice(0, idx); buf = buf.slice(idx + 2);
        var event = 'message', dlines = [];
        block.split('\n').forEach(function (line) {
          if (line.indexOf('event:') === 0) event = line.slice(6).trim();
          else if (line.indexOf('data:') === 0) dlines.push(line.slice(5).trim());
        });
        var dstr = dlines.join('\n');
        evCount++;
        if (event === 'complete') {
          var out = null; try { out = JSON.parse(dstr); } catch (e) {}
          return out;
        }
        if (event === 'error') {
          var msg = dstr, ej = null; try { ej = JSON.parse(dstr); } catch (e) {}
          if (ej) msg = ej.message || ej.error || dstr;
          throw NV.err(NV.classify(msg), String(msg).slice(0, 500));
        }
        if (event === 'generating' && opts.onStatus) {
          var p = null; try { var gd = JSON.parse(dstr); if (typeof gd === 'number') p = gd; } catch (e) {}
          opts.onStatus(p, evCount);
        }
        if (event === 'heartbeat' && opts.onStatus) opts.onStatus(null, evCount);
      }
    }
    throw NV.err('eof', 'stream ended without a result');
  };

  NV.fileUrl = function (space, fd) {
    if (!fd) return '';
    if (fd.url) return fd.url;
    if (fd.path) return space.host + '/gradio_api/file=' + fd.path;
    return '';
  };

  /* ---------- real AI video routes ---------- */
  NV.genWan = async function (prompt, opts) {
    var ar = opts.portrait ? '9:16 (480x832)' : '16:9 (832x480)';
    var data = [prompt, ar, 4, NV.WAN_NEG, 5.0, 1, 1, -1, true];
    var out = await NV.gradioCall(NV.SP.wan, data, opts);
    var fd = out && out[0];
    var url = NV.fileUrl(NV.SP.wan, fd);
    if (!url) throw NV.err('empty', 'no video url');
    return { url: url, engine: NV.SP.wan.name, seconds: 5 };
  };

  NV.genLtx2 = async function (prompt, opts) {
    var w = opts.portrait ? 512 : 768, h = opts.portrait ? 768 : 512;
    var data = [null, prompt, Math.min(10, opts.seconds || 8), false, 42, true, h, w];
    var out = await NV.gradioCall(NV.SP.ltx2, data, opts);
    var fd = out && out[0];
    var url = NV.fileUrl(NV.SP.ltx2, fd);
    if (!url) throw NV.err('empty', 'no video url');
    return { url: url, engine: NV.SP.ltx2.name, seconds: Math.min(10, opts.seconds || 8) };
  };

  NV.genLtxv = async function (prompt, opts) {
    var w = opts.portrait ? 480 : 832, h = opts.portrait ? 832 : 480;
    var dur = Math.min(8.5, opts.seconds || 8);
    var data = [prompt, 'worst quality, inconsistent motion, blurry, jittery, distorted', '', '', h, w, 'text-to-video', dur, 9, 0, true, 3.0, true];
    var out = await NV.gradioCall(NV.SP.ltxv, data, opts);
    var fd = out && out[0];
    var url = NV.fileUrl(NV.SP.ltxv, fd);
    if (!url) throw NV.err('empty', 'no video url');
    return { url: url, engine: NV.SP.ltxv.name, seconds: dur };
  };

  NV.genRoute = function (route, prompt, opts) {
    if (route === 'wan') return NV.genWan(prompt, opts);
    if (route === 'ltx2') return NV.genLtx2(prompt, opts);
    if (route === 'ltxv') return NV.genLtxv(prompt, opts);
    return Promise.reject(NV.err('route', 'unknown route ' + route));
  };

  /* ---------- free AI images ---------- */
  NV.genFluxImage = async function (prompt, w, h, seed, opts) {
    var data = [prompt, seed | 0, false, w, h, 4];
    var out = await NV.gradioCall(NV.SP.flux, data, opts);
    var fd = out && out[0];
    var url = NV.fileUrl(NV.SP.flux, fd);
    if (!url) throw NV.err('empty', 'no image url');
    return url;
  };

  NV.polliUrl = function (prompt, w, h, seed) {
    return 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt) +
      '?width=' + w + '&height=' + h + '&seed=' + seed;
  };
  NV._lastPolli = 0;
  NV.polliImage = async function (prompt, w, h, seed, opts) {
    opts = opts || {};
    var wait = 46000 - (Date.now() - NV._lastPolli);
    if (NV._lastPolli && wait > 1500) {
      if (opts.onWait) opts.onWait(Math.ceil(wait / 1000));
      await NV.sleep(wait, opts.signal);
    }
    var url = NV.polliUrl(prompt, w, h, seed);
    var r = await fetch(url, { signal: opts.signal }).catch(function (e) { throw NV.err('network', String(e)); });
    NV._lastPolli = Date.now();
    if (r.status === 402 || r.status === 429) {
      var ra = parseInt(r.headers.get('Retry-After') || '45', 10) || 45;
      if (opts.onWait) opts.onWait(ra);
      await NV.sleep(Math.min(90, ra + 2) * 1000, opts.signal);
      r = await fetch(url, { signal: opts.signal });
      NV._lastPolli = Date.now();
    }
    if (!r.ok) {
      var tx = ''; try { tx = (await r.text()).slice(0, 200); } catch (e) {}
      throw NV.err('polli_' + r.status, tx || ('http ' + r.status));
    }
    var blob = await r.blob();
    if (!blob || blob.size < 800) throw NV.err('polli_bad', 'empty image');
    return blob;
  };

  /* load any image url/blob as a canvas-safe blob + decoded Image */
  NV.imgFromBlob = function (blob) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(blob);
      var im = new Image();
      im.onload = function () { res({ img: im, url: u, blob: blob }); };
      im.onerror = function () { URL.revokeObjectURL(u); rej(NV.err('img_decode', 'image decode failed')); };
      im.src = u;
    });
  };

  NV.fetchImage = async function (url, signal) {
    try {
      var r = await fetch(url, { signal: signal, mode: 'cors' });
      if (r.ok) { var b = await r.blob(); if (b.size > 800) return b; }
    } catch (e) {}
    /* CORS proxy that also resizes */
    var p = 'https://images.weserv.nl/?url=' + encodeURIComponent(url.replace(/^https?:\/\//, '')) + '&w=900&h=1600&fit=cover&we';
    var r2 = await fetch(p, { signal: signal });
    if (!r2.ok) throw NV.err('img_fetch_' + r2.status, 'image fetch failed');
    return await r2.blob();
  };

  /* ---------- translate Marathi/Hindi prompt -> English (free, no key) ---------- */
  NV.isAscii = function (s) { return /^[\x00-\x7F]*$/.test(s); };
  NV.translate = async function (text, signal) {
    if (!text || NV.isAscii(text)) return { text: text, changed: false };
    /* 1) MyMemory */
    try {
      var pair = /[\u0900-\u097F]/.test(text) ? 'mr|en' : 'auto|en';
      var u = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 480)) + '&langpair=' + encodeURIComponent(pair);
      var r = await fetch(u, { signal: signal });
      if (r.ok) {
        var j = await r.json();
        var t = j && j.responseData && j.responseData.translatedText;
        if (t && !/MYMEMORY WARNING|QUERY LENGTH/i.test(t) && NV.isAscii(t)) return { text: t.trim(), changed: true, by: 'mymemory' };
      }
    } catch (e) {}
    /* 2) Pollinations text */
    try {
      var u2 = 'https://text.pollinations.ai/' + encodeURIComponent('Translate this to natural English for an image prompt. Reply with the English sentence only: ' + text);
      var r2 = await fetch(u2, { signal: signal });
      if (r2.ok) {
        var t2 = (await r2.text()).trim().replace(/^["']|["']$/g, '');
        if (t2 && t2.length < 600 && NV.isAscii(t2)) return { text: t2, changed: true, by: 'pollinations' };
      }
    } catch (e) {}
    return { text: text, changed: false };
  };

  /* ---------- recorder helpers ---------- */
  NV.pickMime = function () {
    if (typeof MediaRecorder === 'undefined') return '';
    var c = ['video/mp4;codecs=avc1.42E01E', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
    for (var i = 0; i < c.length; i++) { try { if (MediaRecorder.isTypeSupported(c[i])) return c[i]; } catch (e) {} }
    return '';
  };
  NV.extFor = function (mime) { return (mime && mime.indexOf('mp4') >= 0) ? 'mp4' : 'webm'; };
  NV.hasCapture = function () { return typeof HTMLCanvasElement !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream; };

  NV._grain = null;
  NV.grainTile = function () {
    if (NV._grain) return NV._grain;
    var g = document.createElement('canvas'); g.width = 128; g.height = 128;
    var gc = g.getContext('2d'), id = gc.createImageData(128, 128);
    for (var i = 0; i < id.data.length; i += 4) {
      var v = 90 + Math.floor(Math.random() * 120);
      id.data[i] = v; id.data[i + 1] = v; id.data[i + 2] = v; id.data[i + 3] = 8 + Math.floor(Math.random() * 20);
    }
    gc.putImageData(id, 0, 0);
    NV._grain = g; return g;
  };

  /* ---------- fallback: AI images -> camera motion clip on canvas ---------- */
  NV.renderMotion = function (imgs, opts) {
    return new Promise(function (resolve, reject) {
      var W = opts.width, H = opts.height, FPS = opts.fps || 24, SEC = opts.seconds || 10;
      var mime = NV.pickMime();
      if (!mime || !NV.hasCapture()) { reject(NV.err('norecorder', 'recording not supported')); return; }
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var ctx = cv.getContext('2d');
      var stream = cv.captureStream(FPS);
      var rec;
      try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.round(W * H * FPS * 0.16) }); }
      catch (e) { reject(NV.err('recorder', 'recorder failed')); return; }
      var chunks = [], fin = false;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onerror = function () { if (!fin) { fin = true; reject(NV.err('recorder', 'recording error')); } };
      rec.onstop = function () {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        if (fin) return; fin = true;
        resolve({ blob: new Blob(chunks, { type: mime.split(';')[0] }), mime: mime, ext: NV.extFor(mime) });
      };

      var n = imgs.length, seg = SEC / n, XF = Math.min(0.85, seg * 0.5);
      var grain = NV.grainTile(), gpat = ctx.createPattern(grain, 'repeat');
      function cover(img, sc, ox, oy, alpha, rot) {
        var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
        if (!iw || !ih) return;
        var s = Math.max(W / iw, H / ih) * sc, dw = iw * s, dh = ih * s;
        ctx.save();
        if (alpha != null) ctx.globalAlpha = alpha;
        ctx.translate(W / 2 + (ox || 0), H / 2 + (oy || 0));
        if (rot) ctx.rotate(rot);
        ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        ctx.restore();
      }
      function frame(t) {
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        var k = Math.min(n - 1, Math.floor(t / seg));
        var lp = Math.max(0, Math.min(1, (t - k * seg) / seg));
        var dir = (k % 2 === 0) ? 1 : -1;
        var sc = dir === 1 ? (1.06 + 0.16 * lp) : (1.22 - 0.16 * lp);
        var panMax = 0.055 * W * dir;
        var panX = -panMax / 2 + panMax * lp;
        var panY = Math.sin(t * 0.7 + k) * H * 0.006;
        ctx.save();
        ctx.translate(Math.sin(t * 1.3) * W * 0.0025, Math.cos(t * 1.1) * H * 0.0025);
        cover(imgs[k], sc, panX, panY, 1, dir * 0.005 * Math.sin(t * 0.8 + k));
        var remain = seg * (k + 1) - t;
        if (k < n - 1 && remain < XF) {
          var a = 1 - remain / XF; a = a * a * (3 - 2 * a);
          var np = Math.max(0, 1 - remain / seg);
          var ndir = ((k + 1) % 2 === 0) ? 1 : -1;
          var nsc = ndir === 1 ? (1.06 + 0.16 * np) : (1.22 - 0.16 * np);
          var npan = -0.055 * W * ndir / 2 + 0.055 * W * ndir * np;
          cover(imgs[k + 1], nsc, npan, 0, a, ndir * 0.004);
        }
        ctx.restore();
        var lx = -W * 0.5 + ((t * 0.33) % 2.4) / 2.4 * (W * 1.5);
        var lg = ctx.createLinearGradient(lx, 0, lx + W * 0.32, H * 0.35);
        lg.addColorStop(0, 'rgba(255,255,255,0)');
        lg.addColorStop(0.5, 'rgba(255,255,255,0.055)');
        lg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = lg; ctx.fillRect(0, 0, W, H);
        var vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)');
        ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
        if (gpat) {
          ctx.save();
          ctx.globalAlpha = 0.5;
          ctx.translate(-Math.floor(Math.random() * 128), -Math.floor(Math.random() * 128));
          ctx.fillStyle = gpat; ctx.fillRect(0, 0, W + 128, H + 128);
          ctx.restore();
        }
        ctx.fillStyle = 'rgba(255,255,255,' + (0.006 + 0.014 * Math.random()) + ')';
        ctx.fillRect(0, 0, W, H);
      }

      var t0 = 0, stopped = false;
      function tick(ts) {
        if (stopped) return;
        if (!t0) t0 = ts;
        var t = Math.min(SEC, (ts - t0) / 1000);
        frame(t);
        if (opts.onProgress) opts.onProgress(Math.min(1, t / SEC));
        if (ts - t0 < SEC * 1000 && !(opts.signal && opts.signal.aborted)) requestAnimationFrame(tick);
        else { try { rec.stop(); } catch (e) {} }
      }
      rec.start(300);
      frame(0);
      requestAnimationFrame(tick);
      if (opts.signal) opts.signal.addEventListener('abort', function () {
        stopped = true;
        try { rec.stop(); } catch (e) {}
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        if (!fin) { fin = true; reject(NV.err('aborted', 'aborted')); }
      });
    });
  };

  /* ---------- join clips (play one after another onto canvas + record) ---------- */
  NV.joinClips = function (urls, opts) {
    return new Promise(function (resolve, reject) {
      var W = opts.width, H = opts.height, FPS = opts.fps || 30;
      var mime = NV.pickMime();
      if (!mime || !NV.hasCapture()) { reject(NV.err('norecorder', 'no recorder')); return; }
      var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      var ctx = cv.getContext('2d'); ctx.fillStyle = '#000';
      var stream = cv.captureStream(FPS);
      var rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: Math.round(W * H * FPS * 0.16) });
      var chunks = [], fin = false;
      rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = function () {
        try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
        if (fin) return; fin = true;
        resolve({ blob: new Blob(chunks, { type: mime.split(';')[0] }), mime: mime, ext: NV.extFor(mime) });
      };
      var vids = urls.map(function (u) {
        var v = document.createElement('video');
        v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto';
        v.crossOrigin = 'anonymous';
        v.src = u; return v;
      });
      var idx = 0;
      function draw(v) {
        var vw = v.videoWidth, vh = v.videoHeight;
        if (!vw || !vh) return;
        var s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s;
        ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
        ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
      }
      function next() {
        if (idx >= vids.length) { try { rec.stop(); } catch (e) {} return; }
        var v = vids[idx], started = false;
        function loop() {
          if (!started) return;
          draw(v);
          if (!v.ended) requestAnimationFrame(loop);
          else { idx++; next(); }
        }
        function go() {
          started = true;
          var p = v.play();
          if (p && p.catch) p.catch(function () { idx++; next(); });
          requestAnimationFrame(loop);
        }
        if (v.readyState >= 2) go();
        else {
          v.addEventListener('loadeddata', go, { once: true });
          v.addEventListener('error', function () { idx++; next(); }, { once: true });
          v.load();
        }
      }
      rec.start(300);
      next();
      if (opts.signal) opts.signal.addEventListener('abort', function () {
        try { rec.stop(); } catch (e) {}
        if (!fin) { fin = true; reject(NV.err('aborted', 'aborted')); }
      });
    });
  };

  /* ---------- the whole job ---------- */
  NV.shots = function (en) {
    var b = en.replace(/[.\s]+$/, '');
    return [
      'cinematic wide establishing shot of ' + b + ', dramatic lighting, ultra detailed, film still',
      'medium shot of ' + b + ', vivid colors, cinematic depth of field',
      'close-up detail of ' + b + ', shallow depth of field, cinematic, high detail',
      'low angle view of ' + b + ', golden hour light, cinematic, film grain',
      'another camera angle of ' + b + ', soft volumetric light, cinematic',
      'final hero shot of ' + b + ', glowing light, cinematic, ultra detailed'
    ];
  };

  NV.makeVideo = async function (prompt, opts) {
    opts = opts || {};
    var signal = opts.signal, portrait = !!opts.portrait;
    var W = portrait ? 720 : 1280, H = portrait ? 1280 : 720;
    var step = opts.onStep || function () {};
    var report = { tries: [], quota: false };

    step({ key: 'translate' }, 0.03);
    var tr = await NV.translate(prompt, signal);
    var en = tr.text;
    report.english = en; report.translated = tr.changed;

    /* 1) real AI video */
    var video = null, videoErrors = [];
    for (var ri = 0; ri < NV.ROUTE_ORDER.length && !video; ri++) {
      var route = NV.ROUTE_ORDER[ri];
      if (signal && signal.aborted) throw NV.err('aborted', 'aborted');
      try {
        step({ key: 'video_start', engine: NV.SP[route].name }, 0.08 + ri * 0.04);
        var r = await NV.genRoute(route, en, {
          portrait: portrait, seconds: 10, signal: signal,
          onStatus: function (p) { step({ key: 'video_wait', engine: NV.SP[route].name, p: p }, 0.1 + (p || 0) * 0.35); },
          onEvent: function () {}
        });
        video = r; report.tries.push({ route: route, ok: true });
      } catch (e) {
        videoErrors.push(route + ': ' + (e && e.message || e));
        report.tries.push({ route: route, ok: false, code: e.code, msg: String(e && e.message || e).slice(0, 200) });
        if (e && (e.code === 'quota' || /quota|exceeded/i.test(e.message || ''))) { report.quota = true; }
        if (e && e.code === 'aborted') throw e;
      }
    }

    if (video) {
      step({ key: 'video_dl', engine: video.engine }, 0.55);
      var vurl = video.url, vblob = null;
      try {
        var vr = await fetch(vurl, { signal: signal });
        if (vr.ok) vblob = await vr.blob();
      } catch (e) {}
      /* one clip from Wan is 5s: try a second one and join to ~10s */
      var extraUrl = null;
      if (video.engine === NV.SP.wan.name && opts.seconds >= 8 && !report.quota) {
        try {
          step({ key: 'clip2' }, 0.6);
          var r2 = await NV.genWan(en, { portrait: portrait, signal: signal, onStatus: function (p) { step({ key: 'clip2_wait', p: p }, 0.62 + (p || 0) * 0.2); } });
          extraUrl = r2.url;
        } catch (e) { extraUrl = null; }
      }
      if (extraUrl && NV.hasCapture()) {
        try {
          step({ key: 'join' }, 0.82);
          var jr = await NV.joinClips([vurl, extraUrl], { width: W, height: H, fps: 30, signal: signal });
          return { kind: 'ai', blob: jr.blob, mime: jr.mime, ext: jr.ext, engine: video.engine, seconds: 10, report: report };
        } catch (e) { /* fall back to the single clip */ }
      }
      return { kind: 'ai', blob: vblob, url: vurl, ext: 'mp4', mime: 'video/mp4', engine: video.engine, seconds: video.seconds, report: report };
    }

    /* 2) fallback: AI images + real camera motion */
    step({ key: 'fallback' }, 0.2);
    var shots = NV.shots(en);
    var nMax = 6, imgs = [], fluxOk = !report.quota;
    var iw = portrait ? 720 : 1280, ih = portrait ? 1280 : 720;
    for (var i = 0; i < nMax; i++) {
      if (signal && signal.aborted) throw NV.err('aborted', 'aborted');
      if (!fluxOk && imgs.length >= 4) break;
      step({ key: 'img', i: i + 1, n: nMax }, 0.22 + i * 0.09);
      var got = null;
      if (fluxOk) {
        try {
          var iu = await NV.genFluxImage(shots[i], iw, ih, Math.floor(Math.random() * 1e9), { signal: signal });
          var b = await NV.fetchImage(iu, signal);
          got = await NV.imgFromBlob(b);
        } catch (e) {
          if (e && (e.code === 'quota' || /quota|exceeded/i.test(e.message || ''))) fluxOk = false;
        }
      }
      if (!got) {
        try {
          var pb = await NV.polliImage(shots[i], iw, ih, Math.floor(Math.random() * 1e9), {
            signal: signal, onWait: function (s) { step({ key: 'wait', s: s }, 0.25 + i * 0.09); }
          });
          got = await NV.imgFromBlob(pb);
        } catch (e) { if (e.code === 'aborted') throw e; }
      }
      if (got) imgs.push(got.img);
      if (i === 0 && !fluxOk) nMax = 4; /* slow route: fewer pictures */
    }
    if (imgs.length < 2) throw NV.err('no_images', 'no images were made');
    report.images = imgs.length;
    step({ key: 'render' }, 0.62);
    var mv = await NV.renderMotion(imgs, {
      width: W, height: H, fps: 24, seconds: 10, signal: signal,
      onProgress: function (p) { step({ key: 'render_p', p: p }, 0.62 + p * 0.36); }
    });
    return { kind: 'motion', blob: mv.blob, mime: mv.mime, ext: mv.ext, images: imgs.length, seconds: 10, report: report };
  };

  NV.probeInfo = async function (log, add) {
    add('caps', {
      mediaRecorder: typeof MediaRecorder !== 'undefined',
      mime: NV.pickMime(),
      mp4: typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported('video/mp4'),
      captureStream: NV.hasCapture(),
      ua: navigator.userAgent
    });
    var hosts = ['wan', 'ltx2', 'ltxv', 'flux'];
    for (var i = 0; i < hosts.length; i++) {
      var h = NV.SP[hosts[i]].host;
      var t0 = Date.now();
      try {
        var r = await fetch(h + '/gradio_api/info', { method: 'GET' });
        var tx = await r.text();
        add('info_' + hosts[i], { ok: r.ok, status: r.status, type: r.type, ms: Date.now() - t0, len: tx.length, head: tx.slice(0, 160) });
      } catch (e) { add('info_' + hosts[i], { err: String(e) }); }
    }
    try {
      var t1 = Date.now();
      var mr = await fetch('https://api.mymemory.translated.net/get?q=' + encodeURIComponent('पावसात नाचणारा मोर, गावातील सुंदर दृश्य') + '&langpair=' + encodeURIComponent('mr|en'));
      var mj = await mr.json();
      add('translate_mymemory', { ok: mr.ok, type: mr.type, ms: Date.now() - t1, out: mj && mj.responseData && mj.responseData.translatedText });
    } catch (e) { add('translate_mymemory', { err: String(e) }); }
    try {
      var t2 = Date.now();
      var pr = await fetch(NV.polliUrl('a red rose in a garden', 384, 384, 7));
      var pb = pr.ok ? await pr.blob() : null;
      add('pollinations_image', { ok: pr.ok, status: pr.status, type: pr.type, ct: pr.headers.get('content-type'), size: pb ? pb.size : 0, ms: Date.now() - t2 });
    } catch (e) { add('pollinations_image', { err: String(e) }); }
    try {
      var t3 = Date.now();
      var wr = await fetch('https://images.weserv.nl/?url=' + encodeURIComponent('raw.githubusercontent.com/gradio-app/gradio/main/test/test_files/bus.png') + '&w=300&h=300&fit=cover');
      var wb = wr.ok ? await wr.blob() : null;
      add('weserv', { ok: wr.ok, status: wr.status, type: wr.type, ct: wr.headers.get('content-type'), size: wb ? wb.size : 0, ms: Date.now() - t3 });
    } catch (e) { add('weserv', { err: String(e) }); }
    try {
      var t4 = Date.now();
      var tr = await fetch('https://text.pollinations.ai/' + encodeURIComponent('Reply with one word: ok'));
      var tt = await tr.text();
      add('pollinations_text', { ok: tr.ok, status: tr.status, ms: Date.now() - t4, out: tt.slice(0, 80) });
    } catch (e) { add('pollinations_text', { err: String(e) }); }
  };

  NV.probeReal = async function (log, add, which) {
    var prompt = 'A majestic peacock dancing in the rain in an Indian village, cinematic, slow motion, detailed feathers';
    var t0 = Date.now(), evs = [];
    var opts = {
      portrait: true, seconds: which === 'ltx2' ? 8 : 5,
      onStatus: function (p, n) { if (n <= 3 || n % 10 === 0) evs.push({ on: 'gen', n: n, p: p }); },
      onEvent: function (k, v) { evs.push({ on: k, v: String(v).slice(0, 40) }); }
    };
    var h = NV.SP[which].host;
    try {
      var pre = await fetch(h + '/gradio_api/call/' + NV.SP[which].fn, {
        method: 'OPTIONS',
        headers: { 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type' }
      }).catch(function (e) { return { ok: false, status: 'ERR ' + e, headers: { get: function () { return null; } } }; });
      add('preflight_' + which, { status: pre.status, ok: pre.ok, acao: pre.headers && pre.headers.get('access-control-allow-origin') });
    } catch (e) { add('preflight_' + which, { err: String(e) }); }
    try {
      var r;
      if (which === 'wan') r = await NV.genWan(prompt, opts);
      else if (which === 'ltx2') r = await NV.genLtx2(prompt, opts);
      else if (which === 'ltxv') r = await NV.genLtxv(prompt, opts);
      else if (which === 'flux') {
        var fu = await NV.genFluxImage('a peacock dancing in the rain, cinematic, detailed', 720, 1280, 42, opts);
        r = { url: fu, engine: 'flux' };
      }
      add('result_' + which, { url: r.url, ms: Date.now() - t0, events: evs.slice(0, 12), evCount: evs.length });
      try {
        var t1 = Date.now();
        var fr = await fetch(r.url);
        var fb = fr.ok ? await fr.blob() : null;
        add('file_fetch', { ok: fr.ok, status: fr.status, type: fr.type, ct: fr.headers.get('content-type'), size: fb ? fb.size : 0, ms: Date.now() - t1 });
        if (fb && which !== 'flux') {
          try {
            var vv = document.createElement('video'); vv.muted = true; vv.playsInline = true;
            vv.src = URL.createObjectURL(fb);
            var meta = await new Promise(function (res) {
              vv.onloadedmetadata = function () { res({ w: vv.videoWidth, h: vv.videoHeight, d: vv.duration }); };
              vv.onerror = function () { res({ err: 'video element error' }); };
              setTimeout(function () { res({ err: 'timeout' }); }, 8000);
            });
            add('video_meta', meta);
          } catch (e) { add('video_meta', { err: String(e) }); }
        }
      } catch (e) { add('file_fetch', { err: String(e) }); }
    } catch (e) {
      add('error_' + which, { code: e.code, msg: String(e && e.message || e).slice(0, 600), ms: Date.now() - t0, events: evs.slice(0, 8) });
    }
  };
})();
