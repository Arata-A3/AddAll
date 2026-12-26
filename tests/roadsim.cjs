// 限りない道の釣り合いを見る。使い方: node tests/roadsim.cjs [旅の回数]
const R = require('../proto/road-core.js');
const S = R.fresh();
const TRIPS = +process.argv[2] || 30, TURN = 1, ZIP = 0.1;
for (let t = 0; t < TRIPS; t++) {
  // 準備: 部位ごとに、持っているうちでいちばん強いものを身につける
  const pref = { w: ['sword', 'hammer', 'twin'], a: ['armor', 'thorn', 'cloak'], c1: ['fang', 'bell', 'map'], c2: ['map', 'bell', 'mask'] };
  for (const k of Object.keys(pref)) { const pick = pref[k].find(id => S.items[id] && !Object.values(S.eq).includes(id)); if (pick && (!S.eq[k] || pref[k].indexOf(S.eq[k]) < 0 || pref[k].indexOf(pick) < pref[k].indexOf(S.eq[k]))) { R.unwear(S, pick); S.eq[k] = pick; } }
  R.startRun(S);
  let sec = 0, turns = 0;
  while (S.run && turns < 5000) {
    const r = S.run, st = R.stats(S);
    const gate = R.isGate(r.s);
    S.stance = R.has(r.s, 'hard') && !R.canZip(S) ? 'charge' : 'norm';
    if (r.hp < st.hp * 0.35) R.potion(S);
    if (gate) R.cheer(S);
    R.engage(S);
    const zip = R.canZip(S);
    R.turn(S); turns++;
    sec += zip ? ZIP : TURN;
  }
  const L = S.last;
  console.log(`旅${String(L.trip).padStart(3)}  到達${String(L.reached).padStart(4)}  最高${String(S.best).padStart(4)}  Lv${String(S.lv).padStart(4)}  一撃${String(L.zip).padStart(4)}/${String(L.kills).padStart(4)}  ${Math.round(sec)}秒  持ち物${Object.keys(S.items).length}`);
}
