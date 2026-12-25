// ===== テキスト分析ラボ 第3段階：コーディングルールとトピックモデル（LDA）の計算 =====
Object.assign(TX, (() => {
  const { norm, lgam, testRow, holm } = TX;
  // ---- コーディングルールを読む ----
  // 簡単な書き方「名前：語、語、語」（どれか 1 つでもあれば当てはまる）と、KH Coder の形「＊名前」＋次の行に条件（and・or・not・かっこ・"文字列"・<*名前>）
  function parseRules(text, syn) {
    const codes = [], err = []; let cur = null;
    norm(text).split('\n').forEach((l, i) => {
      l = l.trim(); if (!l || l[0] === '＃') return; const m = l.match(/^＊?\s*([^：＂“「（]+)：(.*)$/);
      if (m) { cur = { name: m[1].trim(), src: m[2], line: i + 1 }; codes.push(cur); }
      else if (l[0] === '＊') { cur = { name: l.slice(1).trim(), src: '', line: i + 1 }; codes.push(cur); }
      else if (!cur) err.push(`${i + 1} 行目：どのコードの条件か分かりません。「名前：語、語」の形で書いてください。`);
      else cur.src += '\n' + l;
    });
    const seen = new Set(); codes.forEach(c => { if (!c.name) err.push(`${c.line} 行目：コードの名前がありません。`); else if (seen.has(c.name)) err.push(`${c.line} 行目：「${c.name}」という名前が 2 回使われています。`); seen.add(c.name); });
    codes.forEach(c => { try { c.ast = parseCond(c.src, syn, seen); } catch (e) { c.bad = true; err.push(`「${c.name || '（名前なし）'}」：${e.message}`); } });
    const by = new Map(codes.map(c => [c.name, c])), st = new Map(), walk = c => { if (st.get(c) === 1) throw 0; if (st.get(c) === 2 || !c.ast) return; st.set(c, 1); each(c.ast, n => n.t === 'ref' && walk(by.get(n.v))); st.set(c, 2); };
    codes.forEach(c => { try { walk(c); } catch (e) { if (e !== 0) throw e; if (!c.bad) { c.bad = true; err.push(`「${c.name}」：コードどうしが互いを参照していて、決められません。`); } } });
    for (let ch = true; ch;) { ch = false; codes.forEach(c => { if (!c.bad) each(c.ast, n => { if (n.t === 'ref' && by.get(n.v).bad && !c.bad) { c.bad = ch = true; err.push(`「${c.name}」：参照している「${n.v}」に誤りがあります。`); } }); }); }
    return { codes: codes.filter(c => !c.bad && c.name), err };
  }
  const each = (n, f) => { f(n); (n.k || []).forEach(x => each(x, f)); };
  function parseCond(src, syn, names) {
    const tk = [], re = /(\n)|\s+|([（）])|([｜、，])|(＆)|(！)|[＂”“]([^＂”“\n]*)[＂”“]|「([^」\n]*)」|＜＊([^＞]+)＞|([^\s（）｜、，＆！＂”“「＜]+)|(.)/gu; let m;
    while ((m = re.exec(src))) {
      if (m[1]) tk.push({ t: 'nl' }); else if (m[2]) tk.push({ t: m[2] }); else if (m[3]) { if (!(tk.length && tk[tk.length - 1].c)) tk.push({ t: 'or', c: 1 }); } else if (m[4]) tk.push({ t: 'and' }); else if (m[5]) tk.push({ t: 'not' });
      else if (m[6] != null || m[7] != null) { const v = (m[6] ?? m[7]).trim(); if (!v) throw new Error('" " の中が空です。'); tk.push({ t: 'str', v }); } else if (m[8]) tk.push({ t: 'ref', v: m[8].trim() });
      else if (m[9]) { const w = m[9]; if (/^(and|or|not)$/i.test(w)) tk.push({ t: w.toLowerCase() }); else if (/^(near|seq)$/i.test(w)) throw new Error('near と seq（語の近さや順番の条件）には対応していません。" " で囲んだ文字列で代わりに書けることがあります。'); else if (w[0] === '＊' && w.length > 1) tk.push({ t: 'ref', v: w.slice(1) }); else tk.push({ t: 'w', v: syn && syn.get(w) || w }); }
      else if (m[10]) throw new Error(`「${m[10]}」の使い方が読み取れません。`);
    }
    const isA = t => t && ['w', 'str', 'ref'].includes(t.t), L = []; // 改行は、前後が語のときだけ or とみなす
    tk.forEach((t, i) => { if (t.t !== 'nl') { L.push(t); return; } let j = i + 1; while (tk[j] && tk[j].t === 'nl') j++; const p = L[L.length - 1], n = tk[j]; if (p && n && (isA(p) || p.t === '）') && (isA(n) || n.t === '（' || n.t === 'not')) L.push({ t: 'or' }); });
    while (L.length && L[L.length - 1].c) L.pop(); if (!L.length) throw new Error('条件（語）がありません。');
    let i = 0; const pk = () => L[i] && L[i].t, sh = t => t.v || t.t;
    const or = () => { const k = [and()]; while (pk() === 'or') { i++; k.push(and()); } return k.length > 1 ? { t: 'or', k } : k[0]; }, and = () => { const k = [un()]; while (pk() === 'and') { i++; k.push(un()); } return k.length > 1 ? { t: 'and', k } : k[0]; };
    const un = () => { const t = L[i++]; if (!t) throw new Error('条件が途中で終わっています。'); if (t.t === 'not') return { t: 'not', k: [un()] }; if (t.t === '（') { const r = or(); if (pk() !== '）') throw new Error('かっこが閉じていません。'); i++; return r; } if (t.t === 'ref' && !names.has(t.v)) throw new Error(`「${t.v}」というコードがありません。`); if (isA(t)) return t; throw new Error(`「${sh(t)}」の前に語がありません。`); };
    const r = or(); if (i < L.length) throw new Error(L[i].t === '）' ? 'かっこの数が合いません。' : `「${sh(L[i])}」の前に、「、」か and・or を入れてください。`); return r;
  }
  // ---- 当てはめ：単位（文書／文）ごとに、語（基本形。品詞や除く語の設定に関係なくすべての語）と文字列を見る ----
  function codeUnits(corpus, unit) {
    const U = []; corpus.docs.forEach((ts, d) => { const m = new Map(); ts.forEach(t => { if (t.s === '\n') return; const k = unit === 'sent' ? t.sent : 0; if (!m.has(k)) m.set(k, { d, k, set: new Set(), s: '' }); const u = m.get(k); u.set.add(t.base); u.s += t.s; }); m.forEach(u => U.push(u)); }); return U;
  }
  function applyRules(codes, U) {
    const by = new Map(codes.map((c, i) => [c.name, i])), X = codes.map(() => new Uint8Array(U.length)), done = codes.map(() => false);
    const ev = (n, u, j) => n.t === 'w' ? u.set.has(n.v) : n.t === 'str' ? u.s.includes(n.v) : n.t === 'ref' ? !!X[by.get(n.v)][j] : n.t === 'not' ? !ev(n.k[0], u, j) : n.t === 'and' ? n.k.every(x => ev(x, u, j)) : n.k.some(x => ev(x, u, j));
    const go = i => { if (done[i]) return; done[i] = true; each(codes[i].ast, n => n.t === 'ref' && go(by.get(n.v))); U.forEach((u, j) => { X[i][j] = +ev(codes[i].ast, u, j); }); }; codes.forEach((_, i) => go(i)); return X;
  }
  function codeTerms(codes, i) { // 強調表示に使う語と文字列（not の中は除く）
    const by = new Map(codes.map(c => [c.name, c])), w = new Set(), s = new Set(), f = n => { if (n.t === 'not') return; if (n.t === 'w') w.add(n.v); if (n.t === 'str') s.add(n.v); if (n.t === 'ref') f(by.get(n.v).ast); (n.k || []).forEach(f); }; f(codes[i].ast); return { w, s };
  }
  function unusedTerms(codes, U) { // データに 1 度も出てこない語・文字列
    const all = new Set(), txt = U.map(u => u.s).join('\n'), out = new Map(); U.forEach(u => u.set.forEach(w => all.add(w)));
    codes.forEach(c => each(c.ast, n => { if (n.t === 'w' && !all.has(n.v)) out.set(n.v, txt.includes(n.v)); if (n.t === 'str' && !txt.includes(n.v)) out.set(`"${n.v}"`, false); })); return [...out].map(([w, inText]) => ({ w, inText }));
  }
  function codeCross(X, U, G) { // コード × グループ
    const n = G.names.map((_, g) => U.filter(u => G.of[u.d] === g).length), N = n.reduce((a, b) => a + b, 0), rows = X.map(x => { const doc = n.map(() => 0); U.forEach((u, j) => { const g = G.of[u.d]; if (g >= 0 && x[j]) doc[g]++; }); return testRow({ doc, df: doc.reduce((a, b) => a + b, 0) }, n, N); });
    holm(rows.map(r => r.p)).forEach((p, i) => rows[i].pa = p); return { n, N, rows };
  }
  function codeJaccard(X) { return X.map((a, i) => X.map((b, j) => { let c = 0, u = 0; for (let k = 0; k < a.length; k++) { c += a[k] & b[k]; u += a[k] | b[k]; } return i === j ? 1 : u ? c / u : 0; })); }

  // ---- トピックモデル：潜在ディリクレ配分法（LDA）、周辺化ギブスサンプリング ----
  const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  function ldaData(corpus, ids, unit) { // 語の並びを、単位ごとの番号の列にする（対象の語がない単位は除く）
    const p = new Map(ids.map((w, i) => [w, i])), U = [], d = [], w = []; corpus.docs.forEach((ts, k) => { const m = new Map(); ts.forEach(t => { const v = p.get(t.w); if (v == null) return; const s = unit === 'sent' ? t.sent : 0; if (!m.has(s)) m.set(s, []); m.get(s).push(v); }); m.forEach((l, s) => { l.forEach(v => { d.push(U.length); w.push(v); }); U.push({ d: k, k: s, n: l.length }); }); });
    return { U, d: Int32Array.from(d), w: Int32Array.from(w), D: U.length, V: ids.length };
  }
  function sampler({ d, w, D, V }, K, a, b, rnd) {
    const N = d.length, z = new Int32Array(N), dk = new Int32Array(D * K), kw = new Int32Array(K * V), nk = new Int32Array(K), nd = new Int32Array(D), P = new Float64Array(K), Vb = V * b;
    for (let i = 0; i < N; i++) { const k = z[i] = rnd() * K | 0; dk[d[i] * K + k]++; kw[k * V + w[i]]++; nk[k]++; nd[d[i]]++; }
    return { z, dk, kw, nk, nd,
      sweep() { for (let i = 0; i < N; i++) { const o = d[i] * K, v = w[i]; let k = z[i]; dk[o + k]--; kw[k * V + v]--; nk[k]--; let s = 0; for (let j = 0; j < K; j++) { s += (dk[o + j] + a) * (kw[j * V + v] + b) / (nk[j] + Vb); P[j] = s; } const r = rnd() * s; k = 0; while (k < K - 1 && P[k] <= r) k++; z[i] = k; dk[o + k]++; kw[k * V + v]++; nk[k]++; } },
      loglik() { let s = K * (lgam(Vb) - V * lgam(b)) + D * (lgam(K * a) - K * lgam(a)); const gb = lgam(b), ga = lgam(a); for (let i = 0; i < kw.length; i++) s += kw[i] ? lgam(kw[i] + b) : gb; for (let k = 0; k < K; k++) s -= lgam(nk[k] + Vb); for (let i = 0; i < dk.length; i++) s += dk[i] ? lgam(dk[i] + a) : ga; for (let i = 0; i < D; i++) s -= lgam(nd[i] + K * a); return s; }, // log p(w, z)
      add(A) { for (let k = 0; k < K; k++) for (let v = 0; v < V; v++) A.phi[k * V + v] += (kw[k * V + v] + b) / (nk[k] + Vb); for (let i = 0; i < D; i++) for (let k = 0; k < K; k++) A.theta[i * K + k] += (dk[i * K + k] + a) / (nd[i] + K * a); A.n++; } };
  }
  const acc = (D, K, V) => ({ phi: new Float64Array(K * V), theta: new Float64Array(D * K), n: 0 }), topW = (phi, k, V, n = 10) => Array.from({ length: V }, (_, v) => v).sort((x, y) => phi[k * V + y] - phi[k * V + x] || x - y).slice(0, n);
  function npmi(X, tops) { // 各トピックの上位語どうしが、同じ単位に出やすいか（−1〜1）
    const S = new Map(); tops.flat().forEach(v => S.set(v, new Set())); X.w.forEach((v, i) => S.has(v) && S.get(v).add(X.d[i])); const N = X.D;
    return tops.map(l => { let s = 0, c = 0; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const A = S.get(l[i]), B = S.get(l[j]); let n = 0; A.forEach(x => { if (B.has(x)) n++; }); s += !n ? -1 : n === N ? 1 : Math.log(n * N / A.size / B.size) / -Math.log(n / N); c++; } return c ? s / c : 0; });
  }
  // 初期値を変えて starts 回くり返し、いちばん当てはまりのよい回を続けて平均をとる。yield は進み具合（0〜1）
  function* lda(X, K, { alpha = 1 / K, beta = .1, starts = 5, burn = 400, mid = 100, more = 400, seed = 1 } = {}) {
    const all = starts * (burn + mid) + more, R = []; let it = 0;
    for (let s = 0; s < starts; s++) { const m = sampler(X, K, alpha, beta, rng(seed * 1000 + s)), A = acc(X.D, K, X.V); let ll = 0; for (let i = 1; i <= burn + mid; i++) { m.sweep(); if (i > burn && i % 5 === 0) { m.add(A); ll += m.loglik(); } it++; yield it / all; } R.push({ m, A, ll: ll / A.n }); }
    const b = R.reduce((x, y) => y.ll > x.ll ? y : x); let ll = b.ll * b.A.n; for (let i = 1; i <= more; i++) { b.m.sweep(); if (i % 5 === 0) { b.m.add(b.A); ll += b.m.loglik(); } it++; yield it / all; }
    const { A } = b, V = X.V, sh = Array(K).fill(0); for (let i = 0; i < X.D; i++) for (let k = 0; k < K; k++) sh[k] += A.theta[i * K + k] / A.n / X.D;
    const ord = sh.map((_, k) => k).sort((x, y) => sh[y] - sh[x]), phi = ord.map(k => Array.from({ length: V }, (_, v) => A.phi[k * V + v] / A.n)), theta = X.U.map((_, i) => ord.map(k => A.theta[i * K + k] / A.n)), tops = ord.map(k => topW(A.phi, k, V));
    // 再現：ほかの初期値の結果で、いちばん似たトピック（重なりなしで対応づけ）と上位 10 語がいくつ共通か
    const rep = Array(K).fill(0), ot = R.filter(r => r !== b); ot.forEach(r => { const T2 = Array.from({ length: K }, (_, k) => topW(r.A.phi, k, V)), c = []; tops.forEach((a, i) => { const s = new Set(a); T2.forEach((q, j) => c.push([i, j, q.filter(v => s.has(v)).length])); }); c.sort((x, y) => y[2] - x[2] || x[0] - y[0] || x[1] - y[1]); const ui = new Set(), uj = new Set(); c.forEach(([i, j, n]) => { if (ui.has(i) || uj.has(j)) return; ui.add(i); uj.add(j); rep[i] += n / ot.length; }); });
    return { K, alpha, beta, phi, theta, tops, share: ord.map(k => sh[k]), ll: ll / A.n, lls: R.map(r => r.ll), rep, coh: npmi(X, tops), z: b.m.z, lz: b.m.loglik() };
  }
  // トピック数の目安：単語の一部を隠して予測し、当てやすさ（パープレキシティ）を比べる
  function* ldaSearch(X, Ks, { beta = .1, burn = 200, more = 200, seed = 1 } = {}) {
    const N = X.d.length, F = N <= 20000 ? 5 : 1, r0 = rng(seed + 77), fold = Array.from(X.d, () => r0() * 5 | 0), rows = [], all = Ks.length * (F + 1) * (burn + more); let it = 0;
    for (const K of Ks) {
      const a = 1 / K; let lp = 0, n = 0;
      for (let f = 0; f < F; f++) {
        const tr = [], te = []; fold.forEach((x, i) => (x === f ? te : tr).push(i)); const Y = { ...X, d: X.d.filter((_, i) => fold[i] !== f), w: X.w.filter((_, i) => fold[i] !== f) }, m = sampler(Y, K, a, beta, rng(seed * 1000 + K * 10 + f)), p = new Float64Array(te.length); let c = 0;
        for (let i = 1; i <= burn + more; i++) { m.sweep(); if (i > burn && i % 10 === 0) { te.forEach((q, j) => { const o = X.d[q], v = X.w[q]; let s = 0; for (let k = 0; k < K; k++) s += (m.dk[o * K + k] + a) / (m.nd[o] + K * a) * (m.kw[k * X.V + v] + beta) / (m.nk[k] + X.V * beta); p[j] += s; }); c++; } it++; yield it / all; }
        p.forEach(x => { lp += Math.log(x / c); n++; });
      }
      const m = sampler(X, K, a, beta, rng(seed * 1000 + K * 10 + 9)), A = acc(X.D, K, X.V); for (let i = 1; i <= burn + more; i++) { m.sweep(); if (i > burn && i % 10 === 0) m.add(A); it++; yield it / all; }
      const co = npmi(X, Array.from({ length: K }, (_, k) => topW(A.phi, k, X.V))); rows.push({ k: K, perp: Math.exp(-lp / n), coh: co.reduce((s, v) => s + v, 0) / K });
    }
    return rows;
  }
  return { parseRules, codeUnits, applyRules, codeTerms, unusedTerms, codeCross, codeJaccard, ldaData, sampler, rng, npmi, lda, ldaSearch };
})());
