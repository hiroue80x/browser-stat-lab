// ===== パス図エディタ：複製・形のコピー・図の中の適合度と間接効果 =====

// ----- 選んでいる変数 -----
const semPicked = m => { const ids = (SE.msel || []).length ? SE.msel : SE.sel ? [SE.sel] : []; return ids.map(id => m.nodes.find(n => n.id === id)).filter(Boolean); };
const semSay = t => { SE.say = t; renderSemEditor(); }; // 図の下のほうに、次の操作まで出す
const semHalf = n => { const z = nodeSize(n); return n.kind === 'lat' ? [z.rx, z.ry] : [z.w / 2, z.h / 2]; };

// ----- 複製（潜在変数は指標ごと）-----
function semCopyPart(m, alone) { // 選んだ変数と、その間の矢印・共分散を取り出す
  const ns = semPicked(m); if (!ns.length) return null;
  const set = new Set(ns); if (!alone) ns.filter(n => n.kind === 'lat').forEach(L => semIndsOf(m, L).forEach(n => set.add(n)));
  const ids = new Set([...set].map(n => n.id)), cl = o => JSON.parse(JSON.stringify(o));
  return { nodes: cl(m.nodes.filter(n => ids.has(n.id))), edges: cl(m.edges.filter(e => ids.has(e.from) && ids.has(e.to))) };
}
function semCopyName(name) { // 因子1 → 因子2、番号のない名前 → 因子1 など（短い仮の名前）
  const m = state.db.semModel, taken = new Set([...m.nodes.map(n => n.name), ...state.db.cols.map(c => c.name)]), q = name.match(/^(.*?)(\d+)$/);
  if (q) { let k = +q[2] + 1; while (taken.has(q[1] + k)) k++; return q[1] + k; }
  return semUniqueName('因子');
}
function semPastePart(part) {
  const m = state.db.semModel; if (!part || !part.nodes.length) return; semPush(); semSetK(m);
  const lats = part.nodes.filter(n => n.kind === 'lat'), L0 = lats[0], inds = L0 ? part.nodes.filter(n => n.kind === 'obs' && part.edges.some(e => e.type === 'path' && e.from === L0.id && e.to === n.id)) : [];
  // 置き場所：指標が左右にあるときは下へ、上下にあるときは右へ、ほかの変数と重ならないところまでずらす
  const across = inds.length ? Math.abs(S.mean(inds.map(n => n.x)) - L0.x) < Math.abs(S.mean(inds.map(n => n.y)) - L0.y) : false, step = 10;
  const hit = (dx, dy) => part.nodes.some(a => { const [aw, ah] = semHalf(a); return m.nodes.some(b => { const [bw, bh] = semHalf(b); return Math.abs(a.x + dx - b.x) < aw + bw + 30 && Math.abs(a.y + dy - b.y) < ah + bh + 30; }); });
  let k = 1; while (k < 1000 && hit(across ? k * step : 0, across ? 0 : k * step)) k++;
  const dx = across ? k * step : 0, dy = across ? 0 : k * step, map = {}, add = [];
  part.nodes.forEach(o => { const n = { ...JSON.parse(JSON.stringify(o)), id: 'n' + m.nid++, x: o.x + dx, y: o.y + dy }; if (o.kind === 'lat') n.name = semCopyName(o.name); else { n.name = semUniqueName('観測'); n.ph = true; } map[o.id] = n.id; m.nodes.push(n); add.push(n); });
  part.edges.forEach(e => m.edges.push({ ...JSON.parse(JSON.stringify(e)), id: 'e' + m.nid++, from: map[e.from], to: map[e.to] }));
  if (lats.length === 1) { SE.msel = []; SE.sel = map[L0.id]; } else if (add.length === 1) { SE.msel = []; SE.sel = add[0].id; } else { SE.sel = null; SE.msel = add.map(n => n.id); }
  SE.tool = 'select'; const ph = add.filter(n => n.ph).length;
  SE.say = `複製しました。${ph ? `点線の四角（${ph} 個）には、右の「データの変数」を順にクリックすると上から入ります。` : ''}${lats.length ? '潜在変数の名前はダブルクリックで変えられます。' : ''}`;
  semChanged(true);
}
const SEM_PICK_MSG = '先に、コピーする変数をクリックして選んでください（Shift＋クリックや、囲んで複数選ぶこともできます）。';
function semDuplicate(alone) { const p = semCopyPart(state.db.semModel, alone); if (!p) { alert(SEM_PICK_MSG); return; } semPastePart(p); }

