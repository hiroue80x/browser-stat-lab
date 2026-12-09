// ===== 複数の変数の t 検定（一括）と多変量分散分析（MANOVA） =====
// 「t検定・MANOVA」タブ：要因A（群）と、右のリストに入れた複数の目的変数を使う
function makeMultiSample() { // 例として入っている架空データ（指導法 3 群 × 学習の 4 指標、n = 90）
  const R = rng(5150), nrm = () => { const u = R() || 1e-9, v = R(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const mu = { 講義: [62, 3.1, 3.0, 3.2], 演習: [68, 3.6, 3.5, 3.3], 反転授業: [71, 4.0, 3.4, 3.9] }, rows = [];
  Object.entries(mu).forEach(([g, m]) => { for (let i = 0; i < 30; i++) {
    const z = nrm(), sex = R() < .5 ? '1' : '2', bump = sex === '2' ? [2, .15, -.25, .1] : [0, 0, 0, 0];
    const v = [m[0] + bump[0] + 9 * (.5 * z + .87 * nrm()), m[1] + bump[1] + .7 * (.5 * z + .87 * nrm()), m[2] + bump[2] + .7 * (.3 * z + .95 * nrm()), m[3] + bump[3] + .7 * (.4 * z + .92 * nrm())];
    rows.push([g, sex, Math.round(Math.min(100, Math.max(0, v[0]))), ...v.slice(1).map(x => Math.min(5, Math.max(1, x)).toFixed(2))]); } });
  for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
  return { cols: [{ name: '指導法', on: true, measure: 'nominal', label: '受けた授業の形式' }, { name: '性別', on: true, measure: 'nominal', values: [['1', '男性'], ['2', '女性']] },
    { name: 'テスト得点', on: true, label: '期末テストの得点（100 点満点）' }, { name: '興味', on: true, label: '授業内容への興味（1〜5）' }, { name: '不安', on: true, label: '学習への不安（1〜5）' }, { name: '自己効力感', on: true, label: 'やればできるという感覚（1〜5）' }],
    rows, roles: { y: 2, a: 0, b: -1, x: [], rep: [], fa: [], mv: [2, 3, 4, 5] } };
}

// ---- 行列の小道具（対称行列） ----
const MV = {
  chol(A) { const n = A.length, L = A.map(r => r.map(() => 0)); for (let i = 0; i < n; i++) for (let j = 0; j <= i; j++) { let s = A[i][j]; for (let k = 0; k < j; k++) s -= L[i][k] * L[j][k]; if (i === j) { if (!(s > 1e-12 * Math.max(1, Math.abs(A[i][i])))) return null; L[i][i] = Math.sqrt(s); } else L[i][j] = s / L[j][j]; } return L; },
  logdet(A) { const L = MV.chol(A); return L ? 2 * L.reduce((s, r, i) => s + Math.log(r[i]), 0) : NaN; },
  linvL(L) { const n = L.length, X = L.map(r => r.map(() => 0)); for (let c = 0; c < n; c++) for (let i = 0; i < n; i++) { let s = i === c ? 1 : 0; for (let k = 0; k < i; k++) s -= L[i][k] * X[k][c]; X[i][c] = s / L[i][i]; } return X; }, // L の逆行列
  mul(A, B) { return A.map(r => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0))); },
  tr(A) { return A[0].map((_, j) => A.map(r => r[j])); },
  sscp(rows, m) { const p = m.length, M = Array.from({ length: p }, () => new Array(p).fill(0)); rows.forEach(x => { for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) M[a][b] += (x[a] - m[a]) * (x[b] - m[b]); }); return M; }
};

// ---- 多変量分散分析の計算（R の summary.manova と同じ近似 F） ----
function manovaCalc(G) { // G: 群ごとの [人][変数] 配列
  const p = G[0][0].length, k = G.length, all = G.flat(), N = all.length, dfh = k - 1, dfe = N - k;
  const mAll = Array.from({ length: p }, (_, a) => S.mean(all.map(x => x[a]))), mG = G.map(g => Array.from({ length: p }, (_, a) => S.mean(g.map(x => x[a]))));
  const Wg = G.map((g, i) => MV.sscp(g, mG[i])), E = Wg.reduce((s, W) => s.map((r, a) => r.map((v, b) => v + W[a][b]))), T = MV.sscp(all, mAll), H = T.map((r, a) => r.map((v, b) => v - E[a][b]));
  const L = MV.chol(E); need(L, '群内の分散共分散行列が特異です（目的変数どうしが完全に相関している・ある変数が一定の値しかない、など）。変数を見直してください。');
  const Li = MV.linvL(L), A = MV.mul(MV.mul(Li, H), MV.tr(Li)), ES = S.eigSym(A.map((r, a) => r.map((v, b) => (v + A[b][a]) / 2)));
  const eig = ES.values.map(v => Math.max(0, v)), q = dfh, s = Math.min(p, q), m = (Math.abs(p - q) - 1) / 2, n = (dfe - p - 1) / 2;
  const tests = [];
  { const V = S.sum(eig.map(l => l / (1 + l))), d1 = s * (2 * m + s + 1), d2 = s * (2 * n + s + 1), F = (2 * n + s + 1) / (2 * m + s + 1) * V / (s - V); tests.push({ name: 'Pillai のトレース', stat: V, F, df1: d1, df2: d2, eta: V / s }); }
  { const W = eig.reduce((s0, l) => s0 / (1 + l), 1), t1 = dfe - .5 * (p - q + 1), t2 = (p * q - 2) / 4, t3x = p * p + q * q - 5, t3 = t3x > 0 ? Math.sqrt(((p * q) ** 2 - 4) / t3x) : 1, d2 = t1 * t3 - 2 * t2;
    tests.push({ name: 'Wilks のラムダ', stat: W, F: (W ** (-1 / t3) - 1) * d2 / p / q, df1: p * q, df2: d2, eta: 1 - W ** (1 / s) }); }
  { const HL = S.sum(eig), t1 = 2 * m + s + 1, t2 = 2 * (s * n + 1); tests.push({ name: 'Hotelling-Lawley のトレース', stat: HL, F: t2 * HL / s / s / t1, df1: s * t1, df2: t2, eta: (HL / s) / (1 + HL / s) }); }
  { const Rt = eig[0], t1 = Math.max(p, q), t2 = dfe - t1 + q; tests.push({ name: 'Roy の最大根', stat: Rt, F: t2 * Rt / t1, df1: t1, df2: t2, eta: Rt / (1 + Rt), upper: true }); }
  tests.forEach(t => t.p = S.pfU(t.F, t.df1, t.df2));
  // 判別関数（正準変量）：E/dfe で標準化した係数
  const disc = eig.slice(0, s).map((l, r) => { const u = ES.vectors[r], v = MV.tr(Li).map(row => row.reduce((z, x, c) => z + x * u[c], 0)), raw = v.map(x => x * Math.sqrt(dfe)), std = raw.map((x, a) => x * Math.sqrt(E[a][a] / dfe));
    const sg = std.reduce((b, x) => Math.abs(x) > Math.abs(b) ? x : b, 0) < 0 ? -1 : 1; return { eig: l, pct: l / S.sum(eig) * 100, rc: Math.sqrt(l / (1 + l)), raw: raw.map(x => x * sg), std: std.map(x => x * sg) }; });
  // Box の M 検定（分散共分散行列の等質性）
  let box = null; if (G.every(g => g.length > p)) {
    const Sp = E.map(r => r.map(v => v / dfe)), ld = MV.logdet(Sp), ldg = G.map((g, i) => MV.logdet(Wg[i].map(r => r.map(v => v / (g.length - 1)))));
    if (isFinite(ld) && ldg.every(isFinite)) { const M = dfe * ld - G.reduce((z, g, i) => z + (g.length - 1) * ldg[i], 0), c = (2 * p * p + 3 * p - 1) / (6 * (p + 1) * (k - 1)) * (G.reduce((z, g) => z + 1 / (g.length - 1), 0) - 1 / dfe), chi = M * (1 - c), df = p * (p + 1) * (k - 1) / 2; box = { M, chi, df, p: S.pchiU(chi, df) }; } }
  return { p, k, N, dfh, dfe, E, H, eig, s, tests, disc, box, mG, mAll };
}

