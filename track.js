/* COSMIC ATLAS 방문 기록 — 쿠키 없이, 익명으로.
   남기는 것: 어떤 페이지를 얼마나 봤는지, 어디까지 내렸는지, 무엇을 눌렀는지, 게임을 어디까지 했는지.
   남기지 않는 것: 이름·IP·정확한 위치·입력한 글 내용.
   보내는 곳: /api/track (모아서 한 번에, 화면을 떠날 때). 관리자가 '내 방문 제외'를 켜면 보내지 않는다. */
(function () {
  'use strict';
  if (window.caTrack) return;
  var API = '/api/track', VK = 'ca-vid', NK = 'ca-visits', LK = 'ca-last', OFF = 'ca-track-off';
  var now = function () { return Date.now(); };
  var ls = function (k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } };
  var ss = function (k, v) { try { if (v === undefined) return sessionStorage.getItem(k); sessionStorage.setItem(k, v); } catch (e) { return null; } };
  var rnd = function (n) { var a = '', c = '0123456789abcdef'; for (var i = 0; i < n; i++) a += c[Math.floor(Math.random() * 16)]; return a; };
  /* 관제실 바로가기(?notrack=1)로 들어오면 이 브라우저의 방문은 세지 않는다. ?notrack=0 이면 다시 센다. */
  var nt = (location.search.match(/[?&]notrack=([01])/) || [])[1];
  if (nt) { ls(OFF, nt); try { var cu = new URL(location.href); cu.searchParams.delete('notrack'); history.replaceState(history.state, '', cu.pathname + cu.search + cu.hash); } catch (e) {} }
  if (ls(OFF) === '1' && window.va) { try { window.va('beforeSend', function () { return null; }); } catch (e) {} }   // Vercel 통계에서도 빼기
  var off = ls(OFF) === '1' || /HeadlessChrome|bot|crawl|spider/i.test(navigator.userAgent) || navigator.webdriver;

  /* 방문자(이 기기)와 세션(이 탭) */
  var vid = ls(VK); var isNew = !vid; if (!vid) { vid = rnd(16); ls(VK, vid); }
  var sid = ss('ca-sid'), sesStart = Number(ss('ca-st')) || 0, freshSession = false;
  if (!sid || now() - Number(ss('ca-seen') || 0) > 30 * 60 * 1000) {      // 30분 쉬면 새 세션
    sid = rnd(12); sesStart = now(); freshSession = true; ss('ca-sid', sid); ss('ca-st', String(sesStart));
  }
  ss('ca-seen', String(now()));
  var visitN = Number(ls(NK) || 0), lastVisit = Number(ls(LK) || 0);
  if (freshSession) { visitN += 1; ls(NK, String(visitN)); ls(LK, String(now())); }

  var path = location.pathname.replace(/index\.html$/, '').replace(/\/+$/, '/') || '/';
  var q = [], meta = null, pageT0 = now(), visMs = 0, visFrom = document.visibilityState === 'visible' ? now() : 0, maxDepth = 0, sentLeave = false, onceSeen = {};
  var lang = function () { return document.documentElement.getAttribute('data-lang') || 'ko'; };
  var clean = function (v) { if (typeof v === 'number') return Math.round(v * 100) / 100; if (typeof v === 'boolean') return v ? 1 : 0; return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 40); };

  function push(name, props, opt) {
    if (off) return;
    var p = {}; if (props) { var n = 0; for (var k in props) { if (n++ >= 5) break; p[k] = clean(props[k]); } }
    if (opt && opt.once) { var key = name + JSON.stringify(p); if (onceSeen[key]) return; onceSeen[key] = 1; }
    q.push([Math.round((now() - sesStart) / 1000), name, path, p]);
    if (q.length >= 25) flush();
  }
  window.caTrack = function (name, props, opt) { try { push(String(name), props, opt); } catch (e) {} };

  if (freshSession && !off) {
    var u = new URLSearchParams(location.search), ref = '';
    try { ref = document.referrer ? new URL(document.referrer).hostname : ''; } catch (e) {}
    if (ref === location.hostname) ref = '';
    meta = { ref: ref, land: path, lang: lang(), dev: matchMedia('(pointer:coarse)').matches ? 'm' : 'd', w: Math.round(innerWidth),
      utm: u.get('utm_source') || '', nv: isNew ? 1 : 0, k: visitN, gap: lastVisit ? Math.round((sesStart - lastVisit) / 86400000) : -1,
      hr: new Date().getHours(), inapp: /Instagram|FBAN|FBAV|KAKAOTALK|NAVER|Line\//.test(navigator.userAgent) ? 1 : 0 };
  }
  push('view', { from: (function () { try { var r = new URL(document.referrer); return r.hostname === location.hostname ? r.pathname.replace(/index\.html$/, '') : ''; } catch (e) { return ''; } })() });

  /* 얼마나 내렸나 (25/50/75/100) */
  function depth() {
    var h = document.documentElement, total = Math.max(h.scrollHeight - innerHeight, 1), d = Math.min(100, Math.round((scrollY / total) * 100));
    if (h.scrollHeight <= innerHeight * 1.05) d = 100;
    [25, 50, 75, 100].forEach(function (b) { if (d >= b && maxDepth < b) { maxDepth = b; } });
  }
  addEventListener('scroll', function () { if (!depth._t) depth._t = setTimeout(function () { depth._t = 0; depth(); }, 250); }, { passive: true });
  addEventListener('load', depth);

  /* 무엇을 눌렀나 */
  function label(el) {
    var t = el.getAttribute('data-t'); if (t) return t;
    if (el.id) return '#' + el.id;
    if (el.tagName === 'A') {
      try { var u = new URL(el.href, location.href); if (u.hostname !== location.hostname) return 'out:' + u.hostname; return u.pathname.replace(/index\.html$/, '') + (u.hash || ''); } catch (e) {}
    }
    if (el.hasAttribute('data-set-lang')) return 'lang:' + el.getAttribute('data-set-lang');
    if (el.hasAttribute('data-guide-close')) return 'guide-close';
    var a = el.getAttribute('aria-label'); if (a) return a.split('/')[0].trim();
    var c = (el.className && typeof el.className === 'string') ? '.' + el.className.split(/\s+/)[0] : '';
    var txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    return (c || el.tagName.toLowerCase()) + (txt ? ':' + txt.slice(0, 16) : '');
  }
  document.addEventListener('click', function (e) {
    var el = e.target && e.target.closest && e.target.closest('a,button,[role=button],summary');
    if (!el || el.matches('.mat,.hcard,.gb-ic,.gb-fav')) return;      // 게임 카드·재료는 따로 기록한다
    push('click', { t: label(el) });
    if (el.tagName === 'A') flush(true);
  }, true);

  /* 오류 (사이트 점검용) */
  addEventListener('error', function (e) { if (e && e.message) push('err', { m: e.message, f: (e.filename || '').split('/').pop() + ':' + (e.lineno || 0) }); });

  /* 화면에 보인 시간 */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') { visFrom = now(); ss('ca-seen', String(now())); }
    else { if (visFrom) { visMs += now() - visFrom; visFrom = 0; } leave(); }
  });
  addEventListener('pagehide', leave);
  function leave() {
    if (sentLeave) { flush(true); return; }
    sentLeave = true; depth();
    var sec = Math.round((visMs + (visFrom ? now() - visFrom : 0)) / 1000);
    push('leave', { sec: sec, depth: maxDepth });
    flush(true);
    setTimeout(function () { sentLeave = false; }, 1000);
  }

  function flush(beacon) {
    if (off || !q.length) return;
    var body = JSON.stringify({ v: vid, s: sid, m: meta, e: q.splice(0, 40) }); meta = null;
    try {
      if (beacon && navigator.sendBeacon && navigator.sendBeacon(API, new Blob([body], { type: 'text/plain' }))) return;
      fetch(API, { method: 'POST', body: body, keepalive: true, headers: { 'Content-Type': 'text/plain' } }).catch(function () {});
    } catch (e) {}
  }
  setInterval(function () { if (q.length) flush(); }, 15000);
  setTimeout(flush, 4000);
})();