// ----- 形（大きさ・指標の並び方・誤差の向き）のコピー -----
const semLook = n => { const z = nodeSize(n), o = n.kind === 'lat' ? { rx: z.rx, ry: z.ry } : { w: z.w, h: z.h }; if (semK.follow) o.fk = semFs(n) / semK.font; return o; };
const semUnlook = n => { ['rx', 'ry', 'w', 'h', 'fk'].forEach(k => delete n[k]); };
const semTight = n => { const z = nodeSize(n); return tw(n.name) * semFs(n) > (n.kind === 'lat' ? z.rx * 2 - 8 : z.w - 4); }; // 名前が図形からはみ出す
function semShapeCopy() {
  const m = state.db.semModel, ns = semPicked(m); if (ns.length !== 1) { alert('形をコピーするもとの変数を 1 つだけ選んでください。'); return; }
  semSetK(m); const n = ns[0], s = { kind: n.kind, name: n.name, id: n.id, look: semLook(n), errAng: n.errAng };
  const inds = n.kind === 'lat' ? semIndsOf(m, n) : [];
  if (inds.length) { s.side = semIndSide(m, n, inds); const ax = s.side === 'L' || s.side === 'R' ? 'y' : 'x';
    s.inds = [...inds].sort((a, b) => a[ax] - b[ax]).map(o => ({ dx: o.x - n.x, dy: o.y - n.y, look: semLook(o), errAng: o.errAng, lo: (m.edges.find(e => e.type === 'path' && e.from === n.id && e.to === o.id) || {}).lo })); }
  SE.shape = s; semSay(`「${n.name}」の形をコピーしました。そろえたい${n.kind === 'lat' ? '潜在変数' : '観測変数'}を選んで（複数可）「形を貼り付け」を押してください。`);
}
function semShapePaste() {
  const m = state.db.semModel, s = SE.shape; if (!s) { alert('先に、もとになる変数を選んで「形をコピー」を押してください。'); return; }
  const kj = s.kind === 'lat' ? '潜在変数（楕円）' : '観測変数（四角）', ts = semPicked(m).filter(n => n.kind === s.kind && n.id !== s.id);
  if (!ts.length) { alert(`「${s.name}」の形を貼り付ける${kj}を選んでください。`); return; }
  semPush(); semSetK(m); const setLook = (n, look) => { semUnlook(n); Object.assign(n, look); }, setAng = (n, a) => { if (a == null) delete n.errAng; else n.errAng = a; };
  ts.forEach(n => {
    const inds = s.inds ? semIndsOf(m, n) : [], side = inds.length ? semIndSide(m, n, inds) : s.side;
    const fx = 'LR'.includes(side) && 'LR'.includes(s.side) && side !== s.side ? -1 : 1, fy = 'TB'.includes(side) && 'TB'.includes(s.side) && side !== s.side ? -1 : 1; // 指標が反対側にあるときは左右（上下）を反転して合わせる
    const ang = a => a == null ? null : Math.atan2(fy * Math.sin(a), fx * Math.cos(a));
    const turn = !!inds.length && 'LR'.includes(side) !== 'LR'.includes(s.side); // 指標の並ぶ向きが縦と横で違うときは、向きを変えずに大きさだけ合わせて並べ直す
    setLook(n, s.look); if (!turn) setAng(n, ang(s.errAng)); if (!inds.length) return;
    if (turn) { inds.forEach(o => setLook(o, s.inds[0].look)); semArrangeInds(m, n, side); return; }
    const ax = 'LR'.includes(side) ? 'y' : 'x', ord = [...inds].sort((a, b) => a[ax] - b[ax]), K = s.inds.length, k = ord.length, f = s.inds[0], l = s.inds[K - 1];
    ord.forEach((o, i) => { // 指標の数が違うときは、中心と間隔をもとに合わせる
      const q = s.inds[Math.min(i, K - 1)], c = [(f.dx + l.dx) / 2, (f.dy + l.dy) / 2], g = K > 1 ? [(l.dx - f.dx) / (K - 1), (l.dy - f.dy) / (K - 1)] : 'LR'.includes(s.side) ? [0, f.look.h + 22] : [f.look.w + 26, 0];
      const d = k === K ? [q.dx, q.dy] : [c[0] + (i - (k - 1) / 2) * g[0], c[1] + (i - (k - 1) / 2) * g[1]];
      o.x = Math.round(n.x + fx * d[0]); o.y = Math.round(n.y + fy * d[1]); setLook(o, q.look); setAng(o, ang(k === K ? q.errAng : null));
      const e = m.edges.find(e => e.type === 'path' && e.from === n.id && e.to === o.id); if (e) { if (k === K && q.lo) e.lo = [fx * q.lo[0], fy * q.lo[1]]; else delete e.lo; }
    });
  });
  const over = ts.flatMap(n => [n, ...(s.inds ? semIndsOf(m, n) : [])]).filter(semTight).map(n => n.name);
  SE.say = `「${s.name}」と同じ形にしました（${ts.length} 個）。${over.length ? `名前がはみ出しています：${over.join('・')}。「大きさをそろえる」を使うと、いちばん大きい図形に合わせられます。` : ''}`; semChanged(false);
}
function semSameSize() { // 選んだ変数を、楕円どうし・四角どうしで、いちばん大きいものに合わせる
  const m = state.db.semModel, ns = semPicked(m), by = ['lat', 'obs'].map(k => ns.filter(n => n.kind === k)).filter(g => g.length > 1);
  if (!by.length) { alert('楕円どうし、または四角どうしを 2 つ以上選んでください（Shift＋クリック、または空いたところをドラッグして囲む）。'); return; }
  semPush(); semSetK(m);
  by.forEach(g => { const ls = g.map(semLook), o = {}; Object.keys(ls[0]).forEach(k => o[k] = Math.max(...ls.map(l => l[k]))); g.forEach(n => { semUnlook(n); Object.assign(n, o); }); });
  SE.say = '大きさをそろえました。'; semChanged(false);
}