// ---- 群ごとの対比較（解析パネルの多重比較の方法で調整） ----
function mvPairs(g) {
  const A = S.anova1(g), PH = S.postHoc(g), GH = S.gamesHowell(g);
  const mcl = PH.map((r, q) => { const se = Math.sqrt(A.msw * (1 / g[r.i].length + 1 / g[r.j].length)), t = r.diff / se; return { i: r.i, j: r.j, diff: r.diff, se, t, df: A.dfw, p: S.pt2(Math.abs(t), A.dfw), pGH: GH[q].p, tGH: GH[q].t, dfGH: GH[q].df, vec: g.map((_, z) => (z === r.i) - (z === r.j)) }; });
  const MCA = mcAdjust(mcl, g.length, { pooled: true, games: true, V: g.map((x, a) => g.map((_, b) => a === b ? A.msw / x.length : 0)), what: '多変量分散分析後の対比較' });
  return { A, mcl, MCA };
}

const T_ADJ = { holm: 'Holm 法', bonferroni: 'Bonferroni 法', bh: 'Benjamini-Hochberg 法（FDR）', none: '調整しない' };
function mvVars(exclude) { // 右のリストの目的変数（数値の列）
  const R = state.db.roles; return [...(R.mv || [])].filter(j => j < state.db.cols.length && j !== exclude && colType(j) === 'num').sort((a, b) => a - b);
}
function dForest(rows, la) { // 効果量 d と 95%CI の図
  const W = 560, rh = 26, M = { l: 150, r: 20, t: 26, b: 40 }, H = M.t + M.b + rows.length * rh;
  const lo = Math.min(-.5, ...rows.map(r => r.dL)), hi = Math.max(.5, ...rows.map(r => r.dU)), yt = niceTicks(lo, hi, 6), x0 = yt[0], x1 = yt[yt.length - 1], fx = v => M.l + (v - x0) / (x1 - x0) * (W - M.l - M.r);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" style="max-width:100%;font-family:var(--f-num);font-size:11.5px" role="img" aria-label="効果量 d の図">`;
  yt.forEach(v => s += `<line x1="${fx(v)}" x2="${fx(v)}" y1="${M.t - 6}" y2="${H - M.b}" stroke="var(--line)"/><text x="${fx(v)}" y="${H - M.b + 15}" text-anchor="middle" fill="var(--muted)">${fmt(v, 1)}</text>`);
  s += `<line x1="${fx(0)}" x2="${fx(0)}" y1="${M.t - 6}" y2="${H - M.b}" stroke="var(--fg)" stroke-dasharray="3 3"/>`;
  [.2, .5, .8].forEach(v => [v, -v].forEach(w => { if (w > x0 && w < x1) s += `<line x1="${fx(w)}" x2="${fx(w)}" y1="${M.t - 6}" y2="${H - M.b}" stroke="var(--muted)" stroke-opacity=".35" stroke-dasharray="1 3"/>`; }));
  rows.forEach((r, i) => { const y = M.t + i * rh + rh / 2, col = r.sig ? 'var(--sig)' : 'var(--muted)';
    s += `<text x="${M.l - 8}" y="${y + 4}" text-anchor="end" fill="var(--fg)">${esc(r.name.length > 14 ? r.name.slice(0, 14) + '…' : r.name)}</text><line x1="${fx(r.dL)}" x2="${fx(r.dU)}" y1="${y}" y2="${y}" stroke="${col}" stroke-width="2"/><rect x="${fx(r.d) - 4}" y="${y - 4}" width="8" height="8" fill="${col}"/>`; });
  s += `<text x="${(M.l + W - M.r) / 2}" y="${H - 8}" text-anchor="middle" fill="var(--fg)">Cohen の d（＋ は ${esc(la[0])} が高い）と 95%CI</text></svg>`;
  return `<div class="figrow">${s}</div>`;
}

