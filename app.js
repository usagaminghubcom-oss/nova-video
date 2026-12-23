/* Nova Video UI — Made by Rohan Thakare */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var L = 'mr';
  var T = {
    mr: {
      title: 'प्रॉम्प्ट लिहा, <span>व्हिडिओ मिळवा</span>',
      sub: 'मराठी, हिंदी किंवा इंग्रजीत लिहा. ~10 सेकंदाचा व्हिडिओ फोनवरच बनतो आणि डाउनलोड होतो.',
      ph: 'उदा. पावसात नाचणारा मोर, हिरवी शेतं, सिनेमॅटिक',
      go: 'व्हिडिओ बनवा', stop: 'थांबवा', dl: 'डाउनलोड', again: 'पुन्हा बनवा',
      how: 'कसं चालतं?',
      howbody: 'आधी खरा AI व्हिडिओ बनवायचा प्रयत्न होतो (मोफत सार्वजनिक GPU डेमो, दिवसाला साधारण 1-2 वेळा). तो झाला नाही तर AI चित्रं घेऊन कॅमेरा मोशनचा 10 सेकंदाचा क्लिप बनतो. सगळं ब्राउझरमध्येच — की नाही, सर्व्हर नाही.',
      badgeAI: 'AI व्हिडिओ · {engine}',
      badgeMotion: 'AI चित्र + कॅमेरा मोशन · {n} चित्रं',
      noteAI: 'हा खरा AI व्हिडिओ आहे — {engine} ने बनवला.',
      noteAIshorter: ' {s} सेकंदाचा क्लिप मिळाला (आजचा मोफत कोटा लहान होता).',
      noteMotion: 'टीप: आज खरा AI व्हिडिओ मिळाला नाही (मोफत दैनिक कोटा संपला किंवा इंजिन व्यस्त). म्हणून AI चित्रांना कॅमेरा मोशन देऊन व्हिडिओ बनवला — हा खरा AI व्हिडिओ नाही.',
      trnote: 'इंग्रजी प्रॉम्प्ट: {en}',
      errNet: 'इंटरनेट किंवा सर्व्हरने थांबवलं. पुन्हा प्रयत्न कर.',
      errNoImg: 'चित्रं बनली नाहीत. इंटरनेट तपासून पुन्हा प्रयत्न कर.',
      errNoCap: 'या ब्राउझरमध्ये व्हिडिओ रेकॉर्डिंग चालत नाही. Chrome वापरून बघ.',
      errAbort: 'थांबवलं.',
      errGen: 'काहीतरी अडलं. पुन्हा प्रयत्न कर.',
      empty: 'आधी प्रॉम्प्ट लिही.',
      steps: {
        translate: 'प्रॉम्प्ट तयार करतोय…',
        video_start: 'AI व्हिडिओ इंजिन ({engine}) सुरू करतोय… 1-3 मिनिटं लागू शकतात',
        video_wait: 'AI व्हिडिओ बनतोय ({engine})… सोडू नको',
        video_dl: 'व्हिडिओ आणतोय…',
        clip2: 'दुसरी 5 सेकंदाची क्लिप बनवतोय…',
        clip2_wait: 'दुसरी क्लिप बनतोय…',
        join: 'दोन क्लिप जोडून 10 सेकंद करतोय…',
        fallback: 'AI व्हिडिओ मिळाला नाही — AI चित्रांचा व्हिडिओ बनवतोय…',
        img: 'AI चित्र {i}/{n} बनवतोय…',
        wait: 'मोफत मर्यादेमुळे {s} सेकंद थांबतोय…',
        render: 'कॅमेरा मोशन + रेकॉर्डिंग…',
        render_p: 'व्हिडिओ रेकॉर्ड होतोय… {p}%'
      }
    },
    hi: {
      title: 'प्रॉम्प्ट लिखो, <span>वीडियो पाओ</span>',
      sub: 'मराठी, हिंदी या English में लिखो. ~10 सेकंड का वीडियो फोन पर ही बनता है और डाउनलोड होता है.',
      ph: 'जैसे: बारिश में नाचता मोर, हरे खेत, सिनेमैटिक',
      go: 'वीडियो बनाओ', stop: 'रोको', dl: 'डाउनलोड', again: 'फिर बनाओ',
      how: 'कैसे चलता है?',
      howbody: 'पहले असली AI वीडियो बनाने की कोशिश होती है (मुफ्त सार्वजनिक GPU डेमो, रोज लगभग 1-2 बार). नहीं बना तो AI तस्वीरों को कैमरा मोशन के साथ 10 सेकंड का क्लिप बनता है. सब ब्राउज़र में ही — कोई की नहीं, कोई सर्वर नहीं.',
      badgeAI: 'AI वीडियो · {engine}',
      badgeMotion: 'AI तस्वीर + कैमरा मोशन · {n} तस्वीरें',
      noteAI: 'यह असली AI वीडियो है — {engine} ने बनाया.',
      noteAIshorter: ' {s} सेकंड का क्लिप मिला (आज का मुफ्त कोटा छोटा था).',
      noteMotion: 'नोट: आज असली AI वीडियो नहीं मिला (मुफ्त दैनिक कोटा खत्म या इंजन व्यस्त). इसलिए AI तस्वीरों को कैमरा मोशन देकर वीडियो बनाया — यह असली AI वीडियो नहीं है.',
      trnote: 'English प्रॉम्प्ट: {en}',
      errNet: 'इंटरनेट या सर्वर ने रोक दिया. फिर कोशिश करो.',
      errNoImg: 'तस्वीरें नहीं बनीं. इंटरनेट देखकर फिर कोशिश करो.',
      errNoCap: 'इस ब्राउज़र में वीडियो रिकॉर्डिंग नहीं चलती. Chrome से खोलो.',
      errAbort: 'रोक दिया.',
      errGen: 'कुछ अटक गया. फिर कोशिश करो.',
      empty: 'पहले प्रॉम्प्ट लिखो.',
      steps: {
        translate: 'प्रॉम्प्ट तैयार कर रहे हैं…',
        video_start: 'AI वीडियो इंजन ({engine}) शुरू हो रहा है… 1-3 मिनट लग सकते हैं',
        video_wait: 'AI वीडियो बन रहा है ({engine})… छोड़ो मत',
        video_dl: 'वीडियो ला रहे हैं…',
        clip2: 'दूसरी 5 सेकंड क्लिप बन रही है…',
        clip2_wait: 'दूसरी क्लिप बन रही है…',
        join: 'दोनों क्लिप जोड़कर 10 सेकंड बना रहे हैं…',
        fallback: 'AI वीडियो नहीं मिला — AI तस्वीरों का वीडियो बन रहा है…',
        img: 'AI तस्वीर {i}/{n} बन रही है…',
        wait: 'मुफ्त सीमा के कारण {s} सेकंड रुक रहे हैं…',
        render: 'कैमरा मोशन + रिकॉर्डिंग…',
        render_p: 'वीडियो रिकॉर्ड हो रहा है… {p}%'
      }
    },
    en: {
      title: 'Type a prompt, <span>get a video</span>',
      sub: 'Write in Marathi, Hindi or English. A ~10 second video is made right on your phone and can be downloaded.',
      ph: 'e.g. a peacock dancing in the rain, green fields, cinematic',
      go: 'Make video', stop: 'Stop', dl: 'Download', again: 'Make again',
      how: 'How does it work?',
      howbody: 'First it tries a real AI video (free public GPU demos, about 1-2 times a day). If that fails, it takes AI pictures and renders a 10 second clip with camera motion. Everything runs in your browser — no key, no server.',
      badgeAI: 'AI video · {engine}',
      badgeMotion: 'AI pictures + camera motion · {n} pictures',
      noteAI: 'This is a real AI video, made by {engine}.',
      noteAIshorter: ' Got a {s} second clip (today\'s free quota was small).',
      noteMotion: 'Note: a real AI video was not available today (free daily quota used up or engine busy). So AI pictures were given camera motion — this is not a real AI video.',
      trnote: 'English prompt: {en}',
      errNet: 'Network or server stopped it. Try again.',
      errNoImg: 'No pictures were made. Check the internet and try again.',
      errNoCap: 'Recording is not supported in this browser. Try Chrome.',
      errAbort: 'Stopped.',
      errGen: 'Something got stuck. Try again.',
      empty: 'Write a prompt first.',
      steps: {
        translate: 'Preparing the prompt…',
        video_start: 'Starting the AI video engine ({engine})… can take 1-3 minutes',
        video_wait: 'Making the AI video ({engine})… keep this open',
        video_dl: 'Fetching the video…',
        clip2: 'Making a second 5 second clip…',
        clip2_wait: 'Making the second clip…',
        join: 'Joining both clips into 10 seconds…',
        fallback: 'No AI video — making one from AI pictures…',
        img: 'AI picture {i}/{n}…',
        wait: 'Free limit — waiting {s} seconds…',
        render: 'Camera motion + recording…',
        render_p: 'Recording the video… {p}%'
      }
    }
  };

  function t(k) { return T[L][k]; }
  function fmt(s, o) {
    return String(s).replace(/\{(\w+)\}/g, function (m, k) { return o && o[k] != null ? o[k] : m; });
  }

  var state = { busy: false, portrait: true, ctrl: null, urls: [] };

  function applyLang() {
    document.documentElement.lang = L;
    $('t-title').innerHTML = t('title');
    $('t-sub').textContent = t('sub');
    $('prompt').placeholder = t('ph');
    $('t-how').textContent = t('how');
    $('t-howbody').textContent = t('howbody');
    $('go').textContent = state.busy ? t('stop') : t('go');
    $('dl').textContent = t('dl');
    $('again').textContent = t('again');
    Array.prototype.forEach.call(document.querySelectorAll('.langs button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-lang') === L);
    });
  }

  function setBar(frac) {
    var v = Math.max(2, Math.min(100, Math.round((frac || 0) * 100)));
    $('bar').style.width = v + '%';
  }
  function setStatus(o, frac) {
    var s = t('steps')[o.key] || o.key;
    if (o.key === 'render_p') s = fmt(s, { p: Math.round((o.p || 0) * 100) });
    $('stext').textContent = fmt(s, o);
    if (frac != null) setBar(frac);
  }
  function showStatus(on) { $('status').classList.toggle('on', on); }

  function revokeUrls() {
    state.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    state.urls = [];
  }

  function showResult(res) {
    revokeUrls();
    var card = $('result'), badge = $('badge'), vid = $('vid'), dl = $('dl'), note = $('note');
    card.classList.remove('hide');
    var src;
    if (res.blob) { src = URL.createObjectURL(res.blob); state.urls.push(src); }
    else src = res.url;
    vid.src = src; vid.load();
    if (res.blob) {
      dl.href = src; dl.setAttribute('download', 'nova-video.' + (res.ext || 'mp4'));
      dl.removeAttribute('target');
    } else {
      dl.href = src; dl.removeAttribute('download'); dl.setAttribute('target', '_blank');
    }
    if (res.kind === 'ai') {
      badge.className = 'ai';
      badge.textContent = fmt(t('badgeAI'), { engine: res.engine });
      var n = fmt(t('noteAI'), { engine: res.engine });
      if (res.seconds && res.seconds < 8) n += fmt(t('noteAIshorter'), { s: Math.round(res.seconds) });
      note.textContent = n;
    } else {
      badge.className = 'motion';
      badge.textContent = fmt(t('badgeMotion'), { n: res.images });
      note.textContent = t('noteMotion');
    }
    $('trnote').classList.add('hide');
    try { card.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  }

  function errText(e) {
    var c = e && e.code || '';
    if (c === 'aborted') return t('errAbort');
    if (c === 'norecorder' || c === 'recorder') return t('errNoCap');
    if (c === 'no_images') return t('errNoImg');
    if (c === 'network') return t('errNet');
    return t('errGen') + (e && e.message ? ' (' + String(e.message).slice(0, 90) + ')' : '');
  }

  async function start() {
    if (state.busy) { if (state.ctrl) state.ctrl.abort(); return; }
    var p = $('prompt').value.trim();
    if (!p) { $('prompt').focus(); $('stext').textContent = t('empty'); showStatus(true); setBar(0.02); return; }
    state.busy = true; state.ctrl = new AbortController();
    var go = $('go'); go.textContent = t('stop'); go.classList.add('stop');
    $('result').classList.add('hide');
    showStatus(true); setBar(0.03); $('stext').textContent = t('steps').translate;
    $('trnote').classList.add('hide');
    try {
      var res = await NV.makeVideo(p, {
        portrait: state.portrait, seconds: 10, signal: state.ctrl.signal,
        onStep: function (o, frac) {
          setStatus(o, frac);
        }
      });
      if (res.report && res.report.translated) {
        $('trnote').textContent = fmt(t('trnote'), { en: res.report.english });
        $('trnote').classList.remove('hide');
      }
      showResult(res);
      setBar(1); $('stext').textContent = '';
      showStatus(false);
    } catch (e) {
      $('stext').textContent = errText(e);
      setBar(0.02);
    } finally {
      state.busy = false; state.ctrl = null;
      go.textContent = t('go'); go.classList.remove('stop');
    }
  }

  /* wiring */
  Array.prototype.forEach.call(document.querySelectorAll('.langs button'), function (b) {
    b.addEventListener('click', function () { L = b.getAttribute('data-lang'); applyLang(); });
  });
  $('r-portrait').addEventListener('click', function () {
    state.portrait = true; $('r-portrait').classList.add('on'); $('r-land').classList.remove('on');
  });
  $('r-land').addEventListener('click', function () {
    state.portrait = false; $('r-land').classList.add('on'); $('r-portrait').classList.remove('on');
  });
  $('go').addEventListener('click', start);
  $('again').addEventListener('click', function () { $('prompt').focus(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  $('prompt').addEventListener('keydown', function (e) {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') start();
  });
  try { var saved = localStorage.getItem('nv_lang'); if (saved && T[saved]) L = saved; } catch (e) {}
  applyLang();
})();
