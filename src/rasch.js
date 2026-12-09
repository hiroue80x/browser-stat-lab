// ===== ラッシュ分析（Winsteps と同じ同時最尤推定 JMLE：2 値・評定尺度モデル・部分得点モデル） =====
// 数値は R の TAM::tam.jml（bias = FALSE、constraint = "items"、adj = 0.3）と照合。Winsteps の既定（STBIAS=NO・EXTRSC=0.3・UMEAN=0）に合わせている
function makeRaschSample() { // 例として入っている架空データ（学習意欲尺度 10 項目・4 件法、n = 300）
  const R = rng(4242), nrm = () => { const u = R() || 1e-9, v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const items = ['新しいことを学ぶのは楽しい', '授業の内容をもっと知りたい', '難しい問題にも挑戦したい', '授業の前に予習をする', '分からないことは自分で調べる',
    'テスト前でなくても勉強する', '勉強は将来の役に立つ', '友だちと勉強の話をする', '休日にも勉強の計画を立てる', '成績が良いと先生にほめられる'];
  const d = [-1.3, -.9, -.2, .7, .1, .9, -1.1, .3, 1.4, .1], tau = [-1.6, .1, 1.5], rows = [];
  for (let n = 0; n < 300; n++) {
    const sex = R() < .5 ? '1' : '2', th = .3 + 1.25 * nrm(), row = [String(n + 1), sex];
    d.forEach((di, i) => {
      let a = 1, dd = di; if (i === 7) dd += sex === '2' ? -.45 : .45;  // 項目 8：性別で難しさが違う（DIF）
      if (i === 9) a = .35;  // 項目 10：意欲以外の理由（先生の評価）で答えが決まる → 当てはまりが悪い
      if (i === 6) a = 1.9;  // 項目 7：ほかの項目と重なりすぎ → 当てはまりすぎ
      const ex = [0]; for (let k = 0; k < 3; k++) ex.push(ex[k] + a * (th - dd - tau[k]));
      const mx = Math.max(...ex), pr = ex.map(v => Math.exp(v - mx)), s = pr.reduce((x, y) => x + y, 0); let u = R() * s, k = 0; while (k < 3 && (u -= pr[k]) > 0) k++;
      row.push(String(k + 1));
    });
    rows.push(row);
  }
  return { cols: [{ name: 'ID', on: true, measure: 'nominal' }, { name: '性別', on: true, measure: 'nominal', values: [['1', '男性'], ['2', '女性']] },
    ...items.map((t, i) => ({ name: `意欲${i + 1}`, on: true, label: t + '（1 = まったくあてはまらない 〜 4 = とてもあてはまる）' }))],
    rows, roles: { y: -1, a: 1, b: -1, x: [], rep: [], fa: items.map((_, i) => i + 2), mv: [] } };
}

// ---- 推定の本体 ----
// X: [人][項目]（数値または NaN）、model: 'rsm' | 'pcm'
function raschCalc(X, model, opt = {}) {
  const N = X.length, L = X[0].length, EXT = opt.extrsc == null ? .3 : opt.extrsc;
  // カテゴリの付け直し（0 から）
  const obsVals = Array.from({ length: L }, (_, i) => [...new Set(X.map(r => r[i]).filter(isFinite))].sort((a, b) => a - b));
  obsVals.forEach((v, i) => need(v.length >= 2, `項目 ${i + 1} は、全員が同じ値に答えているため分析できません。`));
  let cat, labels, m;
  if (model === 'rsm') {
    const all = [...new Set(obsVals.flat())].sort((a, b) => a - b), lo = all[0], hi = all[all.length - 1];
    need(all.every(v => v === Math.round(v)), '回答は整数（1, 2, 3 … や 0, 1）で入れてください。');
    const miss = []; for (let v = lo; v <= hi; v++) if (!all.includes(v)) miss.push(v);
    need(!miss.length, `どの項目でも選ばれていない段階があります（${miss.join('・')}）。評定尺度モデルでは、すべての段階が少なくとも 1 回は選ばれている必要があります。段階をまとめるか、部分得点モデルを選んでください。`);
    m = new Array(L).fill(hi - lo); labels = Array.from({ length: L }, () => Array.from({ length: hi - lo + 1 }, (_, k) => lo + k)); cat = X.map(r => r.map(v => isFinite(v) ? v - lo : NaN));
  } else {
    need(obsVals.flat().every(v => v === Math.round(v)), '回答は整数で入れてください。');
    labels = obsVals; m = obsVals.map(v => v.length - 1); cat = X.map(r => r.map((v, i) => isFinite(v) ? obsVals[i].indexOf(v) : NaN));
  }
  const M = Math.max(...m);
  // 極端な得点（満点・0 点）の人と項目を除く（くり返す）
  let pAct = X.map(() => true), iAct = new Array(L).fill(true);
  for (let rep = 0; rep < 50; rep++) {
    let ch = false;
    for (let n = 0; n < N; n++) if (pAct[n]) { let r = 0, mx = 0, c = 0; for (let i = 0; i < L; i++) if (iAct[i] && isFinite(cat[n][i])) { r += cat[n][i]; mx += m[i]; c++; } if (c === 0 || r === 0 || r === mx) { pAct[n] = false; ch = true; } }
    for (let i = 0; i < L; i++) if (iAct[i]) { let r = 0, mx = 0, c = 0; for (let n = 0; n < N; n++) if (pAct[n] && isFinite(cat[n][i])) { r += cat[n][i]; mx += m[i]; c++; } if (c === 0 || r === 0 || r === mx) { iAct[i] = false; ch = true; } }
    if (!ch) break;
  }
  const P = [...Array(N).keys()].filter(n => pAct[n]), I = [...Array(L).keys()].filter(i => iAct[i]);
  need(I.length >= 2 && P.length >= 2, '満点や 0 点でない人・項目が少なすぎて、推定できません。');
  if (model === 'rsm') { const cnt = new Array(M + 1).fill(0); P.forEach(n => I.forEach(i => { if (isFinite(cat[n][i])) cnt[cat[n][i]]++; })); need(cnt.every(c => c > 0), '満点・0 点の人を除くと、選ばれていない段階が残ります。段階をまとめてください。'); }
  // パラメータ：th（人）、d（項目）、F（閾値：RSM は共通 F[k]、PCM は F[i][k]。k = 1..m、合計 0）
  const th = new Array(N).fill(0), d = new Array(L).fill(0), F = model === 'rsm' ? [0, ...new Array(M).fill(0)] : m.map(mi => [0, ...new Array(mi).fill(0)]);
  const Fi = i => model === 'rsm' ? F : F[i];
  const probs = (t, i) => { const f = Fi(i), mi = m[i], ex = [0]; for (let k = 1; k <= mi; k++) ex.push(ex[k - 1] + t - d[i] - f[k]); const mx = Math.max(...ex), e = ex.map(v => Math.exp(v - mx)), s = e.reduce((a, b) => a + b, 0); return e.map(v => v / s); };
  const mom = p => { let E = 0, E2 = 0, E4 = 0; p.forEach((q, k) => E += k * q); p.forEach((q, k) => { const y = k - E; E2 += y * y * q; E4 += y ** 4 * q; }); return { E, W: E2, C: E4 }; };
  // 初期値（素点の対数オッズ）
  P.forEach(n => { let r = 0, mx = 0; I.forEach(i => { if (isFinite(cat[n][i])) { r += cat[n][i]; mx += m[i]; } }); th[n] = Math.log((r + .5) / (mx - r + .5)); });
  I.forEach(i => { let r = 0, mx = 0; P.forEach(n => { if (isFinite(cat[n][i])) { r += cat[n][i]; mx += m[i]; } }); d[i] = -Math.log((r + .5) / (mx - r + .5)); });
  { const c = I.reduce((s, i) => s + d[i], 0) / I.length; I.forEach(i => d[i] -= c); }
  const cl = v => Math.max(-1, Math.min(1, v));
  let it = 0, conv = false, maxd = 0;
  for (; it < 3000; it++) {
    maxd = 0;
    // 人
    P.forEach(n => { let r = 0, E = 0, W = 0; I.forEach(i => { const x = cat[n][i]; if (!isFinite(x)) return; const q = mom(probs(th[n], i)); r += x; E += q.E; W += q.W; }); const s = cl((r - E) / W); th[n] += s; maxd = Math.max(maxd, Math.abs(s)); });
    // 項目
    I.forEach(i => { let r = 0, E = 0, W = 0; P.forEach(n => { const x = cat[n][i]; if (!isFinite(x)) return; const q = mom(probs(th[n], i)); r += x; E += q.E; W += q.W; }); const s = cl((E - r) / W); d[i] += s; maxd = Math.max(maxd, Math.abs(s)); });
    // 閾値
    const thrUpd = (items, f) => { const mi = m[items[0]]; for (let k = 1; k <= mi; k++) { let o = 0, e = 0, v = 0; items.forEach(i => P.forEach(n => { const x = cat[n][i]; if (!isFinite(x)) return; const p = probs(th[n], i); let g = 0; for (let j = k; j <= mi; j++) g += p[j]; o += x >= k; e += g; v += g * (1 - g); })); const s = cl((e - o) / v); f[k] += s; maxd = Math.max(maxd, Math.abs(s)); } };
    if (model === 'rsm') { thrUpd(I, F); const c = F.slice(1).reduce((a, b) => a + b, 0) / M; for (let k = 1; k <= M; k++) F[k] -= c; I.forEach(i => d[i] += c); }
    else I.forEach(i => { if (m[i] < 2) return; thrUpd([i], F[i]); const c = F[i].slice(1).reduce((a, b) => a + b, 0) / m[i]; for (let k = 1; k <= m[i]; k++) F[i][k] -= c; d[i] += c; });
    { const c = I.reduce((s, i) => s + d[i], 0) / I.length; I.forEach(i => d[i] -= c); P.forEach(n => th[n] -= c); }
    if (maxd < 1e-7) { conv = true; break; }
  }
  // 極端な人・項目の測度（得点を 0.3 だけ内側にずらして推定）
  const solveTh = (n, target, items) => { let t = th[n] || 0; for (let k = 0; k < 200; k++) { let E = 0, W = 0; items.forEach(i => { if (!isFinite(cat[n][i])) return; const q = mom(probs(t, i)); E += q.E; W += q.W; }); const s = cl((target - E) / W); t += s; if (Math.abs(s) < 1e-9) break; } return t; };
  const exP = [...Array(N).keys()].filter(n => !pAct[n]), exI = [...Array(L).keys()].filter(i => !iAct[i]);
  // 極端な項目：活動中の人をもとに難しさを推定（PCM の閾値は 0 のまま）
  exI.forEach(i => { let r = 0, mx = 0; P.forEach(n => { if (isFinite(cat[n][i])) { r += cat[n][i]; mx += m[i]; } }); const target = r === 0 ? EXT : r === mx ? mx - EXT : r;
    let dd = 0; for (let k = 0; k < 200; k++) { d[i] = dd; let E = 0, W = 0; P.forEach(n => { if (!isFinite(cat[n][i])) return; const q = mom(probs(th[n], i)); E += q.E; W += q.W; }); const s = cl((E - target) / W); dd += s; if (Math.abs(s) < 1e-9) break; } d[i] = dd; });
  exP.forEach(n => { const items = [...Array(L).keys()].filter(i => isFinite(cat[n][i])); if (!items.length) { th[n] = NaN; return; } let r = 0, mx = 0; items.forEach(i => { r += cat[n][i]; mx += m[i]; }); const target = r === 0 ? EXT : r === mx ? mx - EXT : r; th[n] = solveTh(n, target, items); });
  // 当てはまりの統計
  const zstd = (ms, q) => q > 0 ? (Math.cbrt(ms) - 1) * (3 / q) + q / 3 : 0;
  const cell = (n, i) => { const x = cat[n][i]; if (!isFinite(x) || !isFinite(th[n])) return null; const p = probs(th[n], i), q = mom(p); return { x, p, E: q.E, W: q.W, C: q.C, y: x - q.E, z: (x - q.E) / Math.sqrt(q.W) }; };
  const stats = (cells, nParam) => { // cells: その人（項目）の観測
    const c = cells.filter(Boolean), n = c.length; if (!n) return null;
    const r = S.sum(c.map(v => v.x)), E = S.sum(c.map(v => v.E)), W = S.sum(c.map(v => v.W));
    const out = S.sum(c.map(v => v.z * v.z)) / n, inf = S.sum(c.map(v => v.y * v.y)) / W;
    const qo = Math.sqrt(Math.max(0, S.sum(c.map(v => v.C / (v.W * v.W))) / (n * n) - 1 / n)), qi = Math.sqrt(Math.max(0, S.sum(c.map(v => v.C - v.W * v.W))) / (W * W));
    let obsM = 0, expM = 0; c.forEach(v => { const mo = v.p.indexOf(Math.max(...v.p)); obsM += v.x === mo; expM += Math.max(...v.p); });
    return { n, r, E, W, se: 1 / Math.sqrt(W), outfit: out, infit: inf, outZ: zstd(out, qo), inZ: zstd(inf, qi), obsM: obsM / n * 100, expM: expM / n * 100 };
  };
  const pStat = [...Array(N).keys()].map(n => { const s = stats(I.map(i => cell(n, i))); return s && { ...s, th: th[n], extreme: !pAct[n] }; });
  const iStat = [...Array(L).keys()].map(i => { const s = stats(P.map(n => cell(n, i))); return s && { ...s, d: d[i], extreme: !iAct[i] }; });
  // 極端な人・項目の SE（Winsteps 同様、ずらした得点での情報量から）
  exP.forEach(n => { if (!isFinite(th[n])) return; let W = 0, r = 0; L && [...Array(L).keys()].forEach(i => { if (!isFinite(cat[n][i])) return; W += mom(probs(th[n], i)).W; r += cat[n][i]; }); pStat[n] = { n: [...Array(L).keys()].filter(i => isFinite(cat[n][i])).length, r, th: th[n], se: 1 / Math.sqrt(W), extreme: true }; });
  exI.forEach(i => { let W = 0, r = 0, c = 0; P.forEach(n => { if (!isFinite(cat[n][i])) return; W += mom(probs(th[n], i)).W; r += cat[n][i]; c++; }); iStat[i] = { n: c, r, d: d[i], se: 1 / Math.sqrt(W), extreme: true }; });
  // 点測度相関（PTMEASURE：項目の回答と人の測度の相関、極端な人も含む）
  [...Array(L).keys()].forEach(i => { const ps = [...Array(N).keys()].filter(n => isFinite(cat[n][i]) && isFinite(th[n])); if (ps.length > 2 && iStat[i]) iStat[i].ptm = S.pearson(ps.map(n => cat[n][i]), ps.map(n => th[n])).r; });
  // 閾値の標準誤差（RSM：共通、PCM：項目ごと）
  const thrSE = (items) => { const mi = m[items[0]], se = [NaN]; for (let k = 1; k <= mi; k++) { let v = 0; items.forEach(i => P.forEach(n => { if (!isFinite(cat[n][i])) return; const p = probs(th[n], i); let g = 0; for (let j = k; j <= mi; j++) g += p[j]; v += g * (1 - g); })); se.push(1 / Math.sqrt(v)); } return se; };
  const Fse = model === 'rsm' ? thrSE(I) : m.map((mi, i) => iAct[i] && mi >= 2 ? thrSE([i]) : null);
  return { model, N, L, m, M, cat, labels, th, d, F, Fse, P, I, pAct, iAct, pStat, iStat, probs, mom, cell, it, conv, ext: EXT };
}

// ---- まとめの統計（Winsteps の表 3.1） ----
function raschSummary(st, key) { // st: 統計の配列（極端なものを除く）
  const v = st.filter(s => s && !s.extreme), meas = v.map(s => s[key]), n = v.length, m = S.mean(meas), psd = Math.sqrt(S.mean(meas.map(x => (x - m) ** 2)));
  const mse = S.mean(v.map(s => s.se * s.se)), rmseM = Math.sqrt(mse), rmseR = Math.sqrt(S.mean(v.map(s => s.se * s.se * Math.max(1, s.infit))));
  const sep = r => { const tv = Math.max(0, psd * psd - r * r), t = Math.sqrt(tv); return { rmse: r, tsd: t, sep: t / r, rel: psd > 0 ? tv / (psd * psd) : 0 }; };
  const ms = k => ({ m: S.mean(v.map(s => s[k])), sd: Math.sqrt(S.mean(v.map(s => (s[k] - S.mean(v.map(t => t[k]))) ** 2))) });
  return { n, nx: st.filter(s => s && s.extreme).length, mean: Math.abs(m) < 1e-9 ? 0 : m, psd, model: sep(rmseM), real: sep(rmseR), score: ms('r'), count: ms('n'), se: ms('se'), infit: ms('infit'), outfit: ms('outfit'), inZ: ms('inZ'), outZ: ms('outZ') };
}

// ---- 残差の主成分分析（Winsteps の表 23） ----
function raschPCA(R) {
  const I = R.I, P = R.P, Lk = I.length;
  const Z = P.map(n => I.map(i => { const c = R.cell(n, i); return c ? c.z : NaN; }));
  let SSx = 0, SSe = 0, SSr = 0, cnt = 0, gm = 0; P.forEach(n => I.forEach(i => { const c = R.cell(n, i); if (c) { gm += c.x; cnt++; } })); gm /= cnt;
  P.forEach(n => I.forEach(i => { const c = R.cell(n, i); if (!c) return; SSx += (c.x - gm) ** 2; SSe += (c.E - gm) ** 2; SSr += (c.x - c.E) ** 2; }));
  const Rm = I.map((_, a) => I.map((_, b) => { if (a === b) return 1; const pr = Z.filter(r => isFinite(r[a]) && isFinite(r[b])); return pr.length > 2 ? S.pearson(pr.map(r => r[a]), pr.map(r => r[b])).r : 0; }));
  const E = S.eigSym(Rm), ev = E.values, load = E.vectors.slice(0, 3).map((v, k) => v.map(x => x * Math.sqrt(Math.max(0, ev[k]))));
  if (S.sum(load[0]) < 0) load[0] = load[0].map(x => -x);
  // 各成分で「説明できた分散」を固有値の単位に直す（Winsteps と同じ考え方：未説明の分散 ＝ 項目数）
  const explEig = Lk * SSe / SSr;
  const pairs = []; for (let a = 0; a < Lk; a++) for (let b = a + 1; b < Lk; b++) pairs.push({ a: I[a], b: I[b], r: Rm[a][b] });
  pairs.sort((u, v) => v.r - u.r);
  return { ev, load, Rm, SSx, SSe, SSr, explEig, pairs };
}

// ---- 部分集合の項目で人の測度を推定（項目の値は固定） ----
function raschSubTheta(R, items) {
  return R.P.map(n => { const its = items.filter(i => isFinite(R.cat[n][i])); if (!its.length) return null; let r = 0, mx = 0; its.forEach(i => { r += R.cat[n][i]; mx += R.m[i]; });
    const target = r === 0 ? R.ext : r === mx ? mx - R.ext : r; let t = R.th[n]; for (let k = 0; k < 200; k++) { let E = 0, W = 0; its.forEach(i => { const q = R.mom(R.probs(t, i)); E += q.E; W += q.W; }); const s = Math.max(-1, Math.min(1, (target - E) / W)); t += s; if (Math.abs(s) < 1e-9) break; }
    let W = 0; its.forEach(i => W += R.mom(R.probs(t, i)).W); return { t, se: 1 / Math.sqrt(W) }; });
}

// ---- DIF（人の測度と閾値を固定し、群ごとに項目の難しさを推定。Winsteps の表 30） ----
function raschDIF(R, grp, levels) {
  const out = [];
  R.I.forEach(i => {
    const est = levels.map(g => { const ps = R.P.filter(n => grp[n] === g && isFinite(R.cat[n][i])); if (ps.length < 2) return null;
      let r = 0, mx = 0; ps.forEach(n => { r += R.cat[n][i]; mx += R.m[i]; }); const target = r === 0 ? R.ext : r === mx ? mx - R.ext : r;
      const d0 = R.d[i]; let dd = d0;
      for (let k = 0; k < 200; k++) { R.d[i] = dd; let E = 0, W = 0; ps.forEach(n => { const q = R.mom(R.probs(R.th[n], i)); E += q.E; W += q.W; }); const s = Math.max(-1, Math.min(1, (E - target) / W)); dd += s; if (Math.abs(s) < 1e-9) break; }
      R.d[i] = dd; let W = 0; ps.forEach(n => W += R.mom(R.probs(R.th[n], i)).W); R.d[i] = d0; return { d: dd, se: 1 / Math.sqrt(W), n: ps.length }; });
    for (let a = 0; a < levels.length; a++) for (let b = a + 1; b < levels.length; b++) { const A = est[a], B = est[b]; if (!A || !B) continue;
      const c = A.d - B.d, se = Math.sqrt(A.se ** 2 + B.se ** 2), t = c / se, df = (A.se ** 2 + B.se ** 2) ** 2 / (A.se ** 4 / (A.n - 1) + B.se ** 4 / (B.n - 1));
      out.push({ i, a, b, A, B, c, se, t, df, p: S.pt2(Math.abs(t), df) }); }
  });
  return out;
}

// ---- 素点と測度の対応表（Winsteps の表 20：全項目に答えた場合） ----
function raschScoreTable(R) {
  const I = R.I, mx = S.sum(I.map(i => R.m[i])), rows = [];
  for (let r = 0; r <= mx; r++) { const target = r === 0 ? R.ext : r === mx ? mx - R.ext : r; let t = 0;
    for (let k = 0; k < 300; k++) { let E = 0, W = 0; I.forEach(i => { const q = R.mom(R.probs(t, i)); E += q.E; W += q.W; }); const s = Math.max(-1, Math.min(1, (target - E) / W)); t += s; if (Math.abs(s) < 1e-10) break; }
    let W = 0; I.forEach(i => W += R.mom(R.probs(t, i)).W); rows.push({ r, t, se: 1 / Math.sqrt(W), extreme: r === 0 || r === mx }); }
  return rows;
}

// ===== 画面（結果の表と図） =====
const RA_MODEL = { dich: '2 値モデル（Rasch モデル）', rsm: '評定尺度モデル（Andrich、全項目で閾値が共通）', pcm: '部分得点モデル（Masters、項目ごとに閾値）' };
function raFitCls(ms, z) { return (ms > 1.5 || ms < .5) ? 'sig' : (Math.abs(z) > 2 ? '' : ''); }
function raFitCell(ms, z, isZ) { const bad = isZ ? Math.abs(z) > 2 : (ms > 1.5 || ms < .5); return { v: isZ ? fmt(z, 2) : fmt(ms, 2), cls: bad ? 'sig' : '' }; }
// 人と項目の地図（Wright map）
function raWright(R, names) {
  const ths = R.P.map(n => R.th[n]).concat(R.th.filter((t, n) => !R.pAct[n] && isFinite(t))), ds = R.I.map(i => R.d[i]);
  const lo = Math.floor(Math.min(...ths, ...ds) * 2) / 2 - .5, hi = Math.ceil(Math.max(...ths, ...ds) * 2) / 2 + .5;
  const W = 620, H = Math.max(420, Math.min(760, (hi - lo) * 70)), M = { t: 24, b: 24 }, X0 = 300, fy = v => M.t + (hi - v) / (hi - lo) * (H - M.t - M.b);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" style="max-width:100%;font-family:var(--f-num);font-size:11.5px" role="img" aria-label="人と項目の地図">`;
  for (let v = Math.ceil(lo); v <= hi; v++) s += `<line x1="40" x2="${W - 10}" y1="${fy(v)}" y2="${fy(v)}" stroke="var(--line)"/><text x="34" y="${fy(v) + 4}" text-anchor="end" fill="var(--muted)">${fmt(v, 0)}</text>`;
  s += `<line x1="${X0}" x2="${X0}" y1="${M.t}" y2="${H - M.b}" stroke="var(--fg)" stroke-width="1.5"/>`;
  const bw = .25, bins = {}; ths.forEach(t => { const b = Math.floor(t / bw); bins[b] = (bins[b] || 0) + 1; }); const mx = Math.max(...Object.values(bins));
  Object.entries(bins).forEach(([b, c]) => { const y1 = fy((+b + 1) * bw), y2 = fy(+b * bw), w = c / mx * (X0 - 70); s += `<rect x="${X0 - 6 - w}" y="${y1 + .5}" width="${w}" height="${Math.max(1, y2 - y1 - 1)}" fill="var(--g1)" fill-opacity=".6"/>`; });
  const mk = (arr, x, anchor) => { const m = S.mean(arr), sd = S.sd(arr); [['M', m], ['S', m - sd], ['S', m + sd], ['T', m - 2 * sd], ['T', m + 2 * sd]].forEach(([l, v]) => { if (v > lo && v < hi) s += `<text x="${x}" y="${fy(v) + 4}" text-anchor="${anchor}" fill="var(--sig)" font-weight="700">${l}</text>`; }); };
  mk(ths, X0 - 2, 'end'); mk(ds, X0 + 4, 'start');
  const order = R.I.map(i => i).sort((a, b) => R.d[b] - R.d[a]), used = [];
  order.forEach(i => { const y = fy(R.d[i]); let col = 0; while (used.some(u => u.col === col && Math.abs(u.y - y) < 13)) col++; used.push({ col, y });
    const x = X0 + 30 + col * 80; s += `<circle cx="${X0}" cy="${y}" r="3" fill="var(--g2)"/><line x1="${X0 + 16}" x2="${x - 2}" y1="${y}" y2="${y}" stroke="var(--g2)" stroke-opacity=".4"/><text x="${x}" y="${y + 4}" fill="var(--fg)">${esc(names[i].length > 12 ? names[i].slice(0, 12) + '…' : names[i])}</text>`; });
  s += `<text x="${X0 - 10}" y="14" text-anchor="end" fill="var(--fg)">人（高い ＝ 能力・特性が高い）</text><text x="${X0 + 10}" y="14" fill="var(--fg)">項目（高い ＝ 難しい・同意しにくい）</text><text x="8" y="${H / 2}" transform="rotate(-90 8 ${H / 2})" text-anchor="middle" fill="var(--muted)">ロジット</text></svg>`;
  return `<div class="figrow">${s}</div>`;
}
// カテゴリの確率曲線
function raCatCurves(R, i, title, w = 420, h = 240) {
  const M = { l: 40, r: 10, t: 22, b: 34 }, x0 = -5, x1 = 5, fx = v => M.l + (v - x0) / (x1 - x0) * (w - M.l - M.r), fy = v => h - M.b - v * (h - M.t - M.b);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="${w}" style="max-width:100%;font-family:var(--f-num);font-size:11px" role="img" aria-label="カテゴリの確率曲線">`;
  [-4, -2, 0, 2, 4].forEach(v => s += `<line x1="${fx(v)}" x2="${fx(v)}" y1="${M.t}" y2="${h - M.b}" stroke="var(--line)"/><text x="${fx(v)}" y="${h - M.b + 14}" text-anchor="middle" fill="var(--muted)">${fmt(v, 0)}</text>`);
  [0, .5, 1].forEach(v => s += `<text x="${M.l - 5}" y="${fy(v) + 4}" text-anchor="end" fill="var(--muted)">${fmt(v, 1)}</text>`);
  const di = R.d[i], mi = R.m[i];
  for (let k = 0; k <= mi; k++) { let path = ''; for (let q = 0; q <= 120; q++) { const t = x0 + (x1 - x0) * q / 120, p = R.probs(t + di, i)[k]; path += (q ? 'L' : 'M') + fx(t).toFixed(1) + ',' + fy(p).toFixed(1); }
    const pk = (() => { let best = -9, bv = -1; for (let q = 0; q <= 120; q++) { const t = x0 + (x1 - x0) * q / 120, p = R.probs(t + di, i)[k]; if (p > bv) { bv = p; best = t; } } return [best, bv]; })();
    s += `<path d="${path}" fill="none" stroke="${GC[k % 6]}" stroke-width="2"/><text x="${fx(pk[0])}" y="${fy(pk[1]) - 5}" text-anchor="middle" fill="${GC[k % 6]}" font-weight="700">${esc(String(R.labels[i][k]))}</text>`; }
  s += `<text x="${(M.l + w - M.r) / 2}" y="${h - 4}" text-anchor="middle" fill="var(--fg)">人の測度 − 項目の難しさ（ロジット）</text><text x="${M.l}" y="13" fill="var(--fg)">${esc(title)}</text></svg>`;
  return s;
}
// 項目特性曲線（期待得点と、実際の平均）
function raICC(R, i, name, w = 270, h = 190) {
  const M = { l: 30, r: 8, t: 20, b: 26 }, x0 = -4, x1 = 4, mi = R.m[i], fx = v => M.l + (v - x0) / (x1 - x0) * (w - M.l - M.r), fy = v => h - M.b - v / mi * (h - M.t - M.b);
  let s = `<svg viewBox="0 0 ${w} ${h}" width="${w}" style="max-width:100%;font-family:var(--f-num);font-size:10.5px" role="img" aria-label="項目特性曲線">`;
  [-4, -2, 0, 2, 4].forEach(v => s += `<line x1="${fx(v)}" x2="${fx(v)}" y1="${M.t}" y2="${h - M.b}" stroke="var(--line)"/><text x="${fx(v)}" y="${h - M.b + 12}" text-anchor="middle" fill="var(--muted)">${v}</text>`);
  s += `<text x="${M.l - 4}" y="${fy(0) + 3}" text-anchor="end" fill="var(--muted)">0</text><text x="${M.l - 4}" y="${fy(mi) + 3}" text-anchor="end" fill="var(--muted)">${mi}</text>`;
  let path = ''; for (let q = 0; q <= 100; q++) { const t = x0 + (x1 - x0) * q / 100; path += (q ? 'L' : 'M') + fx(t).toFixed(1) + ',' + fy(R.mom(R.probs(t + R.d[i], i)).E).toFixed(1); }
  s += `<path d="${path}" fill="none" stroke="var(--g1)" stroke-width="2"/>`;
  const bins = {}; R.P.forEach(n => { const x = R.cat[n][i]; if (!isFinite(x)) return; const b = Math.round((R.th[n] - R.d[i]) * 2) / 2; (bins[b] = bins[b] || []).push(x); });
  Object.entries(bins).forEach(([b, xs]) => { if (xs.length < 3 || +b < x0 || +b > x1) return; s += `<circle cx="${fx(+b)}" cy="${fy(S.mean(xs))}" r="${Math.min(5, 1.5 + Math.sqrt(xs.length) / 2)}" fill="var(--sig)" fill-opacity=".75"/>`; });
  s += `<text x="${M.l}" y="13" fill="var(--fg)">${esc(name)}</text></svg>`;
  return s;
}
function raScatter(xs, ys, xl, yl) {
  const W = 400, H = 300, M = { l: 46, r: 12, t: 14, b: 40 }, xt = niceTicks(Math.min(...xs), Math.max(...xs), 6), yt = niceTicks(Math.min(...ys), Math.max(...ys), 6);
  const fx = v => M.l + (v - xt[0]) / (xt[xt.length - 1] - xt[0]) * (W - M.l - M.r), fy = v => H - M.b - (v - yt[0]) / (yt[yt.length - 1] - yt[0]) * (H - M.t - M.b);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" style="max-width:100%;font-family:var(--f-num);font-size:11px" role="img" aria-label="${esc(xl)} と ${esc(yl)}">`;
  xt.forEach(v => s += `<line x1="${fx(v)}" x2="${fx(v)}" y1="${M.t}" y2="${H - M.b}" stroke="var(--line)"/><text x="${fx(v)}" y="${H - M.b + 14}" text-anchor="middle" fill="var(--muted)">${+v.toPrecision(4)}</text>`);
  yt.forEach(v => s += `<line x1="${M.l}" x2="${W - M.r}" y1="${fy(v)}" y2="${fy(v)}" stroke="var(--line)"/><text x="${M.l - 5}" y="${fy(v) + 4}" text-anchor="end" fill="var(--muted)">${+v.toPrecision(4)}</text>`);
  xs.forEach((x, k) => s += `<circle cx="${fx(x)}" cy="${fy(ys[k])}" r="3" fill="var(--g1)" fill-opacity=".45"/>`);
  return s + `<text x="${(M.l + W - M.r) / 2}" y="${H - 6}" text-anchor="middle" fill="var(--fg)">${esc(xl)}</text><text x="12" y="${(M.t + H - M.b) / 2}" transform="rotate(-90 12 ${(M.t + H - M.b) / 2})" text-anchor="middle" fill="var(--fg)">${esc(yl)}</text></svg>`;
}

ANALYSES.db.rasch = function () {
  const Rl = state.db.roles, items = [...(Rl.fa || [])].filter(j => j < state.db.cols.length).sort((a, b) => a - b);
  need(items.length >= 3, '右のリストに、ラッシュ分析に使う項目（数値の列）を 3 つ以上入れてください。因子分析タブと同じ項目のリストです。');
  const names = items.map(j => state.db.cols[j].name), labs = items.map(j => (state.db.cols[j].label || '').replace(/（[^（]*）$/, '')), nmL = i => esc(names[i]) + (labs[i] ? `<br><small>${esc(labs[i])}</small>` : ''), C = items.map(j => dbCol(j).map(toNum)), N0 = C[0].length;
  const keep = [...Array(N0).keys()].filter(n => C.some(c => isFinite(c[n]))), X = keep.map(n => C.map(c => c[n]));
  const vals = [...new Set(X.flat().filter(isFinite))]; need(vals.length >= 2, '回答が 1 種類しかありません。');
  const dich = vals.length === 2, pick = state.opt.raschModel || 'auto', model = dich ? 'rsm' : (pick === 'pcm' ? 'pcm' : 'rsm'), mlab = dich ? RA_MODEL.dich : RA_MODEL[model];
  const R = raschCalc(X, model), Sp = raschSummary(R.pStat, 'th'), Si = raschSummary(R.iStat, 'd');
  const nMiss = X.flat().filter(v => !isFinite(v)).length, exP = R.N - R.P.length, exI = R.L - R.I.length;
  // クロンバックの α（全項目に答えた人）
  const full = X.filter(r => r.every(isFinite)), alpha = full.length > 2 ? (() => { const k = R.L, vi = S.sum(items.map((_, i) => (S.sd(full.map(r => r[i])) ** 2))), vt = S.sd(full.map(r => S.sum(r))) ** 2; return k / (k - 1) * (1 - vi / vt); })() : NaN;
  let h = `<p class="note">モデル = ${mlab}、項目 = ${R.L} 個、人 = ${R.N} 人${nMiss ? `（欠測 ${nMiss} 個はそのまま扱う：ラッシュ分析は欠測があっても推定できます）` : ''}、推定 = 同時最尤推定（JMLE、Winsteps と同じ）、${R.conv ? `${R.it} 回で収束` : '<b>収束しませんでした</b>'}。満点・0 点の人 ${exP} 人${exI ? `・項目 ${exI} 個` : ''}は推定から除き、得点を 0.3 だけずらして測度を出しています（Winsteps の EXTRSC = 0.3）。項目の測度の平均を 0 にそろえています。</p>`;
  // ---- 要約 ----
  const sumRow = (lab, s, isP) => [lab, s.n + (s.nx ? `（＋極端 ${s.nx}）` : ''), fmt(s.mean, 2), fmt(s.psd, 2), fmt(s.model.rmse, 2), fmt(s.real.rmse, 2), fmt(s.real.tsd, 2), fmt(s.model.sep, 2) + ' / ' + fmt(s.real.sep, 2), fmt(s.model.rel, 2) + ' / ' + fmt(s.real.rel, 2), fmt(s.infit.m, 2), fmt(s.outfit.m, 2)];
  h += '<h4>要約（Winsteps の表 3.1）</h4>' + table(['', 'n', '測度の平均', 'SD', 'RMSE（モデル）', 'RMSE（実際）', '真の SD（実際）', '分離指数<br>モデル / 実際', '信頼性<br>モデル / 実際', 'infit MNSQ の平均', 'outfit MNSQ の平均'],
    [sumRow('人', Sp, true), sumRow('項目', Si, false)]);
  h += `<p class="note">測度の単位はロジット。SD は母集団の SD（Winsteps の P.SD）。RMSE は測度の標準誤差の二乗平均の平方根で、「実際」は当てはまりの悪さ（infit > 1）の分だけ SE を大きくした値（Winsteps の REAL）。分離指数 ＝ 真の SD ÷ RMSE、信頼性 ＝ 真の分散 ÷ 観測された分散（満点・0 点の人を除く）。人の信頼性は、素点のクロンバックの α（${isFinite(alpha) ? fmt(alpha, 2) : '—'}）に相当するラッシュ版の値です。分離指数 2 以上（信頼性 .80 以上）なら、人を 3 段階程度に区別できる精度があります。</p>`;
  h += '<h4>人と項目の地図（Wright map）</h4>' + raWright(R, names) + '<p class="note">左が人の分布、右が項目の難しさ。同じ物差し（ロジット）の上に並ぶのがラッシュ分析の特徴です。人の位置と同じ高さの項目は、その人が「あてはまる」と答える確率が 50%（評定尺度では、その項目の平均的な段階）です。M ＝ 平均、S ＝ 1 SD、T ＝ 2 SD。人の分布の高いところや低いところに項目がない場合は、そこを測る項目が足りません。</p>';
  // ---- 項目の表 ----
  const ord = [...Array(R.L).keys()].filter(i => R.iStat[i]).sort((a, b) => R.d[b] - R.d[a]);
  h += '<h4>項目の測度と当てはまり（Winsteps の表 13：難しい順）</h4>' + table(['項目', '素点', '回答数', '測度', 'SE', 'infit<br>MNSQ', 'infit<br>ZSTD', 'outfit<br>MNSQ', 'outfit<br>ZSTD', '点測度<br>相関', '一致率<br>観測 %', '一致率<br>期待 %'],
    ord.map(i => { const s = R.iStat[i]; return s.extreme ? [esc(names[i]) + ' <small>（極端）</small>', s.r, s.n, fmt(s.d, 2), fmt(s.se, 2), '—', '—', '—', '—', s.ptm != null ? fmt(s.ptm, 2) : '—', '—', '—'] :
      [nmL(i), s.r, s.n, fmt(s.d, 2), fmt(s.se, 2), raFitCell(s.infit, s.inZ), raFitCell(s.infit, s.inZ, true), raFitCell(s.outfit, s.outZ), raFitCell(s.outfit, s.outZ, true), { v: fmt(s.ptm, 2), cls: s.ptm < .2 ? 'sig' : '' }, fmt(s.obsM, 1), fmt(s.expM, 1)]; }));
  h += '<p class="note">MNSQ（平均二乗）は 1 が理想で、0.5〜1.5 なら測定に役立つ範囲（Linacre）。1.5 より大きい ＝ 予想外の回答が多い（ノイズ）、0.5 より小さい ＝ 予想どおりすぎる（ほかの項目と重なりすぎ）。outfit は外れた回答に敏感、infit は人と項目が近いところの回答を重視します。ZSTD は MNSQ を t に直した値で、|ZSTD| > 2 が目安ですが、人数が多いと小さなずれでも大きくなります。赤は目安から外れた値。点測度相関は、項目の回答と人の測度の相関で、正の値であることを確かめます。</p>';
  // ---- カテゴリ ----
  if (!dich) {
    const catRows = (its) => { const mi = R.m[its[0]], rows = []; for (let k = 0; k <= mi; k++) { let c = 0, sm = 0, ex = 0, exw = 0, z2 = 0; its.forEach(i => R.P.forEach(n => { const cc = R.cell(n, i); if (!cc) return; const bd = R.th[n] - R.d[i]; ex += bd * cc.p[k]; exw += cc.p[k]; if (cc.x === k) { c++; sm += bd; z2 += cc.z * cc.z; } })); rows.push({ k, c, avg: c ? sm / c : NaN, exp: exw ? ex / exw : NaN, out: c ? z2 / c : NaN }); } return rows; };
    if (model === 'rsm') {
      const cr = catRows(R.I), tot = S.sum(cr.map(r => r.c)), disord = R.F.slice(2).some((f, k) => f < R.F[k + 1]), avgDis = cr.slice(1).some((r, k) => r.avg < cr[k].avg);
      h += '<h4>カテゴリ（段階）の働き（Winsteps の表 3.2）</h4>' + table(['段階', '回答数', '%', '観測された平均測度', '期待される平均測度', 'outfit MNSQ', 'Andrich の閾値', 'SE'],
        cr.map(r => [esc(String(R.labels[R.I[0]][r.k])), r.c, fmt(r.c / tot * 100, 1), fmt(r.avg, 2), fmt(r.exp, 2), { v: fmt(r.out, 2), cls: r.out > 2 ? 'sig' : '' }, r.k ? fmt(R.F[r.k], 2) : '（なし）', r.k ? fmt(R.Fse[r.k], 2) : '']));
      h += `<p class="note">平均測度は、その段階を選んだ回答の「人の測度 − 項目の難しさ」の平均。上の段階ほど大きくなるのが正常です${avgDis ? '（<b>この順序が逆転している段階があります</b>）' : ''}。Andrich の閾値は、隣どうしの段階が選ばれる確率が等しくなる位置で、段階の順に大きくなるのが望ましく${disord ? '、<b>このデータでは閾値の順序が逆転しています（無秩序な閾値）</b>。その段階がほとんど選ばれていない・区別しにくいことを示し、段階をまとめることを検討します' : '、このデータでは順序どおりです'}。段階ごとの回答数は 10 以上が目安です（Linacre, 2002）。</p>`;
      h += `<div class="figrow">${raCatCurves(R, R.I[0], 'カテゴリの確率曲線（全項目で共通）')}</div><p class="note">横軸の 0 は、人の測度と項目の難しさが同じ位置。山が段階の順に並び、それぞれの段階がいちばん選ばれやすい区間があれば、段階はうまく働いています。</p>`;
    } else {
      h += '<h4>項目ごとの閾値（部分得点モデル）</h4>' + table(['項目', ...Array.from({ length: R.M }, (_, k) => `閾値 ${k + 1}`), '順序'], R.I.map(i => { const f = R.F[i], ok = f.slice(2).every((v, k) => v >= f[k + 1]); return [esc(names[i]), ...Array.from({ length: R.M }, (_, k) => k + 1 <= R.m[i] ? fmt(R.d[i] + f[k + 1], 2) : ''), ok ? '順序どおり' : { v: '逆転あり', cls: 'sig' }]; }));
      h += '<p class="note">部分得点モデルの閾値は、項目ごとの「段階 k−1 と k が同じ確率になる位置」（Winsteps の Andrich 閾値 ＋ 項目の測度）。段階数が項目で違う場合や、項目ごとに段階の働きが違う場合に使います。</p>';
      h += `<div class="figrow" style="flex-wrap:wrap">${R.I.slice(0, 12).map(i => raCatCurves(R, i, names[i], 300, 190)).join('')}</div>`;
    }
  }
  h += `<h4>項目特性曲線（期待得点と実際の平均）</h4><div class="figrow" style="flex-wrap:wrap">${R.I.map(i => raICC(R, i, names[i])).join('')}</div><p class="note">線がモデルの期待する得点、赤い点は人を測度で 0.5 ロジットごとにまとめた実際の平均（3 人以上）。点が線より平らに並ぶ項目は当てはまりが悪く（MNSQ > 1）、急に並ぶ項目は当てはまりすぎ（MNSQ < 1）です。</p>`;
  // ---- 残差の主成分分析 ----
  const PC = raschPCA(R), tot = PC.explEig + R.I.length, c1 = PC.ev[0];
  h += '<h4>次元性の確認：残差の主成分分析（Winsteps の表 23）</h4>' + table(['', '固有値の単位', '%'], [['観測された分散の合計', fmt(tot, 2), '100.0'], ['ラッシュの測度で説明された分散', fmt(PC.explEig, 2), fmt(PC.explEig / tot * 100, 1)], ['説明されなかった分散', fmt(R.I.length, 2), fmt(R.I.length / tot * 100, 1)],
    ...PC.ev.slice(0, 3).map((v, k) => [`　残差の第 ${k + 1} コントラスト`, { v: fmt(v, 2), cls: k === 0 && v >= 2 ? 'sig' : '' }, fmt(v / tot * 100, 1)])]);
  const lo = R.I.map((i, a) => ({ i, l: PC.load[0][a] })).sort((u, v) => v.l - u.l);
  h += table(['項目', '第 1 コントラストの負荷', '測度', 'infit MNSQ'], lo.map(o => [esc(names[o.i]), { v: fmt(o.l, 2), cls: Math.abs(o.l) >= .4 ? 'sig' : '' }, fmt(R.d[o.i], 2), fmt(R.iStat[o.i].infit, 2)]));
  // 正と負の項目群で人の測度を出し、その相関を見る
  const third = Math.max(1, Math.floor(lo.length / 3)), gA = lo.slice(0, third).map(o => o.i), gB = lo.slice(-third).map(o => o.i);
  let clTxt = '';
  if (gA.length >= 2 && gB.length >= 2) { const tA = raschSubTheta(R, gA), tB = raschSubTheta(R, gB), pr = tA.map((a, k) => a && tB[k] ? [a, tB[k]] : null).filter(Boolean);
    const r = S.pearson(pr.map(p => p[0].t), pr.map(p => p[1].t)).r, rel = arr => { const v = (S.sd(arr.map(a => a.t)) ** 2), e = S.mean(arr.map(a => a.se * a.se)); return Math.max(.01, (v - e) / v); }, dis = Math.min(1, r / Math.sqrt(rel(pr.map(p => p[0])) * rel(pr.map(p => p[1]))));
    clTxt = `負荷が正の項目群（${gA.map(i => esc(names[i])).join('・')}）と負の項目群（${gB.map(i => esc(names[i])).join('・')}）で別々に人の測度を出すと、その相関は ${fmt(r, 2)}、測定誤差を補正した相関（希薄化の修正）は ${fmt(dis, 2)} でした。`;
    h += `<p class="note">${clTxt}補正後の相関が 1 に近い（目安 .82 以上）なら、2 つの項目群は同じ特性を測っていると考えられます。</p>`; }
  h += `<p class="note">ラッシュの測度で説明できなかった残り（標準化残差）の相関行列を主成分分析します。第 1 コントラストの固有値が 2 より小さければ（項目 2 個分より小さいまとまり）、偶然の範囲で、1 次元とみなしてよいとされます（Linacre）。負荷が正の項目と負の項目で、内容がどう違うかを読みます。</p>`;
  const ld = PC.pairs.slice(0, 5), q3m = S.mean(PC.pairs.map(p => p.r));
  h += '<h4>局所独立の確認：残差の相関が大きい項目の組（Winsteps の表 23.99）</h4>' + table(['項目の組', '残差の相関（Q3）', 'Q3 − 平均'], ld.map(p => [`${esc(names[p.a])} ・ ${esc(names[p.b])}`, { v: fmt(p.r, 2), cls: p.r - q3m > .2 ? 'sig' : '' }, fmt(p.r - q3m, 2)]));
  h += `<p class="note">残差の相関が大きい組は、内容が重なっている・一方の答えが他方に影響しているなど、局所独立の仮定に反する可能性があります。目安は Q3 が平均より .2 以上大きい場合（Christensen et al., 2017。このデータの平均は ${fmt(q3m, 2)}）。</p>`;
  // ---- DIF ----
  let difTxt = '';
  if (Rl.a >= 0) {
    const G0 = dbCol(Rl.a), grp = keep.map(n => G0[n]), lv = levelsOf(grp.filter(v => v !== ''));
    if (lv.length >= 2 && lv.length <= 6) {
      const D = raschDIF(R, grp, lv), big = D.filter(x => Math.abs(x.c) >= .64 && x.p < .05), mid = D.filter(x => Math.abs(x.c) >= .43 && x.p < .05 && Math.abs(x.c) < .64);
      h += `<h4>特異項目機能（DIF）：${esc(vn(Rl.a))}による違い（Winsteps の表 30）</h4>` + table(['項目', '群', 'DIF 測度（SE）', '群', 'DIF 測度（SE）', 'DIF コントラスト', 't', '自由度', 'p 値'],
        D.map(x => [esc(names[x.i]), esc(lv[x.a]), `${fmt(x.A.d, 2)} (${fmt(x.A.se, 2)})`, esc(lv[x.b]), `${fmt(x.B.d, 2)} (${fmt(x.B.se, 2)})`, { v: fmt(x.c, 2), cls: Math.abs(x.c) >= .64 && x.p < .05 ? 'sig' : '' }, fmt(x.t, 2), fmt(x.df, 0), pcell(x.p)]));
      h += `<p class="note">人の測度と閾値を全体の推定値に固定し、群ごとに項目の難しさを推定し直して比べます（Winsteps と同じ方法）。DIF コントラスト ＝ 左の群 − 右の群（正 ＝ 左の群にとって難しい）。目安（ETS の基準をロジットに換算）：|コントラスト| ≧ .64 かつ有意 ＝ 大きな DIF、.43〜.64 ＝ 中程度。項目の数だけ検定するので、p 値は Bonferroni 調整（.05 ÷ ${R.I.length} ＝ ${fmt(.05 / R.I.length, 4)}）で見ることもあります。</p>`;
      difTxt = big.length ? `${esc(vn(Rl.a))}による大きな DIF が ${big.map(x => `${esc(names[x.i])}（${esc(x.c > 0 ? lv[x.a] : lv[x.b])}にとって難しい、コントラスト ${fmt(x.c, 2)}）`).join('、')} にありました。この項目は、同じ特性の高さでも群によって答えやすさが違い、群の比較を歪めるおそれがあります。` : (mid.length ? `中程度の DIF が ${mid.map(x => esc(names[x.i])).join('、')} にありました。` : `${esc(vn(Rl.a))}による目立った DIF はありませんでした。`);
    } else h += `<p class="note">DIF は、要因A が 2〜6 区分のときに計算します（いまは ${lv.length} 区分）。</p>`;
  } else h += '<p class="note">「要因A」に性別などの群の列を選ぶと、特異項目機能（DIF）も調べます。</p>';
  // ---- 人 ----
  const pOrd = R.P.filter(n => R.pStat[n]).sort((a, b) => R.pStat[b].outfit - R.pStat[a].outfit), misP = pOrd.filter(n => R.pStat[n].outfit > 2 || R.pStat[n].infit > 2);
  h += `<h4>当てはまりの悪い人（outfit MNSQ の大きい順、上位 10 人）</h4>` + table(['行', '素点', '回答数', '測度', 'SE', 'infit MNSQ', 'infit ZSTD', 'outfit MNSQ', 'outfit ZSTD'],
    pOrd.slice(0, 10).map(n => { const s = R.pStat[n]; return [keep[n] + 1, s.r, s.n, fmt(s.th, 2), fmt(s.se, 2), raFitCell(s.infit, s.inZ), raFitCell(s.infit, s.inZ, true), raFitCell(s.outfit, s.outZ), raFitCell(s.outfit, s.outZ, true)]; }));
  h += `<p class="note">MNSQ が 2 を超える人（${misP.length} 人、${fmt(misP.length / R.P.length * 100, 1)}%）は、でたらめな回答・読み違え・一方に偏った回答などの可能性があります。人の当てはまりは、項目よりも回答数が少ないので大きくばらつきます。</p>`;
  h += `<details class="mcguide"><summary>人の測度の一覧（${R.N} 人、Winsteps の表 18）</summary>` + table(['行', '素点', '回答数', '測度', 'SE', 'infit MNSQ', 'outfit MNSQ'], [...Array(R.N).keys()].map(n => { const s = R.pStat[n]; if (!s) return [keep[n] + 1, '—', '—', '—', '—', '—', '—']; return [keep[n] + 1, s.r, s.n, fmt(s.th, 2) + (s.extreme ? ' <small>（極端）</small>' : ''), fmt(s.se, 2), s.extreme ? '—' : fmt(s.infit, 2), s.extreme ? '—' : fmt(s.outfit, 2)]; })) + '</details>';
  const ST = raschScoreTable(R);
  h += `<details class="mcguide"><summary>素点と測度の対応表（全項目に答えた場合、Winsteps の表 20）</summary>` + table(['素点', '測度', 'SE'], ST.map(r => [r.r + (r.extreme ? ' <small>（極端）</small>' : ''), fmt(r.t, 2), fmt(r.se, 2)])) + '<p class="note">全項目に答えた人は、素点が同じなら測度も同じです（素点が「十分統計量」であることが、ラッシュモデルの特徴です）。素点の差は、真ん中では小さな測度の差、端では大きな測度の差に対応します。</p></details>';
  // ---- 因子分析との比較 ----
  const raw = [], mea = []; R.P.forEach(n => { if (X[n].every(isFinite)) { raw.push(S.sum(X[n])); mea.push(R.th[n]); } });
  h += '<h4>因子分析との違い</h4>' + (raw.length > 5 ? `<div class="figrow">${raScatter(raw, mea, '素点（合計点）', 'ラッシュの測度（ロジット）')}</div>` : '') +
    table(['', '<span style="display:block;text-align:left">因子分析</span>', '<span style="display:block;text-align:left">ラッシュ分析</span>'], [['問い', '項目の背後に、いくつの因子があるか', '1 つの特性を測る物差しとして、項目と人が当てはまるか'], ['使うもの', '項目どうしの相関', '1 人ひとりの回答そのもの（確率モデル）'], ['次元', '因子の数を探す（多次元も可）', '1 次元を仮定し、残差で確かめる'],
      ['項目の特徴', '因子負荷（項目ごとに識別力が違ってよい）', '難しさだけ（識別力はすべて等しいと仮定 → 当てはまりで確かめる）'], ['人の得点', '素点・因子得点', 'ロジットの測度（間隔尺度、SE つき）'], ['欠測', 'その人を除くことが多い', 'そのまま推定できる'], ['向いている場面', '尺度の構造を探る・確かめる', '尺度の項目を選ぶ・段階の働きを見る・短縮版や項目バンクを作る・群の比較で DIF を見る']].map(r => r.map((c, k) => k ? { v: `<span style="white-space:normal;display:block;min-width:15em">${c}</span>`, cls: 'l' } : c)));
  h += `<p class="note">全項目に答えた人の素点と測度は、ゆるい S 字の関係になります（相関 ${raw.length > 2 ? fmt(S.pearson(raw, mea).r, 3) : '—'}）。素点の 1 点の重みは、得点の真ん中と端で違い、測度はそれを補正した間隔尺度です。因子分析で「1 因子」とみなせた尺度でも、ラッシュ分析では当てはまらない項目が見つかることがあり、逆に残差の主成分分析で別の次元が疑われることもあります。両方を使うと、尺度の性質を別々の角度から確かめられます。</p>`;
  // ---- 読み方 ----
  const badI = ord.filter(i => !R.iStat[i].extreme && (R.iStat[i].infit > 1.5 || R.iStat[i].outfit > 1.5)), overI = ord.filter(i => !R.iStat[i].extreme && (R.iStat[i].infit < .5 || R.iStat[i].outfit < .5));
  const tgt = Sp.mean - Si.mean;
  h += interp(
    `ラッシュ分析は、「人の特性の高さ」と「項目の難しさ」を同じ物差し（ロジット）の上に置き、人 n が項目 i に答える確率を、その差（θ − δ）だけで説明するモデルです。素点を、間隔尺度の測度に直すことができます。`,
    `人の信頼性は ${fmt(Sp.real.rel, 2)}（分離指数 ${fmt(Sp.real.sep, 2)}）、項目の信頼性は ${fmt(Si.real.rel, 2)} です。${Sp.real.sep >= 2 ? '人を少なくとも 3 段階に区別できる精度があります。' : '人を区別する精度はやや低めです（分離指数 2 未満）。項目を増やす・人の範囲に合った項目を足すと改善します。'}人の平均は項目の平均より ${fmt(Math.abs(tgt), 2)} ロジット${tgt >= 0 ? '高く' : '低く'}、${Math.abs(tgt) < 1 ? '項目の難しさは人の範囲によく合っています' : (tgt > 0 ? '項目がやや易しすぎます（天井効果に注意）' : '項目がやや難しすぎます（床効果に注意）')}。`,
    badI.length ? `当てはまりの悪い（MNSQ > 1.5）項目は ${badI.map(i => `${esc(names[i])}（infit ${fmt(R.iStat[i].infit, 2)}、outfit ${fmt(R.iStat[i].outfit, 2)}）`).join('、')} です。測ろうとしている特性とは別の理由で答えが決まっている可能性があるので、内容を確かめ、削除を検討します。` : '当てはまりの悪い（MNSQ > 1.5）項目はありません。',
    overI.length ? `${overI.map(i => esc(names[i])).join('、')} は MNSQ < 0.5 で、予想どおりすぎる（ほかの項目と内容が重なっている）可能性がありますが、測定を乱すものではありません。` : '',
    c1 < 2 ? `残差の第 1 コントラストの固有値は ${fmt(c1, 2)}（2 未満）で、1 次元とみなしてよい結果です。` : `残差の第 1 コントラストの固有値が ${fmt(c1, 2)}（2 以上）で、別の次元が含まれている可能性があります。負荷の大きい項目の内容を確かめてください。${clTxt}`,
    difTxt);
  h += apa('論文記載例', `${R.L} 項目に対して、${dich ? '2 値の Rasch モデル' : model === 'rsm' ? '評定尺度モデル（Andrich, 1978）' : '部分得点モデル（Masters, 1982）'}によるラッシュ分析を行った（同時最尤推定、N = ${R.N}）。人の分離信頼性は ${fmt(Sp.real.rel, 2)}（分離指数 ${fmt(Sp.real.sep, 2)}）、項目の分離信頼性は ${fmt(Si.real.rel, 2)} であった。` +
    `項目の当てはまり（infit MNSQ）は ${fmt(Math.min(...R.I.map(i => R.iStat[i].infit)), 2)}〜${fmt(Math.max(...R.I.map(i => R.iStat[i].infit)), 2)}、outfit MNSQ は ${fmt(Math.min(...R.I.map(i => R.iStat[i].outfit)), 2)}〜${fmt(Math.max(...R.I.map(i => R.iStat[i].outfit)), 2)} の範囲であり${badI.length ? `、${badI.map(i => esc(names[i])).join('、')} が 1.5 を超えた` : '、すべて 0.5〜1.5 の範囲にあった'}。残差の主成分分析における第 1 コントラストの固有値は ${fmt(c1, 2)} であった。`);
  return { title: `ラッシュ分析（${dich ? '2 値' : model === 'rsm' ? '評定尺度モデル' : '部分得点モデル'}、${R.L} 項目）`, html: h };
};
RCODE.db.rasch = () => {
  const Rl = state.db.roles, items = [...(Rl.fa || [])].sort((a, b) => a - b), D = dbData(Rl.a >= 0 ? [...items, Rl.a] : items), vals = [...new Set(items.flatMap(j => dbCol(j).map(toNum)).filter(isFinite))];
  const dich = vals.length === 2, pcm = !dich && state.opt.raschModel === 'pcm';
  return rHeader('ラッシュ分析（Winsteps と同じ同時最尤推定）', ['TAM']) + D.src + `items <- c(${items.map(j => RS(state.db.cols[j].name)).join(', ')})
resp <- as.matrix(d[, items]); resp <- resp - min(resp, na.rm = TRUE)   # 段階を 0 からにする
# Winsteps と同じく、満点・0 点の人は推定から除く（測度は得点を 0.3 ずらして出す）
mx <- rowSums(!is.na(resp)) * max(resp, na.rm = TRUE); sc <- rowSums(resp, na.rm = TRUE)
r2 <- resp[sc > 0 & sc < mx, ]
${pcm || dich ? 'A <- NULL' : 'A <- TAM::designMatrices(modeltype = "RSM", resp = r2)$A   # 評定尺度モデル'}${pcm ? '   # 部分得点モデル' : dich ? '   # 2 値の Rasch モデル' : ''}
m <- TAM::tam.jml(r2, A = A, bias = FALSE, constraint = "items", adj = .3, control = list(conv = 1e-8, maxiter = 3000))
x <- m$xsi; x - mean(x[1:length(items)])      # 先頭の項目数ぶんが項目の測度（統計ラボ・Winsteps と同じく項目の平均を 0 にそろえる）
f <- TAM::tam.jml.fit(m, trim_val = 1e10)     # trim_val を大きくすると Winsteps と同じ（切り詰めない）
f$fit.item                                    # infit・outfit（MNSQ と ZSTD）
summary(m$theta)                              # 人の測度
# 残差の主成分分析（標準化残差の相関行列の固有値）
p <- TAM::IRT.residuals(m)$stand_residuals; eigen(cor(p, use = "pairwise"))$values[1:3]
`; };
