// ===== テキスト分析ラボ：計算の部分（画面に依存しない） =====
const TX = (() => {
  // ---- 文字の統一：半角カナ→全角、英数字→半角、記号→全角（辞書は全角の記号しか知らないため） ----
  function norm(s) {
    return String(s ?? '').replace(/\r\n?/g, '\n').replace(/[^…‥①-⑳]+/g, t => t.normalize('NFKC')).replace(/[!-\/:-@\[-`{-~]/g, c => String.fromCharCode(c.charCodeAt(0) + 0xFEE0)).replace(/[ \t\u00a0]+/g, ' ').replace(/(\d) (?=[ぁ-んァ-ヶ一-龠])/g, '$1');
  }
  // ---- 品詞の分類（KH Coder の品詞体系を参考にしたもの） ----
  const POS = ['名詞', 'サ変名詞', '形容動詞', '固有名詞', '組織名', '人名', '地名', 'ナイ形容', '副詞可能', '未知語', '感動詞', '指定語', '動詞', '形容詞', '副詞', '名詞B', '動詞B', '形容詞B', '副詞B', '名詞C', '否定助動詞', '形容詞（非自立）', 'その他'];
  const POS_ON = POS.slice(0, 15).filter(p => p !== '感動詞').concat('名詞C'); // はじめに分析に使う品詞
  const HIRA = /^[ぁ-んー]+$/;
  function category(t) {
    const p = t.pos, d = t.pos_detail_1, d2 = t.pos_detail_2, b = t.base, B = HIRA.test(b) ? 'B' : '';
    if (p === '名詞') {
      if (d === '数' || d === '接尾' || d === '非自立' || d === '代名詞' || d === '特殊' || d === '接続詞的' || d === '動詞非自立的' || d === '引用文字列') return 'その他';
      if (!/[\p{L}\p{N}]/u.test(t.s)) return 'その他';
      if (t.unk) return /^[\d.．]+$/.test(t.s) ? 'その他' : '未知語';
      if (d === 'サ変接続') return 'サ変名詞';
      if (d === '形容動詞語幹') return '形容動詞';
      if (d === '固有名詞') return { 組織: '組織名', 人名: '人名', 地域: '地名' }[d2] || '固有名詞';
      if (d === 'ナイ形容詞語幹') return 'ナイ形容';
      if (d === '副詞可能') return '副詞可能';
      return B ? '名詞B' : /^\p{Script=Han}$/u.test(b) ? '名詞C' : '名詞';
    }
    if (p === '動詞') return d === '自立' ? '動詞' + B : 'その他';
    if (p === '形容詞') return d === '自立' ? '形容詞' + B : d === '非自立' ? '形容詞（非自立）' : 'その他';
    if (p === '副詞') return '副詞' + B;
    if (p === '感動詞') return '感動詞';
    if (p === '助動詞' && ['ない', 'ぬ', 'ん', 'まい'].includes(b)) return '否定助動詞';
    return 'その他';
  }
  const lines = s => [...new Set(String(s || '').split(/\n/).map(x => norm(x).trim()).filter(Boolean))];
  const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 「A, B → C」または「A＞C」の行を読む
  function parseSyn(s) {
    const map = new Map(), bad = [];
    lines(s).forEach(l => { const m = l.split(/→|⇒|－＞|＞/); const to = (m[1] || '').trim(), from = (m[0] || '').split(/[，、]/).map(x => x.trim()).filter(Boolean); if (m.length !== 2 || !to || !from.length) { bad.push(l); return; } from.forEach(f => map.set(f, to)); });
    return { map, bad };
  }
  // ---- 1 つの文書を語に分ける。force：必ず 1 語として扱う語 ----
  function makeTokenizer(kuro, force) {
    const F = [...new Set(force)].sort((a, b) => b.length - a.length), fs = new Set(F), re = F.length ? new RegExp('(' + F.map(reEsc).join('|') + ')') : null;
    return text => {
      const out = []; let sent = 0, any = false;
      const put = (s, base, cat, unk, pos) => { out.push({ s, base, cat, unk, pos, sent }); if (cat !== 'その他') any = true; };
      norm(text).split(/(\n)/).forEach(line => {
        if (line === '\n') { if (out.length) { out.push({ s: '\n', base: '\n', cat: 'その他', pos: '記号', sent }); if (any) { sent++; any = false; } } return; }
        (re ? line.split(re) : [line]).forEach(seg => {
          if (!seg) return; if (fs.has(seg)) { put(seg, seg, '指定語', false, '指定語'); return; }
          const ts = kuro.tokenizeForSentence(seg); // 「、」で切らず、MeCab と同じく続けて解析する
          ts.forEach((t, i) => {
            const base = !t.basic_form || t.basic_form === '*' ? t.surface_form : t.basic_form, u = { s: t.surface_form, base, pos: t.pos, pos_detail_1: t.pos_detail_1, pos_detail_2: t.pos_detail_2, unk: t.word_type === 'UNKNOWN' };
            put(u.s, base, category(u), u.unk, t.pos);
            const nx = ts[i + 1]; // 文の終わり。「。」の直後の閉じかっこは前の文に含める
            if (any && (/[。！？]$/.test(u.s) || (/^．$/.test(u.s) && !(nx && /^[0-9A-Za-z]/.test(nx.surface_form)))) && !(nx && /^[。！？．]/.test(nx.surface_form))) { sent++; any = false; }
            else if (/^[」』）】〉》”]+$/.test(u.s) && out.length > 1 && out[out.length - 2].sent < sent && !any) out[out.length - 1].sent = sent - 1;
          });
        });
      });
      return out;
    };
  }
  // ---- 表記の統一・除く語を反映して、分析に使う語（w：見出し語番号、使わない語は -1）を決める ----
  function buildCorpus(docs, { syn, stop, posOn }) {
    const S = new Set(stop || []), P = new Set(posOn || POS_ON), idx = new Map(), words = [];
    const D = docs.map((toks, d) => toks.map(t => {
      let w = -1; const base = (syn && (syn.get(t.base) ?? syn.get(t.s))) || t.base;
      if (P.has(t.cat) && !S.has(base)) {
        const k = base + '\t' + t.cat; // 同じ形でも品詞が違えば別の語（KH Coder と同じ）
        const kk = syn && (syn.has(t.base) || syn.has(t.s)) ? base : null; // 統一した語は、統一先の語と合わせる
        w = idx.get(k); if (kk != null && w == null) w = idx.get('=' + base);
        if (w == null) { w = words.length; words.push({ w: base, cat: t.cat, tf: 0, df: 0, last: -1 }); idx.set(k, w); if (!idx.has('=' + base)) idx.set('=' + base, w); }
        const o = words[w]; o.tf++; if (o.last !== d) { o.df++; o.last = d; }
      }
      return { s: t.s, w, sent: t.sent, base, cat: t.cat };
    }));
    words.forEach((o, i) => { o.i = i; delete o.last; });
    return { docs: D, words };
  }
  const rank = words => [...words].sort((a, b) => b.tf - a.tf || b.df - a.df || (a.w < b.w ? -1 : a.w > b.w ? 1 : 0));
  function units(corpus, unit) { // 集計単位（文書／文）ごとの語の集合
    const U = [];
    corpus.docs.forEach((ts, d) => { const m = new Map(); ts.forEach(t => { if (t.s === '\n') return; const k = unit === 'sent' ? t.sent : 0; if (!m.has(k)) m.set(k, new Set()); if (t.w >= 0) m.get(k).add(t.w); }); m.forEach((set, k) => U.push({ d, k, set })); });
    return U;
  }
  // ---- 共起：同じ単位の中に両方の語が出たかで数える ----
  const COEF = { jaccard: (a, b, c) => c / (a + b - c), dice: (a, b, c) => 2 * c / (a + b), simpson: (a, b, c) => c / Math.min(a, b), cosine: (a, b, c) => c / Math.sqrt(a * b) };
  function cooc(U, ids, coef = 'jaccard') {
    const pos = new Map(ids.map((w, i) => [w, i])), n = ids.length, C = new Int32Array(n * n);
    U.forEach(u => { const l = [...u.set].map(w => pos.get(w)).filter(i => i != null); for (const a of l) for (const b of l) C[a * n + b]++; });
    const E = [], f = COEF[coef];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const c = C[i * n + j]; if (c) E.push({ a: ids[i], b: ids[j], n: c, v: f(C[i * n + i], C[j * n + j], c) }); }
    E.sort((x, y) => y.v - x.v || y.n - x.n || x.a - y.a || x.b - y.b);
    return { E, freq: ids.map((w, i) => C[i * n + i]) };
  }
  function topEdges(E, k) { // 上位 k 本（k 番目と同じ値の線は、すべて含める）
    if (E.length <= k) return E; const t = E[k - 1].v; return E.filter(e => e.v >= t - 1e-12);
  }
  // ---- まとまり（コミュニティ）：モジュラリティを貪欲に高める Clauset–Newman–Moore 法 ----
  function modularity(n, E, g) {
    let m = 0; const k = Array(n).fill(0); E.forEach(e => { m += e.v; k[e.i] += e.v; k[e.j] += e.v; }); if (!m) return 0;
    let q = 0; const s = {}; E.forEach(e => { if (g[e.i] === g[e.j]) q += e.v / m; }); k.forEach((v, i) => s[g[i]] = (s[g[i]] || 0) + v); Object.values(s).forEach(v => q -= (v / (2 * m)) ** 2); return q;
  }
  function communities(n, E) {
    let m2 = 0; const k = Array(n).fill(0), nb = Array.from({ length: n }, () => new Map());
    E.forEach(({ i, j, v }) => { m2 += 2 * v; k[i] += v; k[j] += v; nb[i].set(j, (nb[i].get(j) || 0) + v); nb[j].set(i, (nb[j].get(i) || 0) + v); });
    const g = Array.from({ length: n }, (_, i) => i), live = new Set(g);
    for (;;) {
      let best = 1e-12, bi = -1, bj = -1;
      live.forEach(i => nb[i].forEach((v, j) => { if (j > i) { const dq = 2 * (v / m2 - k[i] * k[j] / (m2 * m2)); if (dq > best + 1e-14) { best = dq; bi = i; bj = j; } } }));
      if (bi < 0) break;
      nb[bj].forEach((v, x) => { nb[x].delete(bj); if (x !== bi) { nb[bi].set(x, (nb[bi].get(x) || 0) + v); nb[x].set(bi, nb[bi].get(x)); } });
      nb[bj].clear(); k[bi] += k[bj]; live.delete(bj); for (let x = 0; x < n; x++) if (g[x] === bj) g[x] = bi;
    }
    const size = {}; g.forEach(x => size[x] = (size[x] || 0) + 1); const ord = Object.keys(size).map(Number).sort((a, b) => size[b] - size[a] || a - b), id = {}; ord.forEach((x, i) => id[x] = i);
    return g.map(x => id[x]);
  }
  function betweenness(n, E) { // 媒介中心性（線の重みは使わない。Brandes 法）
    const nb = Array.from({ length: n }, () => []); E.forEach(e => { nb[e.i].push(e.j); nb[e.j].push(e.i); }); const B = Array(n).fill(0);
    for (let s = 0; s < n; s++) {
      const S = [], P = Array.from({ length: n }, () => []), sg = Array(n).fill(0), d = Array(n).fill(-1), de = Array(n).fill(0); sg[s] = 1; d[s] = 0; const Q = [s];
      for (let h = 0; h < Q.length; h++) { const v = Q[h]; S.push(v); nb[v].forEach(w => { if (d[w] < 0) { d[w] = d[v] + 1; Q.push(w); } if (d[w] === d[v] + 1) { sg[w] += sg[v]; P[w].push(v); } }); }
      while (S.length) { const w = S.pop(); P[w].forEach(v => de[v] += sg[v] / sg[w] * (1 + de[w])); if (w !== s) B[w] += de[w] / 2; }
    }
    return B;
  }
  // ---- 配置：つながりごとに Fruchterman–Reingold 法で置き、並べて詰める（毎回同じ配置） ----
  function layout(n, E, R, seed = 1) {
    let sd = seed * 7919 + 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const comp = Array(n).fill(-1), nb = Array.from({ length: n }, () => []); E.forEach(e => { nb[e.i].push(e.j); nb[e.j].push(e.i); }); const CS = [];
    for (let s = 0; s < n; s++) if (comp[s] < 0) { const q = [s]; comp[s] = CS.length; for (let h = 0; h < q.length; h++) nb[q[h]].forEach(w => { if (comp[w] < 0) { comp[w] = CS.length; q.push(w); } }); CS.push(q); }
    const X = Array(n), Y = Array(n), vmax = Math.max(...E.map(e => e.v), 1e-9);
    const boxes = CS.map((c, ci) => {
      const m = c.length, L = 92, W = L * Math.sqrt(m) * 1.15, es = E.filter(e => comp[e.i] === ci);
      c.forEach((v, i) => { const a = 2 * Math.PI * i / m + rnd() * .6, r = W / 2 * Math.sqrt((i + .5) / m); X[v] = r * Math.cos(a); Y[v] = r * Math.sin(a); });
      const IT = m < 3 ? 60 : 500;
      for (let it = 0; it < IT; it++) {
        const T = W / 6 * (1 - it / IT) + .5, dx = new Map(c.map(v => [v, [0, 0]]));
        for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) { const u = c[a], v = c[b]; let x = X[u] - X[v] || rnd() - .5, y = Y[u] - Y[v] || rnd() - .5; const d = Math.hypot(x, y) || .01; if (it > IT * .3 && d > 2.4 * L) continue; const f = L * L / d / d; const p = dx.get(u), q = dx.get(v); p[0] += x * f; p[1] += y * f; q[0] -= x * f; q[1] -= y * f; }
        es.forEach(e => { const x = X[e.i] - X[e.j], y = Y[e.i] - Y[e.j], d = Math.hypot(x, y) || .01, f = d / L * (.6 + .6 * e.v / vmax), p = dx.get(e.i), q = dx.get(e.j); p[0] -= x * f; p[1] -= y * f; q[0] += x * f; q[1] += y * f; });
        c.forEach(v => { const p = dx.get(v); p[0] -= X[v] * .05; p[1] -= Y[v] * .09; const d = Math.hypot(p[0], p[1]) || 1, s = Math.min(d, T) / d; X[v] += p[0] * s; Y[v] += p[1] * s; });
      }
      // 横長になるように回し、円と語が重ならないように離す
      let sxx = 0, syy = 0, sxy = 0; c.forEach(v => { sxx += X[v] ** 2; syy += Y[v] ** 2; sxy += X[v] * Y[v]; }); const th = -.5 * Math.atan2(2 * sxy, sxx - syy), co = Math.cos(th), si = Math.sin(th);
      c.forEach(v => { const x = X[v], y = Y[v]; X[v] = x * co - y * si; Y[v] = x * si + y * co; });
      { // 図が広がりすぎて文字が小さくならないよう、語の数に見合う広さに縮める（横：縦 ＝ およそ 1.45：1）
        const w0 = Math.max(...c.map(v => X[v])) - Math.min(...c.map(v => X[v])), h0 = Math.max(...c.map(v => Y[v])) - Math.min(...c.map(v => Y[v])), A = c.reduce((s, v) => s + (2 * R[v].hw + 14) * (2 * R[v].hh + 12), 0) * 2.1, tw = Math.sqrt(A * 1.45), th2 = A / tw;
        if (m > 3) c.forEach(v => { X[v] *= tw / Math.max(w0, 1); Y[v] *= th2 / Math.max(h0, 1); }); }
      for (let it = 0; it < 400; it++) { let mv = false; for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) { const u = c[a], v = c[b], ox = R[u].hw + R[v].hw + 8 - Math.abs(X[u] - X[v]), oy = R[u].hh + R[v].hh + 6 - Math.abs(Y[u] - Y[v]); if (ox > 0 && oy > 0) { mv = true; if (ox < oy) { const s = (X[u] < X[v] ? -1 : 1) * ox / 2; X[u] += s; X[v] -= s; } else { const s = (Y[u] < Y[v] ? -1 : 1) * oy / 2; Y[u] += s; Y[v] -= s; } } } if (!mv) break; }
      const x0 = Math.min(...c.map(v => X[v] - R[v].hw)), x1 = Math.max(...c.map(v => X[v] + R[v].hw)), y0 = Math.min(...c.map(v => Y[v] - R[v].hh)), y1 = Math.max(...c.map(v => Y[v] + R[v].hh));
      return { c, x0, y0, w: x1 - x0 + 26, h: y1 - y0 + 22 };
    }).sort((a, b) => b.w * b.h - a.w * a.h);
    const area = boxes.reduce((s, b) => s + b.w * b.h, 0), TW = Math.max(boxes[0] ? boxes[0].w : 0, Math.sqrt(area * 1.6)); let x = 0, y = 0, rh = 0, MW = 0;
    boxes.forEach(b => { if (x > 0 && x + b.w > TW + 1) { x = 0; y += rh; rh = 0; } b.c.forEach(v => { X[v] += x - b.x0 + 13; Y[v] += y - b.y0 + 11; }); x += b.w; rh = Math.max(rh, b.h); MW = Math.max(MW, x); });
    return { X, Y, W: Math.max(MW, 200), H: Math.max(y + rh, 120) };
  }
  // ---- KWIC：見出し語（語番号の集合）または文字列で探す ----
  function kwic(corpus, q, span) {
    const R = [];
    corpus.docs.forEach((ts, d) => {
      const ctx = (a, b) => { const L = ts.slice(0, a).map(t => t.s).join(''), M = ts.slice(a, b).map(t => t.s).join(''), Z = ts.slice(b).map(t => t.s).join(''); return [L.replace(/\n/g, ' ').slice(-span), M, Z.replace(/\n/g, ' ').slice(0, span)]; };
      const lr = (a, b) => { const c = t => t.s !== '\n' && t.s.trim(); const l = ts.slice(0, a).filter(c).reverse(), r = ts.slice(b).filter(c); return { L: l.slice(0, 5), Z: r.slice(0, 5) }; };
      if (q.ids) ts.forEach((t, i) => { if (q.ids.has(t.w)) { const [l, m, r] = ctx(i, i + 1); R.push({ d, l, m, r, ...lr(i, i + 1) }); } });
      else { const full = ts.map(t => t.s).join(''), at = []; let p = 0; ts.forEach(t => { at.push(p); p += t.s.length; }); for (let k = full.indexOf(q.str); q.str && k >= 0; k = full.indexOf(q.str, k + q.str.length)) { const e = k + q.str.length; let a = 0; while (a < ts.length && at[a] + ts[a].s.length <= k) a++; let b = a; while (b < ts.length && at[b] < e) b++; R.push({ d, l: full.slice(0, k).replace(/\n/g, ' ').slice(-span), m: q.str, r: full.slice(e).replace(/\n/g, ' ').slice(0, span), ...lr(a, b) }); } }
    });
    return R;
  }
  function colloc(R) { // 前後 5 語以内に出る語（分析に使う語だけ）
    const m = new Map(); R.forEach(r => [[r.L, 0], [r.Z, 5]].forEach(([l, o]) => l.forEach((t, i) => { if (t.w < 0) return; if (!m.has(t.w)) m.set(t.w, Array(10).fill(0)); m.get(t.w)[o + i]++; })));
    return [...m].map(([w, c]) => ({ w, c, l: c.slice(0, 5).reduce((a, b) => a + b, 0), r: c.slice(5).reduce((a, b) => a + b, 0) })).map(o => ({ ...o, n: o.l + o.r })).sort((a, b) => b.n - a.n || a.w - b.w);
  }
  function compounds(docs, min = 2) { // 名詞が続いているところ：1 語として扱う候補
    const m = new Map(), ok = t => t.pos === '名詞' && /[\p{L}\p{N}]/u.test(t.s) || t.pos === '接頭詞';
    docs.forEach(ts => { let r = []; const end = () => { while (r.length && r[r.length - 1].pos === '接頭詞') r.pop(); if (r.length > 1 && !r.every(t => /^\d+$/.test(t.s)) && !/^\d/.test(r[0].s)) { const k = r.map(t => t.s).join(''); m.set(k, (m.get(k) || 0) + 1); } r = []; }; ts.forEach(t => { if (ok(t)) r.push(t); else end(); }); end(); });
    return [...m].filter(x => x[1] >= min).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).map(([w, n]) => ({ w, n }));
  }
  return { norm, POS, POS_ON, category, lines, parseSyn, makeTokenizer, buildCorpus, rank, units, COEF, cooc, topEdges, modularity, communities, betweenness, layout, kwic, colloc, compounds };
})();
if (typeof module !== 'undefined') module.exports = TX;