// ---- 複数の変数の t 検定 ----
ANALYSES.db.tmulti = function () {
  const a = needRole('a', '要因A（2 つの群）'), js = mvVars(a); need(js.length >= 1, '右のリストに、比べたい変数（数値の列）を入れてください。');
  const A = dbCol(a), la = levelsOf(A.filter(v => v !== '')); need(la.length === 2, `要因Aには、値が 2 種類の列を選んでください（いまは ${la.length} 種類：${la.slice(0, 6).map(esc).join('・')}）。3 群以上なら「多変量分散分析」か、分散分析タブを使います。`);
  const welch = state.opt.tType !== 'student', adj = state.opt.tAdj || 'holm';
  const R = js.map(j => { const Y = dbCol(j).map(toNum), g1 = Y.filter((v, i) => isFinite(v) && A[i] === la[0]), g2 = Y.filter((v, i) => isFinite(v) && A[i] === la[1]);
    need(g1.length >= 2 && g2.length >= 2, `${nm(j)}：どちらの群にも 2 人以上のデータが必要です。`);
    const T = S.tTest(g1, g2), w = welch ? T.welch : T.student, n1 = g1.length, n2 = g2.length, se = Math.sqrt((n1 + n2) / (n1 * n2) + T.d * T.d / (2 * (n1 + n2)));
    return { j, name: vn(j), g1, g2, n1, n2, m1: S.mean(g1), m2: S.mean(g2), s1: S.sd(g1), s2: S.sd(g2), T, w, d: T.d, dL: T.d - 1.959964 * se, dU: T.d + 1.959964 * se, F: T.F }; });
  const pa = adj === 'none' ? R.map(r => r.w.p) : S.padjust(R.map(r => r.w.p), adj); R.forEach((r, i) => { r.pa = pa[i]; r.sig = r.pa < .05; });
  const nA = nm(a), test = welch ? 'Welch の t 検定（等分散を仮定しない）' : 'Student の t 検定（等分散を仮定する）';
  let h = `<p class="note">群 = ${nA}（${esc(la[0])}・${esc(la[1])}）、比べた変数 = ${R.length} 個、検定 = ${test}、多重比較の調整 = ${T_ADJ[adj]}。欠測は変数ごとに除外しています（変数によって n が違うことがあります）。</p>`;
  h += '<h4>群ごとの平均と t 検定</h4>' + table(['変数', `${esc(la[0])}<br>n, M (SD)`, `${esc(la[1])}<br>n, M (SD)`, '平均の差', '差の 95%CI', 't', '自由度', 'p 値', `調整済み p<br>（${T_ADJ[adj]}）`, 'Cohen の d', 'd の 95%CI'],
    R.map(r => [esc(r.name), `${r.n1}, ${fmt(r.m1, 2)} (${fmt(r.s1, 2)})`, `${r.n2}, ${fmt(r.m2, 2)} (${fmt(r.s2, 2)})`, fmt(r.T.diff, 2), `[${fmt(r.w.ciL, 2)}, ${fmt(r.w.ciU, 2)}]`, fmt(r.w.t, 2), welch ? fmt(r.w.df, 2) : r.w.df, pcell(r.w.p), adj === 'none' ? '—' : pcell(r.pa), fmt(r.d, 2), `[${fmt(r.dL, 2)}, ${fmt(r.dU, 2)}]`]));
  h += `<p class="note">平均の差 ＝ ${esc(la[0])} − ${esc(la[1])}。d はプールした SD で割った値（.2 小・.5 中・.8 大が目安）、d の 95%CI は正規近似。${adj === 'none' ? '' : `調整済み p は、${R.length} 個の検定をまとめて ${T_ADJ[adj]}で調整したもの（R の p.adjust と同じ）です。`}</p>`;
  h += dForest(R.map(r => ({ name: r.name, d: r.d, dL: r.dL, dU: r.dU, sig: r.sig })), la);
  h += `<details class="mcguide"><summary>等分散の検定と、もう一方の t 検定（参考）</summary>` + table(['変数', '分散比 F', 'p 値', welch ? 'Student の t' : 'Welch の t', '自由度', 'p 値'],
    R.map(r => { const o = welch ? r.T.student : r.T.welch; return [esc(r.name), fmt(r.F.F, 2), pcell(r.F.p), fmt(o.t, 2), welch ? o.df : fmt(o.df, 2), pcell(o.p)]; })) + '<p class="note">Welch の t 検定は、分散が等しくても等しくなくても使えるので、最初から Welch の t 検定を使うのが現在の主流です（等分散の検定で使い分ける「2 段階の手順」は勧められていません）。</p></details>';
  const zs = R.map(r => { const all = [...r.g1, ...r.g2], m = S.mean(all), s = S.sd(all) || 1; return v => (v - m) / s; });
  h += interPlot({ xl: R.map(r => r.name), ll: la, get: (li, xi) => (li ? R[xi].g2 : R[xi].g1).map(zs[xi]), xTitle: '変数', yTitle: 'z 得点（変数ごとに標準化）', lTitle: vn(a) });
  h += `<p class="note">群ごとの平均のプロフィール。単位の違う変数を並べられるように、変数ごとに全体の平均 0・標準偏差 1 にそろえた z 得点で描いています（エラーバーは解析パネルの設定：${{ ci: '95%信頼区間', se: '標準誤差', sd: '標準偏差' }[state.opt.err || 'ci']}）。2 本の線の開きが、ほぼ効果量 d の大きさです。</p>`;
  const sig = R.filter(r => r.sig), raw = R.filter(r => r.w.p < .05 && !r.sig);
  h += interp(
    sig.length ? `${adj === 'none' ? '' : `${T_ADJ[adj]}で調整したあとも、`}${nA}の 2 群で有意な差があった変数は ${sig.map(r => `${esc(r.name)}（${esc(r.d > 0 ? la[0] : la[1])}が高い、d = ${fmt(r.d, 2)}：${dMag(r.d)}差）`).join('、')} です（${R.length} 変数中 ${sig.length} 変数）。` : `${adj === 'none' ? '' : `${T_ADJ[adj]}で調整すると、`}どの変数にも 2 群の有意な差はありませんでした。${NS_NOTE}`,
    raw.length ? `${raw.map(r => esc(r.name)).join('、')}は、調整前の p は .05 未満でしたが、調整すると有意ではなくなりました。多くの変数を同時に検定すると「偶然の有意」が増えるため、調整した p で判断します。` : '',
    R.length > 1 ? `t 検定を ${R.length} 回くり返すと、本当は差がなくても、どれか 1 つが偶然有意になる確率は最大で ${fmt((1 - .95 ** R.length) * 100, 0)}% になります。そのため、p 値を${adj === 'none' ? '調整するのが原則です（解析パネルで Holm 法などを選べます）' : `${T_ADJ[adj]}で調整しています。Holm 法は Bonferroni 法と同じく安全で、検出力が常にそれ以上の方法です`}。` : '',
    '変数どうしに相関があり、「群によって変数のまとまり全体が違うか」をまず確かめたいときは、多変量分散分析（Hotelling の T²）を先に行う方法もあります（このタブの「多変量分散分析」で、2 群でも計算できます）。');
  h += apa('論文記載例', `${nA}による差を、${welch ? 'Welch の' : ''} <i>t</i> 検定で変数ごとに検討した${adj === 'none' ? '' : `（p 値は ${T_ADJ[adj]}で調整した）`}。` + R.map(r => `${esc(r.name)}は ${esc(la[0])}（<i>M</i> = ${fmt(r.m1, 2)}, <i>SD</i> = ${fmt(r.s1, 2)}）と ${esc(la[1])}（<i>M</i> = ${fmt(r.m2, 2)}, <i>SD</i> = ${fmt(r.s2, 2)}）の差が${r.sig ? '有意であった' : '有意ではなかった'}（<i>t</i>(${welch ? fmt(r.w.df, 2) : r.w.df}) = ${fmt(r.w.t, 2)}, ${apaP(adj === 'none' ? r.w.p : r.pa)}, <i>d</i> = ${fmt(r.d, 2)}）`).join('。') + '。');
  return { title: `複数の変数の t 検定（${vn(a)}別、${R.length} 変数）`, html: h };
};

