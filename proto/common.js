// 試作で共通の部品: アイコン・数の表記・通知・保存・設定（明るさとやり直し）・時間の進め方
(function () {
  'use strict';
  const ICON_PATHS = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    sword: '<path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    ring: '<circle cx="12" cy="14" r="6"/><path d="M9 4l3 4 3-4"/>',
    star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v5"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.4l-3.6-3.6a2 2 0 0 1 2.8-2.8L7 15"/>',
    box: '<path d="M21 8l-9-5-9 5 9 5 9-5z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>',
    tower: '<path d="M6 22V8l6-5 6 5v14"/><path d="M10 22v-5h4v5"/><path d="M9 11h.01M15 11h.01"/>',
    shelf: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18"/>',
    shop: '<path d="M3 9l1.5-5h15L21 9"/><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/><path d="M5 13v8h14v-8"/>',
    play: '<path d="M7 4l13 8-13 8z"/>',
    pause: '<path d="M7 4h3v16H7zM14 4h3v16h-3z"/>',
    rule: '<path d="M5 3h10l4 4v14H5z"/><path d="M9 10h6M9 14h6M9 18h4"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    road: '<path d="M8 3L4 21M16 3l4 18"/><path d="M12 4v3M12 11v3M12 18v3"/>',
    hammer: '<path d="M14 4l6 6-3 3-6-6z"/><path d="M12.5 8.5L3 18l3 3 9.5-9.5"/>',
    twin: '<path d="M4 3l9 9M20 3l-9 9"/><path d="M8 13l-4 4 3 3 4-4M16 13l4 4-3 3-4-4"/>',
    thorn: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M12 2V0M20 5l2-1M4 5L2 4M20 12h2M4 12H2"/>',
    cloak: '<path d="M9 3h6l1 4 4 14H4L8 7z"/><path d="M9 3c0 2 1.3 3 3 3s3-1 3-3"/>',
    fang: '<path d="M5 4h14c0 6-2 9-3.5 16L12 10l-3.5 10C7 13 5 10 5 4z"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    map: '<path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z"/><path d="M9 3v15M15 6v15"/>',
    potion: '<path d="M9 2h6M10 2v6L5 18a3 3 0 0 0 2.7 4h8.6A3 3 0 0 0 19 18l-5-10V2"/><path d="M7 15h10"/>',
    walker: '<circle cx="13" cy="4" r="2"/><path d="M9 21l2-6 3 3v3M7 12l3-4h4l2 4M11 8l-1 7"/>',
    spear: '<path d="M4 20L18 6"/><path d="M15 3h6v6l-3 0-3-3z"/>',
    whip: '<path d="M4 20l4-4"/><path d="M8 16c4-4 10-2 12-6s-2-7-6-5"/>',
    mirror: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 8l-2 3M13 7l-5 8"/>',
    robe: '<path d="M9 3h6l5 5-3 2v11H7V10L4 8z"/><path d="M12 3v18"/>',
    mask: '<path d="M4 6c5-3 11-3 16 0 0 9-4 14-8 14S4 15 4 6z"/><path d="M8 10l3 1.5M16 10l-3 1.5M9 16c2-1.5 4-1.5 6 0"/>',
    hourglass: '<path d="M6 2h12M6 22h12"/><path d="M7 2c0 6 10 6 10 10S7 16 7 22M17 2c0 6-10 6-10 10s10 4 10 10"/>',
    soul: '<path d="M12 2l7 10-7 10-7-10z"/><path d="M12 7l3.5 5L12 17l-3.5-5z"/>',
    charm: '<rect x="7" y="7" width="10" height="14" rx="2"/><path d="M12 3v4M10 12h4M12 10v6"/>',
    flag: '<path d="M5 22V3"/><path d="M5 4h12l-2 4 2 4H5"/>',
  };
  function icon(name, cls = 'ico') {
    return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
  }
  function fillIcons(root = document) {
    root.querySelectorAll('[data-icon]').forEach(el => { if (!el.firstChild) el.innerHTML = icon(el.dataset.icon); });
  }

  // 数の表記: 1 万までは桁区切り、それより上は 1.23e5 の形
  function fmt(n) {
    if (!isFinite(n)) return '∞';
    const a = Math.abs(n);
    if (a < 10000) return (a < 100 && n % 1 ? (Math.round(n * 10) / 10) : Math.floor(n)).toLocaleString('ja-JP');
    const e = Math.floor(Math.log10(a));
    let m = n / Math.pow(10, e);
    if (Math.abs(m) >= 9.995) { m /= 10; return m.toFixed(2) + 'e' + (e + 1); }
    return m.toFixed(2) + 'e' + e;
  }
  const pct = q => (q >= 100 ? '100' : q.toFixed(q >= 99 ? 2 : 1)) + '%';

  let toastBox;
  function toast(text, kind = '') {
    if (!toastBox) { toastBox = document.createElement('div'); toastBox.className = 'toasts'; document.body.appendChild(toastBox); }
    const t = document.createElement('div');
    t.className = 'toast ' + kind; t.textContent = text;
    toastBox.appendChild(t);
    while (toastBox.children.length > 3) toastBox.firstChild.remove();
    setTimeout(() => t.remove(), 2600);
  }
  // 数字が浮かんで消える演出（要素の中ほど、またはタップした位置）
  function pop(target, text, color = 'var(--ink)') {
    let x, y;
    if (target && target.getBoundingClientRect) { const r = target.getBoundingClientRect(); x = r.left + r.width / 2 + (Math.random() - .5) * r.width * .5; y = r.top + r.height * .35; }
    else { x = target.x; y = target.y; }
    const el = document.createElement('div');
    el.className = 'pt'; el.textContent = text; el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.color = color;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 950);
  }

  // 保存: 試作ごとのキー。壊れたデータは退避して始めから
  function store(key, fresh) {
    let resetting = false;
    let S;
    try {
      const raw = localStorage.getItem(key);
      S = raw ? Object.assign(fresh(), JSON.parse(raw)) : fresh();
    } catch (e) {
      try { localStorage.setItem(key + '.broken', localStorage.getItem(key)); } catch (e2) { }
      S = fresh();
    }
    const save = () => { if (!resetting) try { localStorage.setItem(key, JSON.stringify(S)); } catch (e) { } };
    setInterval(save, 5000);
    addEventListener('beforeunload', save);
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    const reset = () => { resetting = true; localStorage.removeItem(key); location.reload(); };
    return { S, save, reset };
  }

  // 明るさ（端末に合わせる / ライト / ダーク）。試作で共通の設定
  const PREF = 'addall.proto.pref';
  function getTheme() { try { return JSON.parse(localStorage.getItem(PREF) || '{}').appearance || 'auto'; } catch (e) { return 'auto'; } }
  function setTheme(t) {
    localStorage.setItem(PREF, JSON.stringify({ appearance: t }));
    applyTheme();
  }
  function applyTheme() {
    const t = getTheme();
    if (t === 'light' || t === 'dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
    let m = document.querySelector('meta[name="theme-color"]');
    if (!m) { m = document.createElement('meta'); m.name = 'theme-color'; document.head.appendChild(m); }
    m.content = getComputedStyle(document.body).getPropertyValue('--bg').trim();
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  // 上の帯: 戻る・題名・版・設定
  function header({ title, back = './', reset }) {
    const top = document.createElement('div');
    top.className = 'top';
    top.innerHTML = `<a class="ibtn" href="${back}" aria-label="試作の一覧へ戻る">${icon('back')}</a><h1></h1><button class="ver" type="button"></button><button class="ibtn" type="button" aria-label="設定">${icon('gear')}</button>`;
    top.querySelector('h1').textContent = title;
    const wrap = document.querySelector('.wrap');
    wrap.prepend(top);
    const ver = top.querySelector('.ver');
    fetch('version.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { ver.textContent = 'v' + j.version; }).catch(() => { });
    if (window.VersionHistory) VersionHistory.attach(ver, 'version.json');
    const dlg = document.createElement('dialog');
    dlg.className = 'set';
    dlg.innerHTML = `<h2>設定</h2><div class="muted">明るさ</div><div class="seg"><button type="button" data-t="auto">端末に合わせる</button><button type="button" data-t="light">ライト</button><button type="button" data-t="dark">ダーク</button></div>
      ${reset ? '<button class="btn" type="button" data-reset style="width:100%;margin-bottom:8px">はじめからやり直す</button>' : ''}<button class="btn" type="button" data-close style="width:100%">閉じる</button>`;
    document.body.appendChild(dlg);
    const mark = () => dlg.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.t === getTheme())));
    dlg.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.t) { setTheme(b.dataset.t); mark(); }
      if (b.hasAttribute('data-close')) dlg.close();
      if (b.hasAttribute('data-reset')) {
        if (b.dataset.armed) reset();
        else { b.dataset.armed = '1'; b.textContent = 'もう一度押すと消えます'; setTimeout(() => { delete b.dataset.armed; b.textContent = 'はじめからやり直す'; }, 3000); }
      }
    });
    top.querySelector('[aria-label="設定"]').addEventListener('click', () => { mark(); dlg.showModal(); });
  }

  // 時間の進め方: 実際に過ぎた時間を、決まった刻みでまとめて進める（裏に回っても進む。上限 1 時間）
  function loop(step, tickFn, drawFn) {
    let last = performance.now(), acc = 0;
    const run = () => {
      const now = performance.now();
      acc += Math.min(3600 * 1000, now - last); last = now;
      let n = 0;
      while (acc >= step && n < 20000) { tickFn(step / 1000); acc -= step; n++; }
      if (n >= 20000) acc = 0;
      drawFn();
    };
    setInterval(run, step);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) run(); });
  }

  // 指やマウスで押している間は true（その間に描き直すと、押したボタンが消えて押せなくなるため）
  let pressing = false;
  addEventListener('pointerdown', () => { pressing = true; }, true);
  const release = () => setTimeout(() => { pressing = false; }, 0);
  addEventListener('pointerup', release, true);
  addEventListener('pointercancel', release, true);
  const busy = () => pressing;

  // オフラインでも開けるよう、本編と同じサービスワーカーを使う
  if ('serviceWorker' in navigator && window.isSecureContext && location.protocol !== 'file:') addEventListener('load', () => { navigator.serviceWorker.register('../sw.js', { scope: '../' }).catch(() => { }); });

  applyTheme();
  window.P = { busy, icon, fillIcons, fmt, pct, toast, pop, store, header, loop, applyTheme };
})();
