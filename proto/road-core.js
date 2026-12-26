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
    { id: 'reflect', name: '跳ね返す', desc: '受けた痛手の 3 割を返してくる' },
    { id: 'curse', name: '呪う', desc: '応援と吸血が効かない' },
  ];
  // 持ち物: 武器・防具・飾り。飾りは 2 つまで身につけられる
  const ITEMS = [
    { id: 'sword', slot: 'w', name: '剣', icon: 'sword', desc: '攻撃が上がる' },
    { id: 'hammer', slot: 'w', name: '大槌', icon: 'hammer', desc: '攻撃が少し上がり、ためた一撃が重くなる' },
    { id: 'twin', slot: 'w', name: '双剣', icon: 'twin', desc: '1 手に 2 回切る。1 回は軽い' },
    { id: 'spear', slot: 'w', name: '槍', icon: 'spear', desc: 'どの相手にも、最初の 1 回だけ深く突く' },
    { id: 'whip', slot: 'w', name: '鞭', icon: 'whip', desc: '1 手に 3 回打つ。1 回はとても軽い' },
    { id: 'armor', slot: 'a', name: '鎧', icon: 'shield', desc: '体力が上がる' },
    { id: 'thorn', slot: 'a', name: '棘の鎧', icon: 'thorn', desc: '体力が少し上がり、受けた痛手の一部を返す' },
    { id: 'cloak', slot: 'a', name: '外套', icon: 'cloak', desc: '体力が少し上がり、ときどき攻撃をかわす' },
    { id: 'mirror', slot: 'a', name: '鏡の盾', icon: 'mirror', desc: '体力が少し上がり、守っている間は受けた痛手を返す' },
    { id: 'robe', slot: 'a', name: '祈りの衣', icon: 'robe', desc: '体力が少し上がり、薬がよく効く' },
    { id: 'fang', slot: 'c', name: '吸血の牙', icon: 'fang', desc: '与えた痛手の一部だけ体力が戻る' },
    { id: 'bell', slot: 'c', name: '祈りの鈴', icon: 'bell', desc: '応援が強くなる' },
    { id: 'map', slot: 'c', name: '旅の地図', icon: 'map', desc: '手に入る経験が増える' },
    { id: 'mask', slot: 'c', name: '怒りの面', icon: 'mask', desc: '体力が減っているほど攻撃が上がる' },
    { id: 'hourglass', slot: 'c', name: '砂時計', icon: 'hourglass', desc: '力をためる手が 1 つ減る' },
    { id: 'ring', slot: 'c', name: '連撃の指輪', icon: 'ring', desc: '同じ相手に当てるたび、次の 1 回が強くなる' },
    { id: 'soul', slot: 'c', name: '魂の石', icon: 'soul', desc: '身につけて一撃で倒すたび魂がたまり、攻撃がずっと上がる' },
    { id: 'charm', slot: 'c', name: '守りの護符', icon: 'charm', desc: '守っていても攻撃が弱まらない' },
  ];
  const KINDS = [{ id: 'w', name: '武器' }, { id: 'a', name: '防具' }, { id: 'c', name: '飾り' }];
  const SLOTS = [{ id: 'w', kind: 'w' }, { id: 'a', kind: 'a' }, { id: 'c1', kind: 'c' }, { id: 'c2', kind: 'c' }];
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
  // 番人の性質。50 番目より先の番人は 2 つ持つ
  const traits = s => { const i = s / 10 - 1, t = [TRAITS[i % TRAITS.length]]; if (i >= 5) t.push(TRAITS[(i + 3) % TRAITS.length]); return t; };
  const has = (s, id) => isGate(s) && traits(s).some(t => t.id === id);
  const foeName = s => (isGate(s) ? '番人の' : '') + FOES[Math.floor((s - 1) / 5) % FOES.length];
  const foeHp = s => 20 * Math.pow(G, s - 1) * (isGate(s) ? 2.5 : 1);
  const foeAtk = s => 5 * Math.pow(G, s - 1) * (isGate(s) ? 1.25 : 1);
  const foeXp = s => 4 * Math.pow(G, s - 1) * (isGate(s) ? 6 : 1);
  const xpNeed = lv => 12 * Math.pow(XN, lv - 1);

  const fresh = () => ({ lv: 1, xp: 0, best: 0, trips: 0, items: {}, eq: { w: null, a: null, c1: null, c2: null }, soul: 0, gates: {}, stance: 'norm', run: null, last: null });

  // 品質による倍率。100% で完璧（少し上乗せ）
  const qf = q => q >= 100 ? 1.25 : 0.5 + 0.5 * q / 100;
  const itemPow = (S, id) => { const it = S.items[id]; return it ? Math.pow(G, it.lv - 1) * qf(it.q) : 0; };
  const worn = (S, id) => Object.values(S.eq).includes(id) && S.items[id];
  // 前の版の保存（飾りがひとつ）を直す
  function migrate(S) {
    if ('c' in S.eq) { S.eq.c1 = S.eq.c; S.eq.c2 = null; delete S.eq.c; }
    if (S.soul == null) S.soul = 0;
  }

  function stats(S) {
    const b = Math.pow(LV, S.lv - 1);
    let atk = 8 * b, hp = 40 * b;
    const w = S.eq.w, a = S.eq.a;
    if (w === 'sword') atk += 7 * itemPow(S, w);
    if (w === 'hammer') atk += 4 * itemPow(S, w);
    if (w === 'twin') atk += 5 * itemPow(S, w);
    if (w === 'spear') atk += 5 * itemPow(S, w);
    if (w === 'whip') atk += 4 * itemPow(S, w);
    if (a === 'armor') hp += 35 * itemPow(S, a);
    if (a === 'thorn') hp += 18 * itemPow(S, a);
    if (a === 'cloak') hp += 14 * itemPow(S, a);
    if (a === 'mirror') hp += 16 * itemPow(S, a);
    if (a === 'robe') hp += 20 * itemPow(S, a);
    const q = id => worn(S, id) ? qf(S.items[id].q) : 0;
    atk *= 1 + 0.004 * S.soul * q('soul');
    return {
      atk, hp,
      hits: worn(S, 'whip') ? 3 : worn(S, 'twin') ? 2 : 1,
      per: worn(S, 'whip') ? 0.4 : worn(S, 'twin') ? 0.65 : 1,
      first: 1.5 * q('spear'),
      chargeTurns: worn(S, 'hourglass') ? 2 : 3,
      mirror: q('mirror'),
      heal: 0.6 * (1 + q('robe')),
      mask: 2 * q('mask'),
      ring: 0.12 * q('ring'),
      soul: !!worn(S, 'soul'),
      charm: !!worn(S, 'charm'),
      chargeMul: worn(S, 'hammer') ? 3 + 2 * q('hammer') : 3,
      thorns: 0.5 * q('thorn'),
      evade: 0.3 * q('cloak'),
      drain: 0.25 * q('fang'),
      cheerMul: worn(S, 'bell') ? 2 + 1.2 * q('bell') : 2,
      xpMul: 1 + q('map'),
    };
  }

  // 指示と応援による、与える痛手の倍率
  function dealMul(S, st) {
    const r = S.run;
    const stance = S.stance === 'atk' ? 1.5 : S.stance === 'def' && !st.charm ? 0.5 : 1;
    const cheer = r.cheer > 0 && !has(r.s, 'curse') ? st.cheerMul : 1;
    const mask = 1 + st.mask * (1 - Math.max(0, r.hp) / st.hp);
    return stance * cheer * mask;
  }
  // 1 手ぶんの攻撃（何回か当たる）の痛手の合計。硬い相手は 1 回ごとに減らされる
  function strike(st, s, hitsTaken, mul) {
    let total = 0, n = hitsTaken;
    for (let i = 0; i < st.hits; i++) {
      let m = mul * st.per * (1 + st.ring * n);
      if (n === 0) m *= 1 + st.first;
      let d = st.atk * m;
      if (has(s, 'hard')) d = Math.max(0, d - foeAtk(s) * 2.2);
      total += d; n++;
    }
    return total;
  }

  function startRun(S) {
    S.trips++;
    S.run = { s: 1, hp: stats(S).hp, potions: POTIONS, cheer: 0, cd: 0, kills: 0, zip: 0, xp: 0, found: [], log: [], foe: null, cleared: [] };
    nextFoe(S);
  }
  function nextFoe(S) {
    const r = S.run;
    r.foe = { hp: foeHp(r.s), turns: 0, charge: 0, hits: 0 };
    // 番人の前では、一撃で倒せないかぎり立ち止まって合図を待つ
    r.waiting = isGate(r.s) && !canZip(S);
  }

  // 相手を一撃で倒せるなら、手番を待たずに越える
  function canZip(S) {
    const r = S.run, st = stats(S);
    if (r.foe.turns > 0) return false;
    return strike(st, r.s, 0, dealMul(S, st)) >= r.foe.hp;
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
    if (!it) { S.items[id] = { lv, q }; return 'new'; }
    const hi = Math.max(it.q, q);
    it.lv = Math.max(it.lv, lv);
    it.q = Math.min(100, hi + (100 - hi) * 0.12 + 1);
    if (it.q > 99.95) it.q = 100;
    return it.q >= 100 ? 'perfect' : 'up';
  }

  // 空いている所があれば、拾った物をすぐ身につける
  function autoWear(S, id) {
    const kind = ITEMS.find(x => x.id === id).slot;
    const sl = SLOTS.find(x => x.kind === kind && !S.eq[x.id]);
    if (sl) S.eq[sl.id] = id;
  }
  // 身につける。飾りが 2 つともふさがっていたら、先に付けたほうと入れ替える
  function wear(S, id) {
    if (!S.items[id] || Object.values(S.eq).includes(id)) return;
    const kind = ITEMS.find(x => x.id === id).slot;
    if (kind !== 'c') { S.eq[kind] = id; return; }
    if (!S.eq.c1) S.eq.c1 = id; else if (!S.eq.c2) S.eq.c2 = id; else { S.eq.c1 = S.eq.c2; S.eq.c2 = id; }
  }
  function unwear(S, id) { for (const k of ['c1', 'c2']) if (S.eq[k] === id) S.eq[k] = null; }

  function win(S, zipped) {
    const r = S.run, s = r.s, ev = [];
    const st = stats(S);
    const up = gainXp(S, foeXp(s) * st.xpMul);
    if (up) ev.push({ t: 'lv', n: S.lv });
    r.kills++;
    if (zipped) { r.zip++; if (st.soul) S.soul++; }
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
      if (res === 'new') autoWear(S, id);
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
    const deal = dealMul(S, st);
    const take = S.stance === 'atk' ? 1.5 : S.stance === 'def' ? 0.4 : 1;
    // 旅人の番
    let mul = deal, act = true;
    if (S.stance === 'charge') {
      f.charge++;
      if (f.charge < st.chargeTurns) { act = false; ev.push({ t: 'charge', n: f.charge }); }
      else { mul *= st.chargeMul; f.charge = 0; ev.push({ t: 'big' }); }
    } else f.charge = 0;
    if (act) {
      const total = strike(st, s, f.hits, mul);
      f.hits += st.hits;
      f.hp -= total;
      if (st.drain && !has(s, 'curse')) r.hp = Math.min(st.hp, r.hp + total * st.drain);
      ev.push({ t: 'hit', d: total, n: st.hits });
      if (has(s, 'reflect') && total > 0) { r.hp -= total * 0.3; ev.push({ t: 'hurt', d: total * 0.3, back: 1 }); }
    }
    if (r.hp <= 0) { endRun(S, 'fell'); ev.push({ t: 'fell' }); return ev; }
    if (f.hp <= 0) return ev.concat(win(S, false));
    // 相手の番
    const times = has(s, 'fast') ? 2 : 1;
    for (let i = 0; i < times; i++) {
      if (Math.random() < st.evade) { ev.push({ t: 'evade' }); continue; }
      let d = foeAtk(s) * take * (has(s, 'rage') ? Math.pow(1.18, f.turns - 1) : 1);
      r.hp -= d;
      ev.push({ t: 'hurt', d });
      let back = d * st.thorns + (S.stance === 'def' ? d * st.mirror : 0);
      if (back) { f.hp -= back; ev.push({ t: 'back', d: back }); }
    }
    if (f.hp <= 0 && r.hp > 0) return ev.concat(win(S, false));
    if (has(s, 'regen')) f.hp = Math.min(foeHp(s), f.hp + foeHp(s) * 0.08);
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
    r.hp = Math.min(st.hp, r.hp + st.hp * st.heal);
    return true;
  }

  function endRun(S, why) {
    const r = S.run;
    S.last = { trip: S.trips, why, reached: r.s, kills: r.kills, zip: r.zip, xp: r.xp, found: r.found, cleared: r.cleared };
    S.run = null;
  }

  const api = { KINDS, traits, has, migrate, wear, unwear, AREAS, areaIndex, areaName, engage, FOES, TRAITS, ITEMS, SLOTS, STANCES, CHEER_TURNS, CHEER_CD, POTIONS, isGate, foeName, foeHp, foeAtk, xpNeed, fresh, qf, stats, startRun, turn, cheer, potion, endRun, canZip, pickItem };
  if (typeof module !== 'undefined') module.exports = api; else root.ROAD = api;
})(this);