// ----- 図の中の表（適合度・間接効果）-----
const SEM_FIT_DEFAULT = ['χ²', 'p', 'CFI', 'TLI', 'RMSEA', 'SRMR'];
const SEM_SLIDERS = { seLatK: 'latK', seObsK: 'obsK', seFontK: 'fontK', seCoefK: 'coefK', seFitK: 'fitK' }; // スライダーの id → モデルの倍率
const SEM_FONTS = { // 書体（Mac・Windows の両方で近いものになるように並べる）
  gothic: "'Hiragino Sans','Yu Gothic','Meiryo',sans-serif", mincho: "'Hiragino Mincho ProN','Yu Mincho','YuMincho','MS PMincho',serif", times: "'Times New Roman','Hiragino Mincho ProN','Yu Mincho','YuMincho',serif",
  arial: "Arial,Helvetica,'Hiragino Sans','Yu Gothic','Meiryo',sans-serif", maru: "'Hiragino Maru Gothic ProN','BIZ UDPGothic','Meiryo',sans-serif", mono: "Menlo,Consolas,'BIZ UDGothic','Hiragino Sans',monospace" };
const SEM_FONT_L = { gothic: 'ゴシック体', mincho: '明朝体', times: 'Times New Roman（和文は明朝体）', arial: 'Arial（和文はゴシック体）', maru: '丸ゴシック体', mono: '等幅' };
const semFontOpts = (cur, first) => `<option value="">${first}</option>` + Object.keys(SEM_FONTS).map(k => `<option value="${k}" ${cur === k ? 'selected' : ''}>${SEM_FONT_L[k]}</option>`).join('');
const semFam = (svg, fam, bold) => { // 図の文字に書体を直接書き込む（画像にしたときも同じになるように）
  if (fam) svg = svg.replace(/font-family:var\(--f-num\);?/g, '').replace(/<text ([^>]*?)style="/g, `<text $1style="font-family:${fam};`);
  return bold ? svg.replace(/<text ([^>]*?)style="/g, '<text $1style="font-weight:700;') : svg;
};
function semBox(cells, cols, fk, head, look = {}) { // cells: [名前, 値, 色]。大きさと、描く関数を返す
  cols = Math.max(1, Math.min(cols || 1, cells.length)); const lh = 17 * fk, w1 = s => tw(String(s)) * (look.bold ? 1.03 : .95) * fk, W0 = [];
  for (let c = 0; c < cols; c++) W0.push(Math.max(...cells.filter((_, i) => i % cols === c).map(([k, v]) => w1(k) + w1(v) + 14 * fk)));
  const gap = 20 * fk, hh = head ? lh : 0, W = Math.max(W0.reduce((a, b) => a + b, 0) + gap * (cols - 1), head ? w1(head) : 0) + 16, H = Math.ceil(cells.length / cols) * lh + hh + 12;
  const f = (11.5 * fk).toFixed(2);
  return { W, H, svg: (bx, by, key, inter) => {
    let b = `<g ${inter ? `data-fitbox="${key}" style="cursor:move"` : ''}><rect x="${bx}" y="${by}" width="${W.toFixed(1)}" height="${H.toFixed(1)}" rx="4" fill="var(--sheet)" stroke="var(--line)">${inter ? '<title>ドラッグで動かせます</title>' : ''}</rect>`;
    if (head) b += `<text x="${bx + 8}" y="${(by + 6 + lh * .72).toFixed(1)}" style="fill:var(--fg);font-weight:600;font-size:${f}px;pointer-events:none">${esc(head)}</text>`;
    cells.forEach(([k, v, col], i) => { const c = i % cols, x = bx + 8 + W0.slice(0, c).reduce((a, q) => a + q + gap, 0), wc = cols === 1 ? W - 16 : W0[c], y = (by + 6 + hh + lh * (Math.floor(i / cols) + .72)).toFixed(1);
      b += `<text x="${x.toFixed(1)}" y="${y}" style="font-size:${f}px;pointer-events:none">${esc(k)}</text><text x="${(x + wc).toFixed(1)}" y="${y}" text-anchor="end" style="fill:${col};font-size:${f}px;font-family:var(--f-num);pointer-events:none">${esc(String(v))}</text>`; });
    return semFam(b + '</g>', look.fam, look.bold); } };
}
const semBoxFk = m => Math.max(.9, +m.fontK || 1) * (+m.fitK || 1), semBoxLook = m => ({ fam: SEM_FONTS[m.fitFam || m.fontFam], bold: m.fitBold });
function semFitBoxOf(m, F, show) {
  const v = semFitVerdict(F), cells = semFitLines(F).filter(([k]) => (show || []).includes(k)).map(([k, x]) => [k, x, v[k] === 'good' ? 'var(--accent)' : v[k] === 'poor' ? 'var(--sig)' : 'var(--fg)']);
  return cells.length ? semBox(cells, m.fitCols, semBoxFk(m), '', semBoxLook(m)) : null;
}
const semEx0 = c => c[0] > 0 || c[1] < 0;
function semIndItems(m, F, BT, std) { // 間接効果の行：組み合わせごとの合計と、経由する変数ごとの内訳
  const id = nm => (m.nodes.find(n => n.name === nm) || {}).id, out = [];
  F.indirect.forEach((e, k) => {
    const b = BT && BT.ind[k], mk = (x, bx, names, o) => { const ci = bx ? (std ? bx.std.bc : bx.raw.bc) : null, sig = bx ? semEx0(bx.raw.bc) : x.p < .05;
      out.push({ key: names.map(id).join('>') + (o.total ? '>計' : ''), from: e.from, to: e.to, label: o.total ? `${e.from} → ${e.to}（間接効果の合計）` : names.join(' → '), v: std ? x.std : x.est, p: x.p, ci, sig, stars: sig ? (bx ? '*' : star(x.p)) : '', ...o }); };
    if (e.routes.length !== 1) mk(e, b, [e.from, e.to], { total: true });
    e.routes.forEach((r, q) => mk(r, b && b.routes[q].raw ? b.routes[q] : null, r.names, { sub: e.routes.length > 1 }));
  });
  return out;
}
function semIndBoxOf(m, F, BT, std, show) {
  if (!F.indirect || !(show || []).length) return null; const it = semIndItems(m, F, BT, std).filter(x => show.includes(x.key));
  return it.length ? semBox(it.map(x => [x.label, c2(x.v) + x.stars + (x.ci ? ` [${c2(x.ci[0])}, ${c2(x.ci[1])}]` : ''), x.sig ? 'var(--fg)' : 'var(--muted)']), 1, semBoxFk(m), `間接効果（${std ? '標準化' : '非標準化'}${BT ? '、[ ] は 95%CI' : ''}）`, semBoxLook(m)) : null;
}
function semFreeSpotFor(m, W, H, avoid = []) { // 図の空いたところをさがす（変数・矢印・数字・もう一方の表をよける）
  semSetK(m); const nodes = [...m.nodes, ...semErrNodes(m)], cent = semCent(m), R = []; // [x0, y0, x1, y1]
  nodes.forEach(n => { if (n.kind === 'err') { const r = 13 * Math.max(1, semK.font); R.push([n.x - r, n.y - r, n.x + r, n.y + r]); } else { const [a, b] = semHalf(n), t = 16 * semK.font; R.push([n.x - a, n.y - b - t, n.x + a, n.y + b + t]); } }); // R² の分だけ上下に余白
  [...semAutoCov(m), ...m.edges].forEach(e => {
    const g = semEdgeGeom(m, e, nodes, cent), ck = semK.font * semK.coef, v = g.d.match(/-?\d+(\.\d+)?/g).map(Number), q = v.length === 6 ? t => [0, 1].map(i => (1 - t) ** 2 * v[i] + 2 * t * (1 - t) * v[2 + i] + t * t * v[4 + i]) : t => [0, 1].map(i => v[i] + (v[2 + i] - v[i]) * t);
    for (let i = 0; i <= 40; i++) { const p = q(i / 40); R.push([p[0], p[1], p[0], p[1]]); }
    R.push([g.lx - 24 * ck, g.ly - 9 * ck, g.lx + 24 * ck, g.ly + 8 * ck]);
  });
  avoid.filter(Boolean).forEach(a => R.push(a));
  const X0 = Math.min(...R.map(r => r[0])), X1 = Math.max(...R.map(r => r[2])), Y0 = Math.min(...R.map(r => r[1])), Y1 = Math.max(...R.map(r => r[3]));
  let best = null, bs = 11;
  for (let y = Math.ceil(Y0 / 10) * 10; y + H <= Y1; y += 10) for (let x = Math.floor((X1 - W) / 10) * 10; x >= X0; x -= 10) {
    let d = 40; for (const r of R) { const gx = Math.max(r[0] - x - W, x - r[2], 0), gy = Math.max(r[1] - y - H, y - r[3], 0), g = Math.hypot(gx, gy); if (g < d) { d = g; if (d <= bs) break; } }
    if (d > bs) { bs = d; best = [x, y]; }
  }
  if (best) return best; // 中に入らないときは、横長なら下、縦長なら右の外側
  return W > H * 1.6 ? [Math.round(Math.max(X0, (X0 + X1 - W) / 2) / 5) * 5, Math.round((Y1 + 24) / 5) * 5] : [Math.round((X1 + 24) / 5) * 5, Math.round(Y0 / 5) * 5];
}
const semCurFit = () => SE.fit && SE.fit.mg ? semView(SE.fit, SE.g || 0) : SE.fit;
function semPlaceBox(which) { // 'fitPos' / 'indPos'：空いたところに置き直す
  const m = state.db.semModel, F = semCurFit(); if (!F) return; const std = state.opt.semStd, fb = semFitBoxOf(m, F, m.fitShow), ib = semIndBoxOf(m, F, SE.boot, std, m.indShow), me = which === 'fitPos' ? fb : ib, ot = which === 'fitPos' ? ib : fb, op = which === 'fitPos' ? m.indPos : m.fitPos;
  if (me) m[which] = semFreeSpotFor(m, me.W, me.H, [ot && op && [op[0], op[1], op[0] + ot.W, op[1] + ot.H]]);
}
function semReplaceBoxes() { const m = state.db.semModel; delete m.fitPos; delete m.indPos; delete m.boxFixed; semPlaceBox('fitPos'); semPlaceBox('indPos'); }
function semRefitBoxes() { // 文字の大きさが変わったら、手で動かしていない表だけ置き直す
  const m = state.db.semModel, fx = m.boxFixed || {}, ks = ['fitPos', 'indPos'].filter(k => m[k] && !fx[k]); ks.forEach(k => delete m[k]); ks.forEach(semPlaceBox);
}
function semToggleBox(which) { // 左の「図に入れる」：押すたびに出す・消す
  const m = state.db.semModel, key = which === 'fitPos' ? 'fitShow' : 'indShow';
  if (!SE.fit) { $('#semEd [data-se="run"]').click(); if (!SE.fit) return; }
  const F = semCurFit(), on = which === 'fitPos' ? !!semFitBoxOf(m, F, m.fitShow) : !!semIndBoxOf(m, F, SE.boot, state.opt.semStd, m.indShow);
  if (on) { semPush(); m[key] = []; delete m[which]; if (m.boxFixed) delete m.boxFixed[which]; semChanged(false); return; }
  if (which === 'indPos' && !(F.indirect || []).length) { alert('このモデルには間接効果がありません。「X → M → Y」のように、ある変数を経由して別の変数に届く矢印があると計算できます。'); return; }
  semPush(); m[key] = which === 'fitPos' ? [...SEM_FIT_DEFAULT] : semIndItems(m, F, SE.boot, state.opt.semStd).map(x => x.key);
  semPlaceBox(which); SE.say = '図の空いたところに入れました。ドラッグで動かせます。'; semChanged(false);
}
function semIndPanel(F0) { // エディタ右側：間接効果
  const m = state.db.semModel, F = semCurFit() || F0, std = state.opt.semStd, it = semIndItems(m, F, SE.boot, std), show = m.indShow || [], opts = m.nodes.filter(n => !n.ph).map(n => `<option value="${n.id}">${esc(n.name)}</option>`).join('');
  return `<h5>間接効果（${std ? '標準化' : '非標準化'}・${SE.boot ? `ブートストラップ ${SE.boot.B} 回` : 'デルタ法'}）</h5>${it.length ? `<p class="hint" style="margin:0 0 2px">チェックした間接効果をパス図の中に表示します。</p><table class="out semfit semind">${it.map(x => `<tr><td${x.sub ? ' style="padding-left:16px"' : ''}><label><input type="checkbox" data-indshow="${x.key}" ${show.includes(x.key) ? 'checked' : ''}> ${esc(x.label)}</label></td><td>${c2(x.v)}${x.stars}<br><small>${x.ci ? `[${c2(x.ci[0])}, ${c2(x.ci[1])}]` : 'p ' + (x.p < .001 ? '&lt; .001' : '= ' + fp(x.p))}</small></td></tr>`).join('')}</table>${SE.boot ? '<p class="hint">[ ] はバイアス修正法の 95%信頼区間。0 を含まなければ有意（*）です。</p>' : ''}` : '<p class="hint">このモデルには、ほかの変数を経由する影響（X → M → Y）がありません。</p>'}
    <details class="semindadd" ${SE.indOpen ? 'open' : ''}><summary>ほかの組み合わせを計算する</summary><label>起点 <select id="seIndA">${opts}</select></label><label>終点 <select id="seIndB">${opts}</select></label><button class="btn" data-se="indadd">計算に加える</button><p class="hint">潜在変数の間の間接効果は自動で計算しています。観測変数を終点にするときなどに使ってください。</p>${(m.indAdd || []).map((p, i) => { const nm = id => (m.nodes.find(n => n.id === id) || {}).name; return nm(p.from) && nm(p.to) ? `<div>${esc(nm(p.from))} → ${esc(nm(p.to))} <button class="btn" data-inddel="${i}" title="計算から外す">×</button></div>` : ''; }).join('')}</details>`;
}
function semHasRoute(m, a, b) { // a から b へ、2 本以上の矢印でたどれるか
  const out = id => m.edges.filter(e => e.type === 'path' && e.from === id && e.fix !== 0).map(e => e.to), walk = (v, seen, d) => out(v).some(w => w === b ? d > 0 : !seen.has(w) && walk(w, new Set([...seen, w]), d + 1)); return walk(a, new Set([a]), 0);
}
function semIndRerun() { SE.fit = SE.boot = null; save(); $('#semEd [data-se="run"]').click(); }
function semIndAdd() {
  const m = state.db.semModel, a = $('#seIndA').value, b = $('#seIndB').value, nm = id => m.nodes.find(n => n.id === id).name;
  if (a === b) { alert('起点と終点に、別の変数を選んでください。'); return; }
  if (!semHasRoute(m, a, b)) { alert(`「${nm(a)}」から、ほかの変数を経由して「${nm(b)}」に届く矢印がありません。`); return; }
  if (SE.fit && SE.fit.indirect.some(e => e.from === nm(a) && e.to === nm(b))) { alert('その組み合わせは、すでに計算されています。'); return; }
  semPush(); m.indAdd = [...(m.indAdd || []), { from: a, to: b }]; SE.indOpen = true; semIndRerun();
}
function semFigToResult() { // いまエディタに見えている図を、そのまま結果に出す
  const m = JSON.parse(JSON.stringify(state.db.semModel)), F = semCurFit(), std = state.opt.semStd;
  if (!m.nodes.length) return;
  addResult({ title: semTitle(m) + '・パス図', html: `<h4>パス図</h4><div class="semfig">${semSvg(m, { fit: F, std, fitShow: m.fitShow, indShow: m.indShow, boot: SE.boot })}</div>${F ? `<p class="note">${semFigNote(F, std)}</p>` : ''}` }, true);
  semSay('いまの図を結果に出しました。エディタを閉じると、結果の「図をコピー」から Word などに貼れます。');
}
const semFigNote = (F, std) => `${F.mgGroup ? `グループ：${esc(F.mgGroup)}。` : ''}係数は${std ? '標準化' : '非標準化'}推定値。点線＝有意でない。* p &lt; .05, ** p &lt; .01, *** p &lt; .001`;

// ----- 結果の表：間接効果の内訳 -----
function semRouteTable(F, BT) {
  const rows = []; F.indirect.forEach((e, k) => { if (e.routes.length < 2) return;
    const g = e.group != null ? [esc(e.group)] : [], b = BT && BT.ind[k], sum = e.routes.reduce((s, r) => s + r.est, 0);
    e.routes.forEach((r, q) => { const x = b && b.routes[q]; rows.push([...g, r.names.map(esc).join(' → '), fmt(r.est, 3), fmt(x ? x.raw.se : r.se, 3), x ? `[${fmt(x.raw.bc[0], 3)}, ${fmt(x.raw.bc[1], 3)}]` : `[${fmt(r.L, 3)}, ${fmt(r.U, 3)}]`, x ? (semEx0(x.raw.bc) ? '<b>有意</b>' : '有意でない') : fp(r.p) + star(r.p), c2(r.std)]); });
    rows.push([...g, `<b>${esc(e.from)} → ${esc(e.to)} の合計</b>`, fmt(e.est, 3), fmt(b ? b.raw.se : e.se, 3), b ? `[${fmt(b.raw.bc[0], 3)}, ${fmt(b.raw.bc[1], 3)}]` : `[${fmt(e.L, 3)}, ${fmt(e.U, 3)}]`, b ? (semEx0(b.raw.bc) ? '<b>有意</b>' : '有意でない') : fp(e.p) + star(e.p), c2(e.std)]);
    if (Math.abs(sum - e.est) > 1e-6 * Math.max(1, Math.abs(e.est))) rows.push([...g, '<small>（循環する矢印などがあり、内訳の和は合計と一致しません）</small>', '', '', '', '', '']); });
  if (!rows.length) return '';
  return `<h4>間接効果の内訳（経由する変数ごと、${BT ? 'ブートストラップ法' : 'デルタ法'}）</h4>` + table([...(F.mg ? ['グループ'] : []), '経路', '間接効果', BT ? 'ブートストラップ SE' : '標準誤差', BT ? '95%CI バイアス修正' : '95%信頼区間', BT ? '判定' : 'p', '標準化'], rows) + '<p class="note">それぞれの間接効果は、途中の係数を掛け合わせた値です。すべて足すと、間接効果の合計になります。</p>';
}

// ----- R スクリプト：lavaan の := で間接効果 -----
function semEffectR(m) { // 矢印につけるラベルと、:= の行
  const nm = id => m.nodes.find(n => n.id === id).name, isInd = n => n.kind === 'obs' && m.edges.some(e => e.type === 'path' && e.to === n.id && m.nodes.find(x => x.id === e.from).kind === 'lat');
  const st = m.nodes.filter(n => !isInd(n)), pairs = [], add = (a, b) => { if (a !== b && m.nodes.some(n => n.id === a) && m.nodes.some(n => n.id === b) && !pairs.some(p => p[0] === a && p[1] === b)) pairs.push([a, b]); };
  st.forEach(b => st.forEach(a => add(a.id, b.id))); (m.indAdd || []).forEach(p => add(p.from, p.to));
  const lab = {}, defs = []; let nb = 0, ni = 0, nt = 0; const term = e => e.fix != null ? String(e.fix) : (lab[e.id] = lab[e.id] || 'b' + ++nb);
  pairs.forEach(([a, b]) => {
    const rs = [], walk = (v, seen, es) => m.edges.filter(e => e.type === 'path' && e.from === v && e.fix !== 0).forEach(e => { if (seen.has(e.to) || rs.length >= 200) return; if (e.to === b) { if (es.length) rs.push([...es, e]); return; } walk(e.to, new Set([...seen, e.to]), [...es, e]); });
    walk(a, new Set([a]), []);
    const names = rs.map(r => { const free = r.some(e => e.fix == null), k = `ind${++ni}`; defs.push(free ? `${k} := ${r.map(term).join('*')}   # ${[nm(a), ...r.map(e => nm(e.to))].join(' → ')}` : `# ${k} は固定した係数だけなので定義しません`); return free ? k : null; }).filter(Boolean);
    if (names.length > 1) defs.push(`total_ind${++nt} := ${names.join(' + ')}   # ${nm(a)} → ${nm(b)} の間接効果の合計`);
  });
  return { lab, defs };
}