// ---- 多変量分散分析 ----
ANALYSES.db.manova = function () {
  const a = needRole('a', '要因A（群）'), js = mvVars(a); need(js.length >= 2, '右のリストに、目的変数（数値の列）を 2 つ以上入れてください。');
  const A = dbCol(a), Ys = js.map(j => dbCol(j).map(toNum)), ok = A.map((g, i) => g !== '' && Ys.every(Y => isFinite(Y[i]))), la = levelsOf(A.filter((_, i) => ok[i]));
  need(la.length >= 2 && la.length <= 12, '要因Aは 2〜12 区分の列を選んでください。');
  const G = la.map(l => A.map((g, i) => i).filter(i => ok[i] && A[i] === l).map(i => Ys.map(Y => Y[i]))); need(G.every(g => g.length >= 2), 'どの群にも 2 人以上が必要です。');
  const p = js.length, X = manovaCalc(G); need(X.dfe >= p, `人数が足りません（全体の人数 − 群の数 が、目的変数の数 ${p} 以上必要です）。`);
  const names = js.map(j => vn(j)), nA = nm(a), drop = ok.filter(v => !v).length, pick = state.opt.mvTest || 'pillai', ti = { pillai: 0, wilks: 1, hl: 2, roy: 3 }[pick], T0 = X.tests[ti];
  let h = `<p class="note">要因 = ${nA}（${la.map(esc).join('・')}）、目的変数 = ${names.map(esc).join('・')}（${p} 個）、n = ${X.N}${drop ? `（どれかの変数が欠測の ${drop} 行を除外）` : ''}。</p>`;
  h += '<h4>群ごとの平均 (SD)</h4>' + table(['目的変数', ...la.map((l, i) => `${esc(l)}<br>(n = ${G[i].length})`), '全体'], js.map((_, v) => [esc(names[v]), ...G.map(g => `${fmt(S.mean(g.map(x => x[v])), 2)} (${fmt(S.sd(g.map(x => x[v])), 2)})`), `${fmt(X.mAll[v], 2)} (${fmt(S.sd(G.flat().map(x => x[v])), 2)})`]));
  if (X.box) h += '<h4>前提の確認：分散共分散行列の等質性（Box の M 検定）</h4>' + table(['Box の M', 'χ²', '自由度', 'p 値'], [[fmt(X.box.M, 2), fmt(X.box.chi, 2), X.box.df, pcell(X.box.p)]]) + '<p class="note">Box の M 検定はとても敏感なので、p < .001 のときだけ問題にするのが一般的です。そのときは、違反に頑健な Pillai のトレースで判断します。</p>';
  else h += '<p class="note">人数が目的変数の数以下の群があるため、Box の M 検定は計算できません。</p>';
  h += '<h4>多変量検定</h4>' + table(['検定', '値', '近似 F', '仮説の自由度', '誤差の自由度', 'p 値', '偏 η²'], X.tests.map((t, i) => [`${i === ti ? '<b>' : ''}${t.name}${i === ti ? '</b>' : ''}`, fmt(t.stat, 3), fmt(t.F, 2) + (t.upper ? '<sup>a</sup>' : ''), fmt(t.df1, 0), fmt(t.df2, 2).replace(/\.00$/, ''), pcell(t.p), fmt(t.eta, 3)]));
  h += `<p class="note">F は近似値で、R の summary.manova・SPSS の GLM と同じ計算です。<sup>a</sup> Roy の最大根の F は上限なので、p は小さめに出ます。${la.length === 2 ? '2 群のときは 4 つの検定がすべて同じ結果になり、Hotelling の T² 検定と同じです。' : ''}太字が解析パネルで選んだ検定（ふつうは Pillai のトレース。Wilks のラムダも広く使われます）。</p>`;
  // 単変量の分散分析（フォローアップ）
  const U = js.map((_, v) => { const g = G.map(gr => gr.map(x => x[v])), P = mvPairs(g), L = S.levene(g); return { g, P, L, A: P.A }; });
  const pu = S.padjust(U.map(u => u.A.p), 'holm');
  h += '<h4>目的変数ごとの分散分析（フォローアップ）</h4>' + table(['目的変数', '平方和', '自由度', 'F', 'p 値', 'Holm 調整 p', '偏 η²', 'Levene 検定 p'],
    U.map((u, v) => [esc(names[v]), fmt(u.A.ssb), `${u.A.dfb}, ${u.A.dfw}`, fmt(u.A.F, 2), pcell(u.A.p), pcell(pu[v]), fmt(u.A.ssb / (u.A.ssb + u.A.ssw), 3), pcell(u.L.p)]));
  h += `<p class="note">多変量検定が有意なときに、どの変数で群の差があるかを見るための分散分析です。${p} 個の検定をくり返すので、Holm 法で調整した p（または Bonferroni の基準 α = .05 / ${p} = ${fmt(.05 / p, 4)}）で判断します。Levene 検定は中央値を使う版（Brown-Forsythe）です。</p>`;
  // 事後検定
  if (la.length >= 3) {
    const lab = U[0].P.MCA.label, note = U[0].P.MCA.note, games = U[0].P.MCA.method === 'games';
    h += `<h4>事後検定：群の対比較（${lab}）</h4>` + (note ? `<p class="note">${note}</p>` : '') + table(['目的変数', '組', '平均の差', 't', '自由度', `調整済み p（${lab}）`],
      U.flatMap((u, v) => u.P.mcl.map((r, q) => [r, q]).filter(([, q]) => u.P.MCA.keep[q]).map(([r, q], z) => [z ? '' : `<b>${esc(names[v])}</b>${pu[v] < .05 ? '' : ' <small>（分散分析は n.s.）</small>'}`, `${esc(la[r.i])} − ${esc(la[r.j])}`, fmt(r.diff, 2), fmt(games ? r.tGH : r.t, 2), games ? fmt(r.dfGH, 2) : r.df, pcell(u.P.MCA.p[q])])));
    h += `<p class="note">目的変数ごとに、解析パネルで選んだ多重比較の方法（${MC[state.opt.mc || 'tukey']}）で調整しています。分散分析（Holm 調整）が有意でない変数の対比較は、参考として読みます。分散が群で大きく違う（Levene 検定が有意な）変数があれば、Games-Howell 法を選んでください。</p>`;
  } else h += '<p class="note">2 群なので、事後検定は必要ありません（目的変数ごとの分散分析が、そのまま 2 群の比較です）。</p>';
  // 判別関数
  if (X.disc.length) {
    h += '<h4>判別関数（群の違いを最もよく表す変数の組み合わせ）</h4>' + table(['関数', '固有値', '寄与率', '正準相関'], X.disc.map((d, r) => [r + 1, fmt(d.eig, 3), fmt(d.pct, 1) + '%', fmt(d.rc, 3)]))
      + table(['目的変数', ...X.disc.map((_, r) => `関数 ${r + 1}`)], js.map((_, v) => [esc(names[v]), ...X.disc.map(d => fmt(d.std[v], 3))]))
      + '<p class="note">下の表は標準化判別係数（群内の標準偏差をそろえた重み）。絶対値の大きい変数ほど、その関数で群を分けるのに大きく寄与しています。符号の向きは任意です（R の MASS::lda の係数 × 群内 SD と同じ）。</p>';
  }
  const zsd = js.map((_, v) => S.sd(G.flat().map(x => x[v])) || 1);
  h += interPlot({ xl: names, ll: la, get: (li, xi) => G[li].map(x => (x[xi] - X.mAll[xi]) / zsd[xi]), xTitle: '目的変数', yTitle: 'z 得点（変数ごとに標準化）', lTitle: vn(a) });
  h += '<p class="note">群ごとの平均のプロフィール。単位の違う変数を並べられるように、変数ごとに全体の平均 0・標準偏差 1 にそろえた z 得点で描いています。線が離れている変数ほど、群の差が大きい変数です。</p>';
  const sigU = U.map((u, v) => v).filter(v => pu[v] < .05), boxBad = X.box && X.box.p < .001;
  h += interp(
    `多変量分散分析は、複数の目的変数を「ひとまとまり」として、群の間で平均のパターンが違うかを 1 回の検定で調べます。変数ごとに分散分析をくり返すより偶然の有意が増えにくく、変数どうしの相関も考慮できます。`,
    sigW(T0.p, `${T0.name}で、${nA}の多変量効果は有意です（${T0.name.replace(/の.*/, '')} = ${fmt(T0.stat, 3)}, F(${fmt(T0.df1, 0)}, ${fmt(T0.df2, 2).replace(/\.00$/, '')}) = ${fmt(T0.F, 2)}, ${pTxt(T0.p)}、偏 η² = ${fmt(T0.eta, 2)}）。${names.length} つの変数のどこかで、群の間に違いがあるといえます。`, `${T0.name}で、${nA}の多変量効果は有意ではありません（${pTxt(T0.p)}）。目的変数のまとまりとして、群の間に違いがあるとはいえません。この場合、変数ごとの分散分析や事後検定は、参考程度にとどめます。${NS_NOTE}`),
    T0.p < .05 ? (sigU.length ? `変数ごとの分散分析（Holm 調整）で有意だったのは、${sigU.map(v => `${esc(names[v])}（${pTxt(pu[v])}、偏 η² = ${fmt(U[v].A.ssb / (U[v].A.ssb + U[v].A.ssw), 2)}）`).join('、')} です。${la.length >= 3 ? '事後検定の表で、どの群とどの群の間に差があるかを確かめます。' : ''}` : '変数ごとの分散分析（Holm 調整）では、どれも単独では有意になりませんでした。群の違いは、1 つの変数ではなく変数の組み合わせ（判別関数の表を参照）に表れていると考えられます。') : '',
    boxBad ? `Box の M 検定が p < .001 で、群によって分散共分散行列が違う可能性があります。違反に頑健な Pillai のトレースで判断し、群の人数をそろえていない場合は特に注意してください。` : (X.box ? `Box の M 検定は ${pTxt(X.box.p)} で、分散共分散行列の等質性に大きな問題はありません。` : ''));
  h += apa('論文記載例', `${names.map(esc).join('・')}を目的変数、${nA}を要因とする多変量分散分析を行った結果、${nA}の効果は${T0.p < .05 ? '有意であった' : '有意ではなかった'}（${T0.name.replace(/の.*/, '')} = ${fmt(T0.stat, 2)}, <i>F</i>(${fmt(T0.df1, 0)}, ${fmt(T0.df2, 2).replace(/\.00$/, '')}) = ${fmt(T0.F, 2)}, ${apaP(T0.p)}, 偏 η² = ${fmt(T0.eta, 2)}）。` + (T0.p < .05 ? `目的変数ごとの分散分析（Holm 法で調整）では、${U.map((u, v) => `${esc(names[v])}（<i>F</i>(${u.A.dfb}, ${u.A.dfw}) = ${fmt(u.A.F, 2)}, ${apaP(pu[v])}）`).join('、')}であった。` : ''));
  return { title: `多変量分散分析（${vn(a)}別、目的変数 ${p} 個）`, html: h };
};

