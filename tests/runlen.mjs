// 1周の長さを測る（ゲームの中身は変えない）。使い方: node tests/runlen.mjs [周回数=4] [画面を見る間隔の秒=5] [タップ/秒=0]
// ヘッドレス Chrome でゲームを開き、時計を止めて、自動で遊ぶ手順を時間を早送りして動かす。
// 遊び方の前提: 決まった間隔で画面を見て、買える強化を効率の良い順に買い、手持ちのマナの25%以内で済むものは
// 押し通す・生成する。周回できるようになったらすぐ周回し、賢者の石は安いものから使う。
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const RUNS = Number(process.argv[2] || 4), LOOK = Number(process.argv[3] || 5), TPS = Number(process.argv[4] || 0);
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const server = createServer((req, res) => {
  const path = join(ROOT, decodeURIComponent(new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html')));
  if (!path.startsWith(ROOT) || !existsSync(path)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': extname(path) === '.html' ? 'text/html; charset=utf-8' : 'application/octet-stream' });
  let body = readFileSync(path);
  // ゲームの中の変数に外から触れるように、測定のときだけ入口を足す（index.html そのものは変えない）
  if (path.endsWith('index.html')) body = body.toString().replace('else start(hot?.data ?? {});', 'else start(hot?.data ?? {}); window.__E = c => eval(c);');
  res.end(body);
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;
const port = 9300 + Math.floor(Math.random() * 500);
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'addall-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let targets;
for (let i = 0; i < 50; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (targets.length) break; } catch { } await sleep(200); }
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r));
let seq = 0; const waits = new Map();
ws.addEventListener('message', e => { const m = JSON.parse(e.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } });
const send = (method, params = {}) => new Promise(r => { const id = ++seq; waits.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => { const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'evaluate failed'); return r.result.result.value; };
await send('Page.navigate', { url: BASE }); await sleep(2500);

// ページの中に早送りの仕組みを入れる
await ev(`window.__E(${JSON.stringify(`(() => {
  for (let i = 1; i < 10000; i++) clearInterval(i);
  window.VT = Date.now(); Date.now = () => window.VT;
  fxQuiet = true; toast = () => {}; banner = () => {}; update = () => {}; render = () => {};
  S = fresh(); S.pref.intro = true; S.runAt = VT; S.created = VT;
  const FR = 0.25, BR = ${process.env.NOBRUTE ? 0 : 0.25};
  const tapArea = () => unlockedAreas().slice(-1)[0].id;
  function tap() {
    S.area = tapArea(); S.st.manual++; S.life.taps = (S.life.taps || 0) + 1;
    S.st.areaTaps[S.area] = (S.st.areaTaps[S.area] || 0) + exploreMult();
    S.skill += skillGain(); gainExp(EXP_TAP); gather(power());
  }
  function buyUps() {
    if (!S.up.autodis && S.mana >= 300 && S.up.fam_a1 > 0) buy('autodis');
    for (let n = 0; n < 300; n++) {
      const ids = ['tool', 'furnace', 'eye', ...unlockedAreas().map(a => 'fam_' + a.id)];
      const base = incomeRate();
      let best = null, bs = -1;
      for (const id of ids) {
        const c = upCost(UP[id], S.up[id]);
        const s = base > 0 ? (rateIf(id) / base - 1) / c : (id === 'fam_a1' ? 1 : 0);
        if (s > bs) { bs = s; best = id; }
      }
      if (!best || !buy(best)) break;
    }
  }
  function act() {
    if (!S.up.autodis) { for (const i of ITEMS) if (i.kind === 'raw' && inv(i.id) > 0 && !KINDS.some(k => k.in[i.id])) { dissolve(i.id, inv(i.id)); S.inv[i.id] = 0; } }
    for (const a of AREAS) if (!S.unlocked[a.id] && a.unlock) { if (canUnlock(a.id)) unlock(a.id); else if (a.unlock.brute <= S.mana * BR) { S.mana -= a.unlock.brute; unlock(a.id); } }
    for (const p of PROC) if (S.unlocked[p.area] && !procOn(p)) { const c = missingCost(p.in, 1); if (canMake(p.in) >= 1 || (c !== null && c <= S.mana * FR)) { if (canMake(p.in) < 1) fillMissing(p.in, 1); craft(p, 1); } }
    for (const k of KINDS) if (S.unlocked[k.area] && !S.homs.some(h => h.k === k.id)) { const c = missingCost(k.in, 1); if (canMake(k.in) >= 1 || (c !== null && c <= S.mana * FR)) { if (canMake(k.in) < 1) fillMissing(k.in, 1); if (makeHom(k)) T.ev.push([k.id, VT - S.runAt]); } }
    if (featOpen('mission')) for (let rep = 0; rep < 5; rep++) for (const m of MIS) {
      if (!S.unlocked[m.area] || !misOpen(m)) continue;
      if (!ready(m) && m.deliver) { const c = missingCost({ [m.deliver]: m.goal }, 1); if (c !== null && c <= S.mana * FR) fillMissing({ [m.deliver]: m.goal }, 1); }
      if (ready(m)) { if (m.deliver) S.inv[m.deliver] -= m.goal; complete(m); }
      else if (m.brute <= S.mana * BR) { S.mana -= m.brute; complete(m); T.brute++; }
    }
    if (featOpen('req')) for (const p of PEOPLE) { const r = S.reqs[p.id]; if (!S.met[p.id] || !r || r.wait) continue; if (inv(r.id) >= r.n) deliverReq(p.id); else { const c = missingCost({ [r.id]: r.n }, 1); if (c !== null && c <= S.mana * 0.1 && fillMissing({ [r.id]: r.n }, 1)) deliverReq(p.id); } }
    for (const h of S.homs) autoPicks(h);
    buyUps();
  }
  const acc = {}; let lastAct = -1e18;
  window.T = { ev: [], brute: 0 };
  window.simStep = (dt, tps, look) => {
    VT += dt * 1000;
    gainExp(EXP_SEC * dt);
    for (const a of unlockedAreas()) { acc[a.id] = (acc[a.id] || 0) + famRate(a.id) * dt; if (acc[a.id] >= 1) { const k = Math.floor(acc[a.id]); acc[a.id] -= k; autoTaps(k, a.id); } }
    const early = VT - S.runAt < 30000; if (early) { tps = tps || 3; look = 5; }
    const nt = Math.round(tps * dt); for (let i = 0; i < nt; i++) tap();
    processAuto(); checkPeople(); refreshReqs(); checkJournal(); checkAch(); checkFeats(true);
    if (VT - lastAct >= look * 1000) { lastAct = VT; act(); }
  };
  window.dbg = () => [Math.round((VT - S.runAt) / 1000), S.mana.toExponential(1), incomeRate().toExponential(1), MIS.filter(m => !misOpen(m)).map(m => m.id).join(','), Object.keys(S.unlocked).join(''), JSON.stringify(S.up), S.fame, S.st.reqDone, mult('mana').toFixed(1), mult('power').toFixed(1), mult('fam').toFixed(1), power().toExponential(1), manaMult().toExponential(1), S.homs.map(h => h.k + h.lv + JSON.stringify(h.rk)).join(' ')];
  window.canStone = () => S.unlocked.a3 && missingCost(STONE_IN, 1) !== null && missingCost(STONE_IN, 1) <= S.mana;
  window.snap = () => ({ t: (VT - S.runAt) / 3600000, mana: S.mana, total: S.st.totalMana, rate: incomeRate(), areas: Object.keys(S.unlocked).length,
    mis: MIS.filter(m => !misOpen(m)).length, homs: S.homs.map(h => h.k + h.lv).join(' '), stones: stoneGain(), up: JSON.stringify(S.up) });
  window.doPrestige = () => {
    const before = S.stones; const g = prestige(); S.runAt = VT;
    for (let n = 0; n < 5000; n++) { const c = PUS.filter(p => (p.max === undefined || pu(p.id) < p.max) && p.cost(pu(p.id)) <= S.stones).sort((a, b) => a.cost(pu(a.id)) - b.cost(pu(b.id)))[0]; if (!c) break; buyPu(c.id); }
    return { g, pu: JSON.stringify(S.pu) };
  };
  return 1;
})()`)})`);

const fmtH = h => `${Math.floor(h)}時間${String(Math.round((h % 1) * 60)).padStart(2, '0')}分`;
const CAP = 72 * 3600, DT = 5;
for (let run = 1; run <= RUNS; run++) {
  let t = 0, marks = {}, done = false;
  // 最初の30秒は手でタップして5秒ごとに見る（最初の使い魔を買うまで）
  while (t < CAP) {
    const r = await ev(`(() => { for (let i = 0; i < 120; i++) { simStep(${DT}, ${TPS}, ${LOOK}); if (canStone()) return { ok: 1, s: snap() }; } return { ok: 0, s: snap() }; })()`);
    t += DT * 120;
    const s = r.s;
    if (s.areas >= 2 && !marks.a2) marks.a2 = s.t;
    if (s.areas >= 3 && !marks.a3) marks.a3 = s.t;
    if (r.ok) { done = s; break; }
  }
  const s = done || (await ev('snap()'));
  const ev2 = await ev(`window.__E(${JSON.stringify(`(() => { const e = T.ev.map(([k, t]) => KIND[k].name + ' ' + (t / 3600000).toFixed(2) + 'h').join('、'); T.ev = []; const b = T.brute; T.brute = 0; return { e, b }; })()`)})`);
  console.log(`\n${run}周目: ${done ? '周回できるまで ' + fmtH(s.t) : '72時間で周回できず'}`);
  console.log(`  里山 ${marks.a2 ? fmtH(marks.a2) : '-'}　鉱山 ${marks.a3 ? fmtH(marks.a3) : '-'}　ミッション ${s.mis}/${35}（押し通し ${ev2.b}）`);
  console.log(`  相棒: ${s.homs}　生まれた時刻: ${ev2.e || 'なし'}`);
  console.log(`  稼ぐ力 ${Number(s.rate).toExponential(2)}/秒　累計 ${Number(s.total).toExponential(2)}　賢者の石 +${s.stones}`);
  if (!done) break;
  const p = await ev('doPrestige()');
  console.log(`  周回: 石 +${p.g}　石の強化 ${p.pu}`);
}
ws.close(); chrome.kill(); server.close();
