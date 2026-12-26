// 限りない道のしくみ（画面に依存しない部分）。ブラウザでは window.ROAD、node では require で使う
(function (root) {
  'use strict';

  const FOES = ['スライム', 'こうもり', '野犬', '骸骨', '石像', '影の兵', '火の精', '鎧の亡霊', '竜の子', '巨人', '星の獣', '古い神'];
  // 難所の性質: 10 番ごとに順にめぐる
  const TRAITS = [
    { id: 'hard', name: '硬い', desc: '1 回ごとの痛手を大きく減らす' },
    { id: 'fast', name: '速い', desc: '1 手に 2 回攻撃してくる' },
    { id: 'regen', name: '治る', desc: '毎手、体力が戻る' },
    { id: 'rage', name: '怒る', desc: '手が進むほど攻撃が強くなる' },
  ];
  // 持ち物: 部位ごとに 3 つ
  const ITEMS = [
    { id: 'sword', slot: 'w', name: '剣', icon: 'sword', desc: '攻撃が上がる' },
    { id: 'hammer', slot: 'w', name: '大槌', icon: 'hammer', desc: '攻撃が少し上がり、ためた一撃が重くなる' },
    { id: 'twin', slot: 'w', name: '双剣', icon: 'twin', desc: '1 手に 2 回切る。1 回は軽い' },
    { id: 'armor', slot: 'a', name: '鎧', icon: 'shield', desc: '体力が上がる' },
    { id: 'thorn', slot: 'a', name: '棘の鎧', icon: 'thorn', desc: '体力が少し上がり、受けた痛手の一部を返す' },
    { id: 'cloak', slot: 'a', name: '外套', icon: 'cloak', desc: '体力が少し上がり、ときどき攻撃をかわす' },
    { id: 'fang', slot: 'c', name: '吸血の牙', icon: 'fang', desc: '与えた痛手の一部だけ体力が戻る' },
    { id: 'bell', slot: 'c', name: '祈りの鈴', icon: 'bell', desc: '応援が強くなる' },
    { id: 'map', slot: 'c', name: '旅の地図', icon: 'map', desc: '手に入る経験が増える' },
  ];
  const SLOTS = [{ id: 'w', name: '武器' }, { id: 'a', name: '防具' }, { id: 'c', name: '飾り' }];
  const STANCES = [
    { id: 'atk', name: '攻めて' },
    { id: 'norm', name: 'いつもどおり' },
    { id: 'def', name: '守って' },
    { id: 'charge', name: 'ためて' },
  ];

  const G = 1.25;          // 1 番進むごとに相手が強くなる割合
  const LV = 1.2;          // 1 レベルごとに強くなる割合
  const XN = 1.25;         // 1 レベルごとに必要な経験が増える割合
  const CHEER_TURNS = 5, CHEER_CD = 12, POTIONS = 2;

  // 場所: 10 番ごとに変わる。ひと回りしたら「奥の」を付けてくり返す
  const AREAS = ['草原', '森', '洞窟', '砂の道', '湿地', '雪山', '火山', '古城', '雲の道', '星の野'];
  const areaIndex = s => Math.floor((s - 1) / 10);
  const areaName = s => { const i = areaIndex(s); return '奥の'.repeat(Math.floor(i / AREAS.length)) + AREAS[i % AREAS.length]; };
  const isGate = s => s % 10 === 0;
  const trait = s => TRAITS[(s / 10 - 1) % TRAITS.length];
  const foeName = s => (isGate(s) ? '番人の' : '') + FOES[Math.floor((s - 1) / 5) % FOES.length];
  const foeHp = s => 20 * Math.pow(G, s - 1) * (isGate(s) ? 2.5 : 1);
  const foeAtk = s => 5 * Math.pow(G, s - 1) * (isGate(s) ? 1.25 : 1);
  const foeXp = s => 4 * Math.pow(G, s - 1) * (isGate(s) ? 6 : 1);
  const xpNeed = lv => 12 * Math.pow(XN, lv - 1);

  const fresh = () => ({ lv: 1, xp: 0, best: 0, trips: 0, items: {}, eq: { w: null, a: null, c: null }, gates: {}, stance: 'norm', run: null, last: null });

  // 品質による倍率。100% で完璧（少し上乗せ）
  const qf = q => q >= 100 ? 1.25 : 0.5 + 0.5 * q / 100;
  const itemPow = (S, id) => { const it = S.items[id]; return it ? Math.pow(G, it.lv - 1) * qf(it.q) : 0; };
  const worn = (S, id) => Object.values(S.eq).includes(id) && S.items[id];

  function stats(S) {
    const b = Math.pow(LV, S.lv - 1);
    let atk = 8 * b, hp = 40 * b;
    const w = S.eq.w, a = S.eq.a;
    if (w === 'sword') atk += 7 * itemPow(S, w);
    if (w === 'hammer') atk += 4 * itemPow(S, w);
    if (w === 'twin') atk += 5 * itemPow(S, w);
    if (a === 'armor') hp += 35 * itemPow(S, a);
    if (a === 'thorn') hp += 18 * itemPow(S, a);
    if (a === 'cloak') hp += 14 * itemPow(S, a);
    const q = id => worn(S, id) ? qf(S.items[id].q) : 0;
    return {
      atk, hp,
      hits: worn(S, 'twin') ? 2 : 1,
      chargeMul: worn(S, 'hammer') ? 3 + 2 * q('hammer') : 3,
      thorns: 0.5 * q('thorn'),
      evade: 0.3 * q('cloak'),
      drain: 0.25 * q('fang'),
      cheerMul: worn(S, 'bell') ? 2 + 1.2 * q('bell') : 2,
      xpMul: 1 + q('map'),
    };
  }

  // 1 回の攻撃の痛手（硬い相手は 1 回ごとに減らされる）
  function hitDmg(st, s, mul) {
    const per = st.hits === 2 ? 0.65 : 1;
    let d = st.atk * per * mul;
    if (isGate(s) && trait(s).id === 'hard') d = Math.max(0, d - foeAtk(s) * 2.2);
    return d;
  }

  function startRun(S) {
    S.trips++;
    S.run = { s: 1, hp: stats(S).hp, potions: POTIONS, cheer: 0, cd: 0, kills: 0, zip: 0, xp: 0, found: [], log: [], foe: null, cleared: [] };
    nextFoe(S);
  }
  function nextFoe(S) {
    const r = S.run;
    r.foe = { hp: foeHp(r.s), turns: 0, charge: 0 };
    // 番人の前では、一撃で倒せないかぎり立ち止まって合図を待つ
    r.waiting = isGate(r.s) && !canZip(S);
  }

  // 相手を一撃で倒せるなら、手番を待たずに越える
  function canZip(S) {
    const r = S.run, st = stats(S);
    if (r.foe.turns > 0) return false;
    const mul = (S.stance === 'atk' ? 1.5 : S.stance === 'def' ? 0.5 : 1) * (r.cheer > 0 ? st.cheerMul : 1);
    return hitDmg(st, r.s, mul) * st.hits >= r.foe.hp;
  }

  function gainXp(S, x) {
    const st0 = stats(S);
    S.xp += x; S.run.xp += x;
    let up = 0;
    while (S.xp >= xpNeed(S.lv)) { S.xp -= xpNeed(S.lv); S.lv++; up++; }
    if (up) { const st1 = stats(S); S.run.hp *= st1.hp / st0.hp; }
    return up;
  }

  // 同じ持ち物をまた拾ったら、良いほうを受け継いで品質が上がる（100% で完璧）
  function pickItem(S, id, lv, q) {
    const it = S.items[id];
    if (!it) { S.items[id] = { lv, q }; const sl = ITEMS.find(x => x.id === id).slot; if (!S.eq[sl]) S.eq[sl] = id; return 'new'; }
    const hi = Math.max(it.q, q);
    it.lv = Math.max(it.lv, lv);
    it.q = Math.min(100, hi + (100 - hi) * 0.12 + 1);
    if (it.q > 99.95) it.q = 100;
    return it.q >= 100 ? 'perfect' : 'up';
  }

  function win(S, zipped) {
    const r = S.run, s = r.s, ev = [];
    const st = stats(S);
    const up = gainXp(S, foeXp(s) * st.xpMul);
    if (up) ev.push({ t: 'lv', n: S.lv });
    r.kills++;
    if (zipped) r.zip++;
    if (isGate(s)) {
      const g = S.gates[s];
      const turns = zipped ? 0 : r.foe.turns;
      if (!g) { S.gates[s] = { trip: S.trips, turns, last: turns }; ev.push({ t: 'gateFirst', s, turns }); }
      else { const before = g.last; g.last = turns; ev.push({ t: 'gateAgain', s, turns, first: g.turns, firstTrip: g.trip, before }); }
      r.cleared.push(s);
    }
    if (isGate(s) || Math.random() < 0.07) {
      const id = ITEMS[Math.floor(Math.random() * ITEMS.length)].id;
      const res = pickItem(S, id, s, 15 + Math.random() * 45);
      r.found.push(id);
      ev.push({ t: 'item', id, res });
    }
    // 勝つたびに少し休んで、体力が戻る
    r.hp = Math.min(st.hp, r.hp + st.hp * 0.25);
    r.s++;
    if (r.s - 1 > S.best) S.best = r.s - 1;
    nextFoe(S);
    return ev;
  }

  // 1 手すすめる。起きたことを返す
  function turn(S) {
    const r = S.run, s = r.s, f = r.foe, st = stats(S), ev = [];
    if (r.waiting) return ev;
    if (canZip(S)) return win(S, true).concat([{ t: 'zip' }]);
    f.turns++;
    if (r.cheer > 0) r.cheer--; else if (r.cd > 0) r.cd--;
    const deal = (S.stance === 'atk' ? 1.5 : S.stance === 'def' ? 0.5 : 1) * (r.cheer > 0 ? st.cheerMul : 1);
    const take = S.stance === 'atk' ? 1.5 : S.stance === 'def' ? 0.4 : 1;
    // 旅人の番
    let mul = deal, act = true;
    if (S.stance === 'charge') {
      f.charge++;
      if (f.charge < 3) { act = false; ev.push({ t: 'charge', n: f.charge }); }
      else { mul *= st.chargeMul; f.charge = 0; ev.push({ t: 'big' }); }
    } else f.charge = 0;
    if (act) {
      let total = 0;
      for (let i = 0; i < st.hits; i++) total += hitDmg(st, s, mul);
      f.hp -= total;
      if (st.drain) r.hp = Math.min(st.hp, r.hp + total * st.drain);
      ev.push({ t: 'hit', d: total });
    }
    if (f.hp <= 0) return ev.concat(win(S, false));
    // 相手の番
    const tr = isGate(s) ? trait(s).id : '';
    const times = tr === 'fast' ? 2 : 1;
    for (let i = 0; i < times; i++) {
      if (Math.random() < st.evade) { ev.push({ t: 'evade' }); continue; }
      let d = foeAtk(s) * take * (tr === 'rage' ? Math.pow(1.18, f.turns - 1) : 1);
      r.hp -= d;
      ev.push({ t: 'hurt', d });
      if (st.thorns) { f.hp -= d * st.thorns; }
    }
    if (f.hp <= 0 && r.hp > 0) return ev.concat(win(S, false));
    if (tr === 'regen') f.hp = Math.min(foeHp(s), f.hp + foeHp(s) * 0.08);
    if (r.hp <= 0) { endRun(S, 'fell'); ev.push({ t: 'fell' }); }
    return ev;
  }

  function engage(S) { if (S.run) S.run.waiting = false; }

  function cheer(S) {
    const r = S.run;
    if (!r || r.cheer > 0 || r.cd > 0) return false;
    r.cheer = CHEER_TURNS; r.cd = CHEER_CD;
    const st = stats(S);
    r.hp = Math.min(st.hp, r.hp + st.hp * 0.15);
    return true;
  }
  function potion(S) {
    const r = S.run;
    if (!r || r.potions <= 0) return false;
    const st = stats(S);
    if (r.hp >= st.hp) return false;
    r.potions--;
    r.hp = Math.min(st.hp, r.hp + st.hp * 0.6);
    return true;
  }

  function endRun(S, why) {
    const r = S.run;
    S.last = { trip: S.trips, why, reached: r.s, kills: r.kills, zip: r.zip, xp: r.xp, found: r.found, cleared: r.cleared };
    S.run = null;
  }

  const api = { AREAS, areaIndex, areaName, engage, FOES, TRAITS, ITEMS, SLOTS, STANCES, CHEER_TURNS, CHEER_CD, POTIONS, isGate, trait, foeName, foeHp, foeAtk, xpNeed, fresh, qf, stats, startRun, turn, cheer, potion, endRun, canZip, pickItem };
  if (typeof module !== 'undefined') module.exports = api; else root.ROAD = api;
})(this);