// ---- R スクリプト ----
function mvRmc(mc) { // ループの中で使う多重比較の 1 行
  const last = state.opt.dunCtl === 'last';
  return { tukey: 'print(TukeyHSD(m1))', games: 'print(rstatix::games_howell_test(long, y ~ group))', scheffe: 'print(emmeans::emmeans(m1, pairwise ~ group, adjust = "scheffe"))', sidak: 'print(emmeans::emmeans(m1, pairwise ~ group, adjust = "sidak"))',
    dunnett: `${last ? 'long$group <- relevel(long$group, ref = tail(levels(long$group), 1)); m1 <- aov(y ~ group, data = long)\n  ' : ''}print(summary(multcomp::glht(m1, linfct = multcomp::mcp(group = "Dunnett"))))  # 対照群 = ${last ? '最後' : '最初'}の水準` }[mc]
    || `print(pairwise.t.test(long$y, long$group, p.adjust.method = "${P_ADJ[mc]}"))  # 誤差平均平方を使う t 検定`;
}
RCODE.db.tmulti = () => {
  const R = state.db.roles, js = mvVars(R.a), D = dbData([R.a, ...js]), la = levelsOf(dbCol(R.a).filter(v => v !== '')), welch = state.opt.tType !== 'student', adj = state.opt.tAdj || 'holm';
  return rHeader('複数の変数の t 検定', []) + D.src + `g <- as.character(d$${dn(R.a)})\nlev <- c(${la.map(RS).join(', ')})\nvars <- c(${js.map(j => RS(state.db.cols[j].name)).join(', ')})\n` +
`res <- do.call(rbind, lapply(vars, function(v) {
  x <- d[[v]][g == lev[1]]; y <- d[[v]][g == lev[2]]; x <- x[!is.na(x)]; y <- y[!is.na(y)]   # 欠測は変数ごとに除外
  tt <- t.test(x, y, var.equal = ${welch ? 'FALSE' : 'TRUE'})
  n1 <- length(x); n2 <- length(y); sp <- sqrt(((n1 - 1) * var(x) + (n2 - 1) * var(y)) / (n1 + n2 - 2))
  dd <- (mean(x) - mean(y)) / sp; se <- sqrt((n1 + n2) / (n1 * n2) + dd^2 / (2 * (n1 + n2)))
  data.frame(変数 = v, n1 = n1, M1 = mean(x), SD1 = sd(x), n2 = n2, M2 = mean(y), SD2 = sd(y), t = unname(tt$statistic), df = unname(tt$parameter),
             p = tt$p.value, d = dd, d_下限 = dd - qnorm(.975) * se, d_上限 = dd + qnorm(.975) * se)
}))
res$p_調整 <- p.adjust(res$p, method = "${adj}")   # ${T_ADJ[adj]}
print(res, digits = 3)
`; };
RCODE.db.manova = () => {
  const R = state.db.roles, js = mvVars(R.a), D = dbData([R.a, ...js]), a = dn(R.a), vs = js.map(dn), la = levelsOf(dbCol(R.a).filter(v => v !== '')), mc = state.opt.mc || 'tukey';
  return rHeader('多変量分散分析', ['car', 'heplots', 'MASS', 'rstatix', 'emmeans', 'multcomp']) + D.src + `d$${a} <- factor(d$${a}, levels = c(${la.map(RS).join(', ')}))\ndd <- na.omit(d[, c(${[R.a, ...js].map(j => RS(state.db.cols[j].name)).join(', ')})])   # どれかが欠測の行を除く\nvars <- c(${js.map(j => RS(state.db.cols[j].name)).join(', ')})\n\n` +
`m <- manova(cbind(${vs.join(', ')}) ~ ${a}, data = dd)
for (tst in c("Pillai", "Wilks", "Hotelling-Lawley", "Roy")) print(summary(m, test = tst))   # 多変量検定
summary.aov(m)                                              # 目的変数ごとの分散分析
p.adjust(sapply(summary.aov(m), function(x) x[["Pr(>F)"]][1]), "holm")   # その p 値の Holm 調整
heplots::boxM(dd[, vars], dd$${a})                          # Box の M 検定
for (v in vars) print(car::leveneTest(dd[[v]] ~ dd$${a}, center = median))
ld <- MASS::lda(dd[, vars], grouping = dd$${a})
Sw <- sqrt(diag(Reduce("+", lapply(split(dd[, vars], dd$${a}), function(x) cov(x) * (nrow(x) - 1))) / (nrow(dd) - nlevels(dd$${a}))))
ld$scaling * Sw                                             # 標準化判別係数（符号の向きは任意）
` + (la.length >= 3 ? `\n# 事後検定（目的変数ごと、${MC[mc]}）\nfor (v in vars) {\n  cat("\\n==", v, "==\\n")\n  long <- data.frame(y = dd[[v]], group = dd$${a})\n  m1 <- aov(y ~ group, data = long)\n  ${mvRmc(mc)}\n}\n` : '');
};

