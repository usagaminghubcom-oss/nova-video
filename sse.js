/* Nova Video — SSE layer (overrides NV.gradioCall from engine.js with a CORS-safe version)
   Plain GET (no custom headers, no preflight) + EventSource fallback. Made by Rohan Thakare */
(function () {
  'use strict';
  var NV = window.NV;
  if (!NV) return;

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
    var sseUrl = host + '/gradio_api/call/' + fn + '/' + j.event_id;
    if (opts.onEvent) opts.onEvent('queued', j.event_id);

    function onBlock(ev, dstr, counter) {
      if (ev === 'complete') { var out = null; try { out = JSON.parse(dstr); } catch (e) {} return { done: true, out: out }; }
      if (ev === 'error') {
        var msg = dstr, ej = null; try { ej = JSON.parse(dstr); } catch (e) {}
        if (ej) msg = ej.message || ej.error || dstr;
        return { err: NV.err(NV.classify(msg), String(msg).slice(0, 500)) };
      }
      if (ev === 'generating' && opts.onStatus) {
        var p = null; try { var gd = JSON.parse(dstr); if (typeof gd === 'number') p = gd; } catch (e) {}
        opts.onStatus(p, counter);
      }
      if (ev === 'heartbeat' && opts.onStatus) opts.onStatus(null, counter);
      return null;
    }

    async function viaFetch() {
      var r = await fetch(sseUrl, { signal: signal, cache: 'no-store' });
      if (!r.ok || !r.body) throw NV.err('sse_' + r.status, 'stream ' + r.status);
      var reader = r.body.getReader(), dec = new TextDecoder(), buf = '', n = 0;
      while (true) {
        var rd = await reader.read();
        if (rd.done) break;
        buf += dec.decode(rd.value, { stream: true });
        var idx;
        while ((idx = buf.indexOf('\n\n')) >= 0) {
          var block = buf.slice(0, idx); buf = buf.slice(idx + 2);
          var event = 'message', dl = [];
          block.split('\n').forEach(function (line) {
            if (line.indexOf('event:') === 0) event = line.slice(6).trim();
            else if (line.indexOf('data:') === 0) dl.push(line.slice(5).trim());
          });
          n++;
          var res = onBlock(event, dl.join('\n'), n);
          if (res && res.done) return res.out;
          if (res && res.err) throw res.err;
        }
      }
      throw NV.err('eof', 'stream ended without a result');
    }

    function viaES() {
      return new Promise(function (resolve, reject) {
        var es = new EventSource(sseUrl), n = 0, finished = false;
        function fin(err, out) { if (finished) return; finished = true; try { es.close(); } catch (e) {} err ? reject(err) : resolve(out); }
        ['generating', 'complete', 'error', 'heartbeat', 'message'].forEach(function (k) {
          es.addEventListener(k, function (e) {
            var d = (e && e.data) || '';
            n++;
            var res = onBlock(k, d, n);
            if (res && res.done) fin(null, res.out);
            else if (res && res.err) fin(res.err);
          });
        });
        es.onerror = function () { /* connection error: EventSource retries by itself */ };
        if (signal) signal.addEventListener('abort', function () { fin(NV.err('aborted', 'aborted')); });
        setTimeout(function () { fin(NV.err('timeout', 'SSE timeout')); }, 900000);
      });
    }

    try {
      return await viaFetch();
    } catch (e) {
      if (e && (e.code === 'aborted')) throw e;
      var c = String(e && e.code || '');
      if (c === 'eof' || c === 'network' || c.indexOf('sse_') === 0 || !c) {
        return await viaES();
      }
      throw e;
    }
  };
})();
