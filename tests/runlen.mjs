// 1周の長さを測る（ゲームの中身は変えない）。使い方: node tests/runlen.mjs [周回数=4] [画面を見る間隔の秒=5] [タップ/秒=0]
// 層まで測る: node tests/runlen.mjs lay [時間=24] [画面を見る間隔の秒=60]
// ヘッドレス Chrome でゲームを開き、時計を止めて、自動で遊ぶ手順を時間を早送りして動かす。
// 遊び方の前提: 決まった間隔で画面を見て、買える強化を効率の良い順に買い、手持ちのマナの25%以内で済むものは
// 押し通す・生成する。周回できるようになったらすぐ周回し、賢者の石は安いものから使う。
import { createServer } from 'node:http';
import { readFileSync, existsSync, mkdtempSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, extname, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const RUNS = Number(process.argv[2]) || 4, LOOK = Number(process.argv[3] || 5), TPS = Number(process.argv[4] || 0);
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
  const can = (c, fr) => c !== null && S.mana.mul(fr).gte(c);
  const tapArea = () => unlockedAreas().slice(-1)[0].id;
  function tap() {
    S.area = tapArea(); S.st.manual++; S.life.taps = S.life.taps.add(1);
    addDepth(S.area, exploreMult());
    S.skill = S.skill.add(skillGain()); gainExp(EXP_TAP); gather(power());
  }
  // 稼ぐ力の伸びが費用に比べて一番大きい強化を、買えるだけの半分ずつ買う
  function buyUps() {
    if (!S.up.autodis && S.mana.gte(300) && S.up.fam_a1 > 0) buy('autodis');
    for (let n = 0; n < 300; n++) {
      const ids = ['tool', 'furnace', 'eye', ...unlockedAreas().map(a => 'fam_' + a.id)];
      const base = incomeRate();
      let best = null, bs = null;
      for (const id of ids) {
        const c = upCost(UP[id], S.up[id]);
        const sc = base.gt(0) ? rateIf(id).div(base).sub(1).div(c) : N(id === 'fam_a1' ? 1 : 0);
        if (bs === null || sc.gt(bs)) { bs = sc; best = id; }
      }
      if (!best || !buy(best, Math.max(1, Math.floor(upMaxN(UP[best], S.up[best]) / 2)))) break;
    }
  }
  function act() {
    if (!S.up.autodis) { for (const i of ITEMS) if (i.kind === 'raw' && inv(i.id).gt(0) && !KINDS.some(k => k.in[i.id])) { dissolve(i.id, inv(i.id)); S.inv[i.id] = ZERO; } }
    for (const a of AREAS) if (!S.unlocked[a.id] && a.unlock) { if (canUnlock(a.id)) unlock(a.id); else if (can(N(a.unlock.brute), BR)) { S.mana = S.mana.sub(a.unlock.brute); unlock(a.id); } }
    for (const p of PROC) if (S.unlocked[p.area] && !procOn(p)) { const c = missingCost(p.in, 1); if (canMake(p.in) >= 1 || can(c, FR)) { if (canMake(p.in) < 1) fillMissing(p.in, 1); craft(p, 1); } }
    for (const k of KINDS) if (S.unlocked[k.area] && !S.homs.some(h => h.k === k.id)) { const c = missingCost(k.in, 1); if (canMake(k.in) >= 1 || can(c, FR)) { if (canMake(k.in) < 1) fillMissing(k.in, 1); if (makeHom(k)) T.ev.push([k.id, VT - S.runAt]); } }
    if (featOpen('mission')) for (let rep = 0; rep < 5; rep++) for (const m of MIS) {
      if (!S.unlocked[m.area] || !misOpen(m)) continue;
      if (!ready(m) && m.deliver) { const c = missingCost({ [m.deliver]: m.goal }, 1); if (can(c, FR)) fillMissing({ [m.deliver]: m.goal }, 1); }
      if (ready(m)) { if (m.deliver) takeItem(m.deliver, m.goal); complete(m); }
      else if (can(N(m.brute), BR)) { S.mana = S.mana.sub(m.brute); complete(m); T.brute++; }
    }
    if (featOpen('req')) for (const p of PEOPLE) { const r = S.reqs[p.id]; if (!S.met[p.id] || !r || r.wait) continue; if (inv(r.id).gte(r.n)) deliverReq(p.id); else { const c = missingCost({ [r.id]: r.n }, 1); if (can(c, 0.1) && fillMissing({ [r.id]: r.n }, 1)) deliverReq(p.id); } }
    for (const h of S.homs) autoPicks(h);
    buyUps();
  }
  const acc = {}; let lastAct = -1e18;
  window.T = { ev: [], brute: 0 };
  window.simStep = (dt, tps, look) => {
    VT += dt * 1000;
    gainExp(EXP_SEC * dt);
    for (const a of unlockedAreas()) { const r = famRate(a.id); if (r.gt(1e6)) { autoTaps(r.mul(dt), a.id); continue; } acc[a.id] = (acc[a.id] || 0) + r.num() * dt; if (acc[a.id] >= 1) { const k = Math.floor(acc[a.id]); acc[a.id] -= k; autoTaps(k, a.id); } }
    const early = VT - S.runAt < 30000; if (early) { tps = tps || 3; look = 5; }
    const nt = Math.round(tps * dt); for (let i = 0; i < nt; i++) tap();
    processAuto(); checkPeople(); refreshReqs(); checkJournal(); checkAch(); checkFeats(true);
    if (VT - lastAct >= look * 1000) { lastAct = VT; act(); }
  };
  window.canStone = () => S.unlocked.a3 && can(missingCost(STONE_IN, 1), 1);
  const big = x => fmtBig(N(x));
  window.snap = () => ({ t: (VT - S.runAt) / 3600000, mana: big(S.mana), total: big(S.st.totalMana), rate: big(incomeRate()), areas: Object.keys(S.unlocked).length,
    mis: MIS.filter(m => !misOpen(m)).length, homs: S.homs.map(h => h.k + h.lv).join(' '), stones: big(stoneGain()), up: JSON.stringify(S.up), bad: [S.mana, S.stones, S.skill, incomeRate()].some(x => !isFinite(x.e) || Number.isNaN(x.m)) });
  window.doPrestige = () => {
    const g = prestige(); S.runAt = VT;
    buyPuMax();
    return { g: big(g), pu: JSON.stringify(S.pu) };
  };
  // 層まで遊ぶ: 開いた自動はゲームのものを使い、まだ自動でない周回と層は、できるようになったらすぐ進む
  let elapsed = 0;
  window.layStep = (look) => {
    simStep(5, 0, look); elapsed += 5;
    runAutos();
    if (!autoOn('stone') && canStone()) doPrestige();
    for (let k = S.lay.best + 1; k >= 2; k--) {
      if (k <= S.lay.best - 5 + 0 && autoOn('lay' + k)) continue;
      const g = layGain(k);
      if (g.gte(1) && g.gte(layPts(k).max(1))) { layReset(k); break; }
    }
    return S.lay.best;
  };
  window.laySnap = () => ({ h: elapsed / 3600, best: S.lay.best, runs: S.life.prestiges, mana: big(S.mana), pts: Object.keys(S.lay.pts).map(k => k + ':' + big(S.lay.pts[k])).join(' '), e1: big(layEarned(1)) });
  return 1;
})()`)})`);
if (process.argv[2] === 'lay') {
  const HOURS = Number(process.argv[3] || 24), L = Number(process.argv[4] || 60);
  let last = 1, nextH = 1;
  for (;;) {
    const r = await ev(`window.__E(${JSON.stringify(`(() => { const b0 = S.lay.best; for (let i = 0; i < 72; i++) { const b = layStep(${L}); if (b !== b0) return laySnap(); } return laySnap(); })()`)})`);
    if (r.best !== last || r.h >= nextH) { console.log(`${r.h.toFixed(2)}時間: 第${r.best}層　周回 ${r.runs}回　マナ ${r.mana}　層の石 ${r.pts || '-'}　第2層へ向けた賢者の石 ${r.e1}`); last = r.best; while (nextH <= r.h) nextH *= 2; }
    if (r.h >= HOURS) break;
  }
  ws.close(); chrome.kill(); server.close(); process.exit(0);
}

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
  console.log(`  稼ぐ力 ${s.rate}/秒　累計 ${s.total}　賢者の石 +${s.stones}${s.bad ? '　数が壊れた' : ''}`);
  if (!done) break;
  const p = await ev('doPrestige()');
  console.log(`  周回: 石 +${p.g}　石の強化 ${p.pu}`);
}
ws.close(); chrome.kill(); server.close();