// ===== 判別分析（線形判別分析：正準判別関数・分類関数・分類表・1 つ抜き交差検証） =====
// 数値は R の MASS::lda（prior を指定、CV = TRUE）と照合
function ldaCalc(G, prior) { // G: 群ごとの [人][変数]、prior: 'equal' | 'prop'
  const X = manovaCalc(G), p = X.p, k = X.k, N = X.N, dfe = X.dfe, ng = G.map(g => g.length);
  const pri = prior === 'prop' ? ng.map(n => n / N) : ng.map(() => 1 / k), lpri = pri.map(Math.log);
  const Sp = X.E.map(r => r.map(v => v / dfe)), Lp = MV.chol(Sp); need(Lp, '群内の分散共分散行列が特異です。変数を見直してください。');
  const Li = MV.linvL(Lp), Spi = MV.mul(MV.tr(Li), Li);
  const mv = (A, x) => A.map(r => r.reduce((s, v, j) => s + v * x[j], 0)), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
  // 分類関数（Fisher の線形分類関数）
  const cls = X.mG.map((m, g) => { const b = mv(Spi, m); return { b, a: -.5 * dot(m, b) + lpri[g] }; });
  const post = (sc) => { const mx = Math.max(...sc), e = sc.map(v => Math.exp(v - mx)), s = S.sum(e); return e.map(v => v / s); };
  const cases = []; G.forEach((g, gi) => g.forEach(x => cases.push({ g: gi, x })));
  cases.forEach(c => { c.post = post(cls.map(f => dot(f.b, c.x) + f.a)); c.pred = c.post.indexOf(Math.max(...c.post)); });
  // 1 つ抜き交差検証（その人を除いた平均と群内分散で分類。Sherman-Morrison で逆行列を更新）
  const Ei = Spi.map(r => r.map(v => v / dfe));
  cases.forEach(c => { const g = c.g, n = ng[g]; if (n < 2) { c.cv = null; return; }
    const d = c.x.map((v, j) => v - X.mG[g][j]), cc = n / (n - 1), Eid = mv(Ei, d), den = 1 - cc * dot(d, Eid);
    if (!(den > 1e-10)) { c.cv = null; return; }
    const Ei2 = Ei.map((r, a) => r.map((v, b) => v + cc * Eid[a] * Eid[b] / den)), S2i = Ei2.map(r => r.map(v => v * (dfe - 1)));
    const means = X.mG.map((m, h) => h === g ? m.map((v, j) => (n * v - c.x[j]) / (n - 1)) : m);
    const sc = means.map((m, h) => { const b = mv(S2i, m); return dot(b, c.x) - .5 * dot(m, b) + lpri[h]; }); c.cvPost = post(sc); c.cv = c.cvPost.indexOf(Math.max(...c.cvPost)); });
  // 正準判別関数
  const s = X.disc.length, disc = X.disc.map(d => ({ ...d, c0: -dot(d.raw, X.mAll) }));
  const wilks = disc.map((_, r) => { const L = X.eig.slice(r, s).reduce((z, l) => z / (1 + l), 1), chi = -(N - 1 - (p + k) / 2) * Math.log(L), df = (p - r) * (k - r - 1); return { L, chi, df, p: S.pchiU(chi, df) }; });
  const Rw = Sp.map((r, a) => r.map((v, b) => v / Math.sqrt(Sp[a][a] * Sp[b][b])));
  const struct = Rw.map(r => disc.map(d => dot(r, d.std)));
  cases.forEach(c => c.f = disc.map(d => dot(d.raw, c.x) + d.c0));
  const cent = X.mG.map(m => disc.map(d => dot(d.raw, m) + d.c0));
  const uni = Array.from({ length: p }, (_, a) => { const g = G.map(gr => gr.map(x => x[a])), A = S.anova1(g); return { L: A.ssw / (A.ssw + A.ssb), F: A.F, df1: A.dfb, df2: A.dfw, p: A.p }; });
  const tab = (key) => { const T = G.map(() => new Array(k).fill(0)); let ok = 0, n = 0; cases.forEach(c => { if (c[key] == null) return; T[c.g][c[key]]++; n++; if (c[key] === c.g) ok++; }); return { T, ok, n, acc: ok / n }; };
  return { X, p, k, N, ng, pri, cls, cases, disc, wilks, struct, cent, uni, re: tab('pred'), cv: tab('cv') };
}
function ldaPlot(L, la) {
  const W = 560, H = 380, M = { l: 52, r: 16, t: 20, b: 46 }, two = L.disc.length >= 2;
  const xs = L.cases.map(c => c.f[0]), ys = two ? L.cases.map(c => c.f[1]) : null;
  const xt = niceTicks(Math.min(...xs), Math.max(...xs), 6), fx = v => M.l + (v - xt[0]) / (xt[xt.length - 1] - xt[0]) * (W - M.l - M.r);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="${W}" style="max-width:100%;font-family:var(--f-num);font-size:11.5px" role="img" aria-label="判別得点の図">`;
  xt.forEach(v => s += `<line x1="${fx(v)}" x2="${fx(v)}" y1="${M.t}" y2="${H - M.b}" stroke="var(--line)"/><text x="${fx(v)}" y="${H - M.b + 15}" text-anchor="middle" fill="var(--muted)">${fmt(v, 1)}</text>`);
  if (two) {
    const yt = niceTicks(Math.min(...ys), Math.max(...ys), 6), fy = v => H - M.b - (v - yt[0]) / (yt[yt.length - 1] - yt[0]) * (H - M.t - M.b);
    yt.forEach(v => s += `<line x1="${M.l}" x2="${W - M.r}" y1="${fy(v)}" y2="${fy(v)}" stroke="var(--line)"/><text x="${M.l - 6}" y="${fy(v) + 4}" text-anchor="end" fill="var(--muted)">${fmt(v, 1)}</text>`);
    L.cases.forEach(c => s += `<circle cx="${fx(c.f[0])}" cy="${fy(c.f[1])}" r="3.6" fill="${GC[c.g % 6]}" fill-opacity=".55"${c.pred !== c.g ? ' stroke="var(--fg)" stroke-width=".8"' : ''}/>`);
    L.cent.forEach((m, g) => s += `<rect x="${fx(m[0]) - 7}" y="${fy(m[1]) - 7}" width="14" height="14" fill="${GC[g % 6]}" stroke="var(--fg)" stroke-width="1.5"/>`);
    s += `<text x="14" y="${(M.t + H - M.b) / 2}" transform="rotate(-90 14 ${(M.t + H - M.b) / 2})" text-anchor="middle" fill="var(--fg)">判別関数 2</text>`;
  } else {
    const yy = g => M.t + 30 + g * ((H - M.t - M.b - 40) / Math.max(1, L.k - 1));
    L.cases.forEach((c, i) => s += `<circle cx="${fx(c.f[0])}" cy="${yy(c.g) + ((i * 37) % 23 - 11)}" r="3.6" fill="${GC[c.g % 6]}" fill-opacity=".55"${c.pred !== c.g ? ' stroke="var(--fg)" stroke-width=".8"' : ''}/>`);
    L.cent.forEach((m, g) => s += `<line x1="${fx(m[0])}" x2="${fx(m[0])}" y1="${yy(g) - 18}" y2="${yy(g) + 18}" stroke="var(--fg)" stroke-width="2.5"/>`);
  }
  s += `<text x="${(M.l + W - M.r) / 2}" y="${H - 10}" text-anchor="middle" fill="var(--fg)">判別関数 1</text></svg>`;
  const lg = la.map((l, g) => `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:12px"><svg width="12" height="12"><circle cx="6" cy="6" r="5" fill="${GC[g % 6]}"/></svg>${esc(l)}</span>`).join('');
  return `<div class="figrow"><div>${s}<div class="note" style="margin-top:2px">${lg}<br>${two ? '■ は群の重心（平均）。' : '縦線は群の重心。'}黒い縁取りの点は、判別関数で別の群に分類された人です。</div></div></div>`;
}
ANALYSES.db.lda = function () {
  const a = needRole('a', '要因A（群）'), js = mvVars(a); need(js.length >= 1, '右のリストに、判別に使う変数（数値の列）を入れてください。');
  const A = dbCol(a), Ys = js.map(j => dbCol(j).map(toNum)), ok = A.map((g, i) => g !== '' && Ys.every(Y => isFinite(Y[i]))), la = levelsOf(A.filter((_, i) => ok[i]));
  need(la.length >= 2 && la.length <= 12, '要因Aは 2〜12 区分の列を選んでください。');
  const G = la.map(l => A.map((_, i) => i).filter(i => ok[i] && A[i] === l).map(i => Ys.map(Y => Y[i]))); need(G.every(g => g.length >= 2), 'どの群にも 2 人以上が必要です。');
  const p = js.length; need(G.flat().length - la.length >= p + 1, `人数が足りません（全体の人数 − 群の数 が、変数の数 ${p} より多い必要があります）。`);
  const prior = state.opt.ldaPrior === 'prop' ? 'prop' : 'equal', L = ldaCalc(G, prior), X = L.X, names = js.map(j => vn(j)), nA = nm(a), drop = ok.filter(v => !v).length, k = la.length;
  let h = `<p class="note">群 = ${nA}（${la.map(esc).join('・')}）、判別に使う変数 = ${names.map(esc).join('・')}（${p} 個）、n = ${L.N}${drop ? `（どれかが欠測の ${drop} 行を除外）` : ''}、事前確率 = ${prior === 'prop' ? '群の人数に比例' : 'すべての群で等しい'}。</p>`;
  h += '<h4>群ごとの平均 (SD) と、変数ごとの群の差</h4>' + table(['変数', ...la.map((l, i) => `${esc(l)}<br>(n = ${L.ng[i]})`), 'Wilks の Λ', 'F', '自由度', 'p 値'],
    js.map((_, v) => [esc(names[v]), ...G.map(g => `${fmt(S.mean(g.map(x => x[v])), 2)} (${fmt(S.sd(g.map(x => x[v])), 2)})`), fmt(L.uni[v].L, 3), fmt(L.uni[v].F, 2), `${L.uni[v].df1}, ${L.uni[v].df2}`, pcell(L.uni[v].p)]));
  h += '<p class="note">Wilks の Λ ＝ 群内平方和 ÷ 全体の平方和。小さいほど、その変数だけで群がよく分かれます（F は一元配置分散分析と同じ）。</p>';
  if (X.box) h += '<h4>前提の確認：分散共分散行列の等質性（Box の M 検定）</h4>' + table(['Box の M', 'χ²', '自由度', 'p 値'], [[fmt(X.box.M, 2), fmt(X.box.chi, 2), X.box.df, pcell(X.box.p)]]) + '<p class="note">線形判別分析は、どの群も分散共分散行列が等しいと仮定します。Box の M 検定はとても敏感なので、p < .001 のときに注意します。</p>';
  h += '<h4>正準判別関数</h4>' + table(['関数', '固有値', '寄与率', '累積', '正準相関', 'Wilks の Λ', 'χ²', '自由度', 'p 値'],
    L.disc.map((d, r) => [r + 1, fmt(d.eig, 3), fmt(d.pct, 1) + '%', fmt(L.disc.slice(0, r + 1).reduce((z, e) => z + e.pct, 0), 1) + '%', fmt(d.rc, 3), fmt(L.wilks[r].L, 3), fmt(L.wilks[r].chi, 2), L.wilks[r].df, pcell(L.wilks[r].p)]));
  h += `<p class="note">関数の数は「群の数 − 1」と「変数の数」の小さいほう（${L.disc.length} 個）。Wilks の Λ の行は「この関数から後ろの関数がすべて 0 か」の検定（Bartlett の χ² 近似、SPSS と同じ）です。</p>`;
  h += '<h4>判別関数の係数と構造行列</h4>' + table(['変数', ...L.disc.map((_, r) => `標準化係数<br>関数 ${r + 1}`), ...L.disc.map((_, r) => `構造行列<br>関数 ${r + 1}`), ...L.disc.map((_, r) => `非標準化係数<br>関数 ${r + 1}`)],
    [...js.map((_, v) => [esc(names[v]), ...L.disc.map(d => fmt(d.std[v], 3)), ...L.struct[v].map(x => fmt(x, 3)), ...L.disc.map(d => fmt(d.raw[v], 4))]), ['（定数）', ...L.disc.map(() => ''), ...L.disc.map(() => ''), ...L.disc.map(d => fmt(d.c0, 4))]]);
  h += '<p class="note">標準化係数：群内の標準偏差をそろえた重み（ほかの変数を一定にしたときの寄与）。構造行列：変数と判別得点の群内相関（関数の「意味」を読むときはこちらが安定。.30 以上が目安）。非標準化係数と定数で、1 人ひとりの判別得点（全体の平均 0、群内の分散 1）が計算できます。符号の向きは任意です。</p>';
  h += '<h4>群の重心（判別得点の平均）</h4>' + table([vn(a), ...L.disc.map((_, r) => `関数 ${r + 1}`)], la.map((l, g) => [esc(l), ...L.cent[g].map(v => fmt(v, 3))]));
  h += ldaPlot(L, la);
  h += '<h4>分類関数の係数（Fisher の線形分類関数）</h4>' + table(['変数', ...la.map(esc)], [...js.map((_, v) => [esc(names[v]), ...L.cls.map(c => fmt(c.b[v], 4))]), ['（定数）', ...L.cls.map(c => fmt(c.a, 4))]]);
  h += `<p class="note">それぞれの群の式に値を入れて、いちばん大きくなった群に分類します（定数に事前確率の対数を含む）。新しい人の分類にも使えます。</p>`;
  const ctab = (R, lab) => table([`実際の群 ＼ 予測`, ...la.map(esc), '計', '正答率'], [...la.map((l, g) => { const n = S.sum(R.T[g]); return [esc(l), ...R.T[g].map((c, h2) => h2 === g ? `<b>${c}</b>` : c), n, fmt(n ? R.T[g][g] / n * 100 : NaN, 1) + '%']; }), ['全体', ...la.map((_, h2) => S.sum(R.T.map(r => r[h2]))), R.n, `<b>${fmt(R.acc * 100, 1)}%</b>`]]);
  h += '<h4>分類結果</h4><p class="note">元のデータ（判別関数を作ったデータでそのまま分類）</p>' + ctab(L.re) + '<p class="note">1 つ抜き交差検証（その人を除いて作った判別関数で分類。新しいデータでの正答率の目安）</p>' + ctab(L.cv);
  const pc = S.sum(L.ng.map(n => (n / L.N) ** 2)), mc = Math.max(...L.ng) / L.N, Q = (L.N - L.re.ok * k) ** 2 / (L.N * (k - 1)), Qp = S.pchiU(Q, 1);
  h += table(['指標', '値'], [['正答率（元のデータ）', fmt(L.re.acc * 100, 1) + '%'], ['正答率（交差検証）', fmt(L.cv.acc * 100, 1) + '%'], ['偶然の正答率（比例的偶然基準 Σp²）', fmt(pc * 100, 1) + '%'], ['いちばん多い群に全員を分類したとき', fmt(mc * 100, 1) + '%'], ["Press の Q（偶然より正答率が高いか）", `${fmt(Q, 2)}（χ²(1)、${pTxt(Qp)}）`]]);
  h += '<p class="note">正答率は、偶然の正答率の 1.25 倍以上あると実用的といわれます（Hair et al.）。元のデータの正答率は高めに出るので、交差検証の正答率で判断します。</p>';
  const sig = L.wilks.filter(w => w.p < .05).length, top = L.disc.length ? js.map((_, v) => v).sort((u, v) => Math.abs(L.struct[v][0]) - Math.abs(L.struct[u][0])) : [];
  h += interp(
    '判別分析は、群（ここでは ' + nA + '）を、いくつかの変数の重みつきの合計（判別関数）でできるだけよく見分けるための方法です。多変量分散分析を「逆向き」に使うもので、判別関数自体は多変量分散分析の判別関数と同じです。',
    L.disc.length ? `${L.disc.length} 個の判別関数のうち、有意なのは ${sig} 個です。関数 1 は群の違いの ${fmt(L.disc[0].pct, 1)}% を説明し、正準相関は ${fmt(L.disc[0].rc, 2)} です。構造行列で関数 1 と強く関係していたのは ${top.slice(0, 2).map(v => `${esc(names[v])}（${fmt(L.struct[v][0], 2)}）`).join('、')} です。` : '',
    `元のデータでの正答率は ${fmt(L.re.acc * 100, 1)}%、1 つ抜き交差検証では ${fmt(L.cv.acc * 100, 1)}% でした。偶然の正答率（${fmt(pc * 100, 1)}%）の 1.25 倍（${fmt(pc * 125, 1)}%）を${L.cv.acc >= pc * 1.25 ? '上回っています' : '下回っています'}。`,
    X.box && X.box.p < .001 ? 'Box の M 検定が p < .001 で、群ごとの分散共分散行列が違う可能性があります。群の人数が大きく違う場合は特に、分類の結果を慎重に読んでください（2 次判別分析やロジスティック回帰も選択肢です）。' : '',
    k === 2 ? '2 群の判別は、ロジスティック回帰分析でもできます。判別分析は変数が多変量正規分布に従うことを仮定しますが、ロジスティック回帰はその仮定がいらないので、2 値の説明変数が多いときなどはロジスティック回帰も検討してください。' : '');
  h += apa('論文記載例', `${names.map(esc).join('・')}を説明変数として、${nA}（${la.map(esc).join('・')}）を判別する線形判別分析を行った。` + (L.disc.length ? `第 1 判別関数は有意であり（Wilks の Λ = ${fmt(L.wilks[0].L, 2)}, χ²(${L.wilks[0].df}) = ${fmt(L.wilks[0].chi, 2)}, ${apaP(L.wilks[0].p)}）、正準相関は ${fmt(L.disc[0].rc, 2)} であった。` : '') + `判別の正答率は ${fmt(L.re.acc * 100, 1)}%（1 つ抜き交差検証で ${fmt(L.cv.acc * 100, 1)}%）であり、偶然の正答率 ${fmt(pc * 100, 1)}% を${L.cv.acc > pc ? '上回った' : '上回らなかった'}。`);
  return { title: `判別分析（${vn(a)}、変数 ${p} 個）`, html: h };
};
RCODE.db.lda = () => {
  const R = state.db.roles, js = mvVars(R.a), D = dbData([R.a, ...js]), a = dn(R.a), la = levelsOf(dbCol(R.a).filter(v => v !== '')), k = la.length, prop = state.opt.ldaPrior === 'prop';
  return rHeader('判別分析', ['MASS', 'heplots']) + D.src + `d$${a} <- factor(d$${a}, levels = c(${la.map(RS).join(', ')}))\ndd <- na.omit(d[, c(${[R.a, ...js].map(j => RS(state.db.cols[j].name)).join(', ')})])\nvars <- c(${js.map(j => RS(state.db.cols[j].name)).join(', ')})\n` +
`pri <- ${prop ? `as.vector(table(dd$${a})) / nrow(dd)   # 事前確率：群の人数に比例` : `rep(1 / ${k}, ${k})   # 事前確率：すべての群で等しい`}
heplots::boxM(dd[, vars], dd$${a})                       # Box の M 検定
ld <- MASS::lda(dd[, vars], grouping = dd$${a}, prior = pri)
ld                                                       # 群の平均・非標準化係数（scaling）
ld$svd^2 / sum(ld$svd^2)                                 # 寄与率
sc <- predict(ld)$x                                      # 判別得点
aggregate(sc, list(群 = dd$${a}), mean)                  # 群の重心
Sw <- Reduce("+", lapply(split(dd[, vars], dd$${a}), function(x) cov(x) * (nrow(x) - 1))) / (nrow(dd) - nlevels(dd$${a}))
ld$scaling * sqrt(diag(Sw))                              # 標準化係数
cov2cor(Sw) %*% (ld$scaling * sqrt(diag(Sw)))            # 構造行列（群内相関）
tab <- table(実際 = dd$${a}, 予測 = predict(ld)$class); tab; sum(diag(tab)) / sum(tab)
cv <- MASS::lda(dd[, vars], grouping = dd$${a}, prior = pri, CV = TRUE)   # 1 つ抜き交差検証
tab2 <- table(実際 = dd$${a}, 予測 = cv$class); tab2; sum(diag(tab2)) / sum(tab2)
`; };
