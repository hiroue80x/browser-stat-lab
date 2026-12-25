// ===== テキスト分析ラボ 第2段階：グループの比較とまとまりの計算 =====
Object.assign(TX, (() => {
  // ---- p 値 ----
  function lgam(x) { const c = [76.18009172947146, -86.50532032941677, 24.01409824083091, -1.231739572450155, .1208650973866179e-2, -.5395239384953e-5]; let y = x, s = 1.000000000190015; const t = x + 5.5; c.forEach(k => s += k / ++y); return -(t - (x + .5) * Math.log(t)) + Math.log(2.5066282746310005 * s / x); }
  function chi2p(x, df) { // 上側確率
    if (!(x > 0)) return 1; const a = df / 2; x /= 2; const g = Math.exp(-x + a * Math.log(x) - lgam(a));
    if (x < a + 1) { let s = 1 / a, d = s, n = a; for (let i = 0; i < 2000; i++) { d *= x / ++n; s += d; if (d < s * 1e-16) break; } return Math.max(0, 1 - s * g); }
    let b = x + 1 - a, c = 1e300, d = 1 / b, h = d; for (let i = 1; i < 2000; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < 1e-300) d = 1e-300; c = b + an / c; if (Math.abs(c) < 1e-300) c = 1e-300; d = 1 / d; const e = d * c; h *= e; if (Math.abs(e - 1) < 1e-15) break; } return g * h;
  }
  const LF = [0]; const lf = n => { while (LF.length <= n) LF.push(LF[LF.length - 1] + Math.log(LF.length)); return LF[n]; };
  function fisher(a, b, c, d) { // 2×2 の正確確率（両側）
    const r1 = a + b, r2 = c + d, k = a + c, N = r1 + r2, K = lf(r1) + lf(r2) + lf(k) + lf(N - k) - lf(N), p = x => Math.exp(K - lf(x) - lf(r1 - x) - lf(k - x) - lf(r2 - k + x)), p0 = p(a); let s = 0;
    for (let x = Math.max(0, k - r2); x <= Math.min(k, r1); x++) { const q = p(x); if (q <= p0 * (1 + 1e-7)) s += q; } return Math.min(1, s);
  }
  function holm(p) { const o = p.map((_, i) => i).sort((a, b) => p[a] - p[b]), r = Array(p.length); let m = 0; o.forEach((i, k) => { m = Math.max(m, Math.min(1, (p.length - k) * p[i])); r[i] = m; }); return r; }
  // ---- グループ：values は文書ごとの値（空は除く） ----
  function grouping(values) {
    const v = values.map(x => String(x ?? '').trim()), names = [...new Set(v.filter(Boolean))]; if (names.every(x => isFinite(Number(x)))) names.sort((a, b) => a - b);
    const pos = new Map(names.map((x, i) => [x, i])), of = v.map(x => x ? pos.get(x) : -1), n = names.map((_, g) => of.filter(x => x === g).length); return { names, of, n, N: n.reduce((a, b) => a + b, 0), miss: of.filter(x => x < 0).length };
  }
  function crossTab(corpus, G) { // 語 × グループ：doc 文書数、tf 出現回数
    const T = corpus.words.map(() => ({ doc: Array(G.names.length).fill(0), tf: Array(G.names.length).fill(0) }));
    corpus.docs.forEach((ts, d) => { const g = G.of[d]; if (g < 0) return; const s = new Set(); ts.forEach(t => { if (t.w < 0) return; T[t.w].tf[g]++; if (!s.has(t.w)) { s.add(t.w); T[t.w].doc[g]++; } }); }); return T;
  }
  function testRow(r, n, N) { // r.doc：グループごとの該当数、n：グループの件数。χ²・V・p を r に書き込む
    const df = r.doc.reduce((a, b) => a + b, 0); let x2 = 0, low = 0; r.doc.forEach((a, g) => [[a, n[g] * df / N], [n[g] - a, n[g] * (N - df) / N]].forEach(([o, e]) => { if (e > 0) x2 += (o - e) ** 2 / e; if (e < 5) low++; }));
    r.x2 = x2; r.low = low > 0; r.v = Math.sqrt(x2 / N); r.p = df === N || !df ? 1 : n.length === 2 ? fisher(r.doc[0], n[0] - r.doc[0], r.doc[1], n[1] - r.doc[1]) : chi2p(x2, n.length - 1); return r;
  }
  // ---- 特徴語：グループと語の Jaccard 係数。差の検定は文書数で行う（2 群は Fisher、3 群以上は χ²、p は Holm 法で調整） ----
  function features(corpus, G, minTf) {
    const X = crossTab(corpus, G), sum = a => a.reduce((x, y) => x + y, 0);
    const rows = corpus.words.map((o, i) => ({ i, doc: X[i].doc, tf: X[i].tf, df: sum(X[i].doc), n: sum(X[i].tf) })).filter(r => r.n >= minTf && r.df > 0);
    rows.forEach(r => {
      r.j = r.doc.map((a, g) => a / (G.n[g] + r.df - a)); r.over = r.doc.map((a, g) => a / G.n[g] > r.df / G.N + 1e-12);
      testRow(r, G.n, G.N);
    });
    holm(rows.map(r => r.p)).forEach((p, i) => rows[i].pa = p);
    const top = G.names.map((_, g) => rows.filter(r => r.over[g]).sort((a, b) => b.j[g] - a.j[g] || b.doc[g] - a.doc[g] || a.i - b.i)); return { rows, top };
  }
  // ---- 対称行列の固有値（Jacobi 法） ----
  function eigen(A) {
    const n = A.length, a = A.map(r => [...r]), V = A.map((_, i) => A.map((_, j) => +(i === j)));
    for (let sw = 0; sw < 100; sw++) {
      let off = 0, tot = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { tot += a[i][j] ** 2; if (i !== j) off += a[i][j] ** 2; } if (off <= tot * 1e-26) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) { if (Math.abs(a[p][q]) < 1e-300) continue; const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = (th >= 0 ? 1 : -1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c; for (let k = 0; k < n; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; } for (let k = 0; k < n; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; } for (let k = 0; k < n; k++) { const x = V[k][p], y = V[k][q]; V[k][p] = c * x - s * y; V[k][q] = s * x + c * y; } }
    }
    const o = a.map((_, i) => i).sort((i, j) => a[j][j] - a[i][i]); return { val: o.map(i => a[i][i]), vec: o.map(i => V.map(r => r[i])) };
  }
  // ---- 対応分析：語 × グループの表（行列とも主座標） ----
  function corresp(M) {
    const R = M.length, C = M[0].length, r = M.map(x => x.reduce((a, b) => a + b, 0)), c = M[0].map((_, j) => M.reduce((s, x) => s + x[j], 0)), N = r.reduce((a, b) => a + b, 0);
    const S = M.map((x, i) => x.map((v, j) => (v / N - r[i] * c[j] / N / N) / Math.sqrt(r[i] * c[j] / N / N))), A = c.map((_, j) => c.map((_, k) => S.reduce((s, x) => s + x[j] * x[k], 0))), { val, vec } = eigen(A), K = Math.min(R, C) - 1, tot = val.reduce((s, v) => s + Math.max(v, 0), 0), dims = [];
    for (let k = 0; k < K; k++) { const sv = Math.sqrt(Math.max(val[k], 0)); if (sv < 1e-9) break; const v = vec[k]; let u = S.map(x => x.reduce((s, y, j) => s + y * v[j], 0) / sv); const m = u.reduce((b, x, i) => Math.abs(x) > Math.abs(u[b]) + 1e-12 ? i : b, 0), f = u[m] < 0 ? -1 : 1; dims.push({ sv, inertia: sv * sv, pct: sv * sv / tot, row: u.map((x, i) => f * x * sv / Math.sqrt(r[i] / N)), col: v.map((x, j) => f * x * sv / Math.sqrt(c[j] / N)) }); }
    return { dims, tot, N, chi2: tot * N, df: (R - 1) * (C - 1) };
  }
  function caPick(corpus, G, minTf, top, val) { // グループによる差（χ²）が大きい語から選ぶ
    const X = crossTab(corpus, G), rows = corpus.words.map((o, i) => ({ i, x: X[i][val] })).filter(r => X[r.i].tf.reduce((a, b) => a + b, 0) >= minTf), c = G.names.map((_, g) => rows.reduce((s, r) => s + r.x[g], 0)), N = c.reduce((a, b) => a + b, 0);
    rows.forEach(r => { const n = r.x.reduce((a, b) => a + b, 0); r.n = n; r.c = r.x.reduce((s, o, g) => { const e = n * c[g] / N; return s + (e ? (o - e) ** 2 / e : 0); }, 0); }); return rows.sort((a, b) => b.c - a.c || b.n - a.n || a.i - b.i).slice(0, top);
  }
  // ---- 語どうしの距離（1 − Jaccard 係数） ----
  function distance(U, ids) { const n = ids.length, D = ids.map((_, i) => ids.map((_, j) => +(i !== j))), p = new Map(ids.map((w, i) => [w, i])); cooc(U, ids).E.forEach(e => { const i = p.get(e.a), j = p.get(e.b); D[i][j] = D[j][i] = 1 - e.v; }); return D; }
  const cooc = TX.cooc;
  // ---- 階層的クラスター分析（Lance–Williams 法）：ward は R の ward.D2 と同じ ----
  function hclust(D0, method = 'ward') {
    const n = D0.length, w = method === 'ward', D = D0.map(r => r.map(v => w ? v * v : v)), act = D.map((_, i) => i), id = act.map(i => -i - 1), sz = act.map(() => 1), merge = [], height = [];
    let live = [...act];
    for (let s = 0; s < n - 1; s++) {
      let b = Infinity, p = 0, q = 0; for (let x = 0; x < live.length; x++) for (let y = x + 1; y < live.length; y++) if (D[live[x]][live[y]] < b - 1e-12) { b = D[live[x]][live[y]]; p = live[x]; q = live[y]; }
      merge.push([id[p], id[q]]); height.push(w ? Math.sqrt(b) : b);
      live = live.filter(x => x !== q); live.forEach(k => { if (k === p) return; const a = D[k][p], c = D[k][q]; D[k][p] = D[p][k] = w ? ((sz[p] + sz[k]) * a + (sz[q] + sz[k]) * c - sz[k] * b) / (sz[p] + sz[q] + sz[k]) : method === 'average' ? (sz[p] * a + sz[q] * c) / (sz[p] + sz[q]) : Math.max(a, c); });
      sz[p] += sz[q]; id[p] = s + 1;
    }
    const leaves = v => v < 0 ? [-v - 1] : merge[v - 1].flatMap(leaves), order = n > 1 ? leaves(n - 1) : [0]; return { merge, height, order, leaves };
  }
  function cutree(H, k) { const n = H.merge.length + 1, g = Array.from({ length: n }, (_, i) => i), f = i => { while (g[i] !== i) i = g[i]; return i; }; for (let s = 0; s < n - k; s++) { const [a, b] = H.merge[s].map(v => f(H.leaves(v)[0])); g[b] = a; } const m = new Map(); return H.order.map(i => { const r = f(i); if (!m.has(r)) m.set(r, m.size); return [i, m.get(r)]; }).sort((a, b) => a[0] - b[0]).map(x => x[1]); } // 番号は樹形図の上から
  // ---- 多次元尺度法：classical（計量）、kruskal（非計量。同順位は 1 次の扱い） ----
  function cmds(D) { const n = D.length, S = D.map(r => r.map(v => -.5 * v * v)), m = S.map(r => r.reduce((a, b) => a + b, 0) / n), M = m.reduce((a, b) => a + b, 0) / n, { val, vec } = eigen(S.map((r, i) => r.map((v, j) => v - m[i] - m[j] + M))), pos = val.reduce((s, v) => s + Math.abs(v), 0); return { X: D.map((_, i) => [0, 1].map(k => vec[k] ? vec[k][i] * Math.sqrt(Math.max(val[k], 0)) : 0)), gof: pos > 1e-12 ? (Math.max(val[0], 0) + Math.max(val[1] || 0, 0)) / pos : 1 }; }
  function stressOf(X, P) { P.forEach(p => p.d = Math.hypot(X[p.i][0] - X[p.j][0], X[p.i][1] - X[p.j][1])); P.sort((a, b) => a.v - b.v || a.d - b.d); const bl = []; P.forEach(p => { let b = { s: p.d, n: 1 }; while (bl.length && bl[bl.length - 1].s / bl[bl.length - 1].n >= b.s / b.n) { const q = bl.pop(); b = { s: b.s + q.s, n: b.n + q.n }; } bl.push(b); }); let k = 0; bl.forEach(b => { for (let i = 0; i < b.n; i++) P[k++].h = b.s / b.n; }); let a = 0, c = 0; P.forEach(p => { a += (p.d - p.h) ** 2; c += p.d * p.d; }); return c > 1e-20 ? Math.sqrt(a / c) : 0; }
  function mds(D, method = 'kruskal') {
    const n = D.length, c = cmds(D); if (method === 'classical' || n < 4) return { X: c.X, gof: c.gof, stress: null };
    const P = []; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) P.push({ i, j, v: Math.round(D[i][j] * 1e10) / 1e10 }); let sd = 20261225; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647 - .5; let best = null;
    for (let s = 0; s < 8; s++) { // 初期配置を変えて 8 回くり返し、ストレスが最も小さいものを採用
      let X = c.X.map(x => x.map(v => v + (s ? rnd() * .3 * s : rnd() * 1e-4))), prev = Infinity, st = 0;
      for (let it = 0; it < 600; it++) {
        st = stressOf(X, P); if (prev - st < 1e-7) break; prev = st; let hh = 0, dh = 0; P.forEach(p => { hh += p.h * p.h; dh += p.d * p.d; }); const nm = hh > 0 ? Math.sqrt(dh / hh) : 0, Y = X.map(() => [0, 0]);
        P.forEach(p => { const r = p.d > 1e-12 ? p.h * nm / p.d : 0; for (let k = 0; k < 2; k++) { const e = r * (X[p.i][k] - X[p.j][k]); Y[p.i][k] += e; Y[p.j][k] -= e; } }); X = Y.map(y => y.map(v => v / n));
      }
      st = stressOf(X, P); if (!best || st < best.stress - 1e-9) best = { X, stress: st };
    }
    const X = best.X, m = [0, 1].map(k => X.reduce((s, x) => s + x[k], 0) / n), Z = X.map(x => x.map((v, k) => v - m[k])), sx = Z.reduce((s, z) => s + z[0] ** 2, 0), sy = Z.reduce((s, z) => s + z[1] ** 2, 0), sxy = Z.reduce((s, z) => s + z[0] * z[1], 0), t = -.5 * Math.atan2(2 * sxy, sx - sy); // 主軸の向きにそろえる
    return { X: Z.map(([x, y]) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)]), stress: best.stress };
  }
  // ---- 語とグループの共起（Jaccard など） ----
  function groupEdges(corpus, G, ids, coef) { const X = crossTab(corpus, G), f = TX.COEF[coef], E = []; ids.forEach(w => { const df = X[w].doc.reduce((a, b) => a + b, 0); X[w].doc.forEach((c, g) => { if (c) E.push({ a: w, b: -1 - g, n: c, v: f(df, G.n[g], c) }); }); }); return E.sort((x, y) => y.v - x.v || y.n - x.n || x.a - y.a || y.b - x.b); }
  return { lgam, testRow, chi2p, fisher, holm, grouping, crossTab, features, eigen, corresp, caPick, distance, hclust, cutree, cmds, mds, stressOf, groupEdges };
})());
