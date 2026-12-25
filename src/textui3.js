// ===== テキスト分析ラボ 第3段階の画面：コーディング・トピックモデル =====
Object.assign(T, { cd: { text: '', unit: 'doc', size: 100, fig: 'g' }, ld: { k: 5, unit: 'doc', min: null, size: 100, fig: 'w', sort: 'phi', seed: 1, names: {} } });
try { const s = JSON.parse(localStorage.getItem(LSK) || 'null'); if (s && s.code) T.cd.text = s.code; } catch (e) { }
const FF = "font-family:'Hiragino Sans','Yu Gothic','Meiryo',sans-serif", twd = t => [...t].reduce((a, c) => a + (c.charCodeAt(0) < 256 ? .6 : 1), 0), clip = (t, n) => { let s = '', w = 0; for (const c of t) { w += twd(c); if (w > n) return s + '…'; s += c; } return s; };
const RULE_EX = '不安・ストレス：不安、ストレス、つらい、落ち込む、緊張\n人間関係：友達、友人、仲間、先生、家族\n学業：授業、課題、勉強、ゼミ、"卒業論文"\n進路："就職活動"、将来、仕事、内定\n前向きな気持ち：楽しい、嬉しい、面白い、安心';

// ---- 図：横棒（rows：[{ label, v: [割合] }]、series：グループの名前か null） ----
function barsSvg(rows, series, size, title) {
  const W = 880, fs = 15 * size / 100, bh = fs * (series ? .95 : 1.25), gap = fs * .8, S = series || [''], n = S.length, L = Math.min(360, Math.max(90, ...rows.map(r => twd(r.label) * fs + 14))), mx = Math.max(...rows.flatMap(r => r.v), .01), rw = fs * 3.6, X = v => v / mx * (W - L - rw - 10), f = v => v.toFixed(1), tx = (x, y, t, a, z = fs, st = '') => `<text x="${f(x)}" y="${f(y)}" dy=".35em" text-anchor="${a}" style="font-size:${f(z)}px;fill:#1b2624;${FF};${st}">${esc(t)}</text>`;
  let y = 8, s = ''; if (title) { s += tx(8, y + fs * .7, title, 'start', fs, 'font-weight:700'); y += fs * 1.8; }
  if (series) { let x = 8; S.forEach((g, k) => { const w = fs * 1.3 + twd(g) * fs * .95 + 22; if (x > 8 && x + w > W) { x = 8; y += fs * 1.6; } s += `<rect x="${f(x)}" y="${f(y)}" width="${f(fs)}" height="${f(fs)}" fill="${NETC[k % NETC.length]}" stroke="#5b6b67" stroke-width=".8"/>${tx(x + fs * 1.35, y + fs / 2, g, 'start', fs * .95)}`; x += w; }); y += fs * 2; }
  const y0 = y; rows.forEach(r => { const h = bh * n; s += tx(L - 8, y + h / 2, clip(r.label, (L - 14) / fs), 'end'); r.v.forEach((v, k) => { s += `<rect x="${f(L)}" y="${f(y + bh * k + .5)}" width="${f(Math.max(X(v), .5))}" height="${f(bh - 1)}" fill="${NETC[k % NETC.length]}" stroke="#5b6b67" stroke-width=".7"/>${tx(L + X(v) + 5, y + bh * (k + .5), pct(v), 'start', fs * (series ? .8 : .9))}`; }); y += h + gap; });
  return `<svg class="chart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${f(y + 2)}" role="img" aria-label="割合の棒グラフ"><rect width="${W}" height="${f(y + 2)}" fill="#ffffff"/>${s}<path d="M${f(L)} ${f(y0 - 4)}V${f(y - gap + 4)}" stroke="#5b6b67"/></svg>`;
}
const showDocs = (title, note, list, hl) => { // list：[{ d, k, extra }]（k：文の番号。文書全体なら null）
  $('#dlgB').innerHTML = `<h2>${esc(title)}</h2><p class="hint">${esc(note)}</p>${list.slice(0, 100).map(x => { const ts = T.corpus.docs[x.d].filter(t => x.k == null || t.sent === x.k); return `<p style="border-top:1px solid var(--grid);padding-top:6px;margin:6px 0"><b>${T.docs[x.d].row + 1}</b>${x.extra ? `（${esc(x.extra)}）` : ''}　${hl(ts)}</p>`; }).join('') || '<p>ありません。</p>'}${list.length > 100 ? `<p class="hint">${list.length} 件のうち、はじめの 100 件です。</p>` : ''}`; $('#dlg').showModal(); $('#dlg').scrollTop = 0;
};

// ---- コーディング ----
function cdCalc() {
  const c = T.cd, key = JSON.stringify([c.text, c.unit]); if (c.key === key && c.of === T.corpus) return c.res; const P = TX.parseRules(c.text, T.set.syn), U = TX.codeUnits(T.corpus, c.unit), X = TX.applyRules(P.codes, U);
  c.key = key; c.of = T.corpus; return c.res = { ...P, U, X, n: X.map(x => x.reduce((a, b) => a + b, 0)), none: U.map((_, j) => j).filter(j => !X.some(x => x[j])), un: TX.unusedTerms(P.codes, U), J: TX.codeJaccard(X) };
}
const cdG = r => { const G = getG(); return G && r.codes.length ? { G, C: TX.codeCross(r.X, r.U, G) } : null; };
function cdSvg() { const r = cdCalc(), g = T.cd.fig === 'g' && cdG(r); return g ? barsSvg(r.codes.map((c, i) => ({ label: c.name, v: g.C.rows[i].doc.map((a, k) => g.C.n[k] ? a / g.C.n[k] : 0) })), g.G.lab, T.cd.size) : barsSvg(r.codes.map((c, i) => ({ label: c.name, v: [r.n[i] / r.U.length] })), null, T.cd.size); }
function pCd() {
  const c = T.cd, r = cdCalc(), g = cdG(r), un = c.unit === 'doc' ? '文書' : '文', N = r.U.length, two = g && g.G.names.length === 2, bt = i => `<button class="w" data-cd="${i}">${esc(r.codes[i].name)}</button>`;
  $('#pane').innerHTML = `<p class="hint" style="margin-top:0">いくつかの語を 1 つの「コード」（概念）にまとめて、当てはまる文章の数を数えます。1 行に 1 つ、「<b>コードの名前：語、語、語</b>」と書くと、どれか 1 語でも使った文章が当てはまります。</p>
  <textarea id="cdT" rows="7" aria-label="コーディングルール" placeholder="例：&#10;不安・ストレス：不安、ストレス、つらい&#10;人間関係：友達、先生、家族">${esc(c.text)}</textarea>
  <div class="row"><button class="btn" data-cdo="run" style="font-weight:700">この規則で数える</button>${c.text.trim() ? '' : '<button class="btn" data-cdo="ex">例の規則を入れる</button>'}<label>数える単位 <select data-s3="cd.unit">${optH([['doc', '文書（1 件ごと）'], ['sent', '文ごと']], c.unit)}</select></label></div>
  <details><summary>くわしい書き方</summary><p class="hint">・語は<b>基本形</b>で書きます（「楽しかった」は「楽しい」）。「除く語」や品詞の設定に関係なく、すべての語から探します。<br>・<b>"文字列"</b>：引用符で囲むと、文字のとおりに探します。2 つ以上の語に分かれる言葉（例："就職活動"）に使います。<br>・<b>and、or、not、（ ）</b>：「不安の対処：不安 and (相談 or 安心)」「授業の不満：授業 and not 楽しい」。not、and、or の順に強く結びつきます。「、」は or と同じです。<br>・<b>&lt;*コード名&gt;</b>：ほかのコードを条件に使います。<br>・KH Coder と同じく、「＊コード名」の次の行に条件を書く形も読めます（near と seq には対応していません）。＃で始まる行は読み飛ばします。</p></details>
  ${r.err.length ? `<div class="warn">読み取れないところがあります。<br>${r.err.map(esc).join('<br>')}</div>` : ''}${r.un.length ? `<div class="warn">この文章に 1 度も出てこない語：${r.un.map(x => esc(x.w) + (x.inText ? '（文字としては出ています）' : '')).join('、')}${r.un.some(x => x.inText) ? '<br>「文字としては出ています」の語は、いくつかの語に分かれているか、活用した形です。基本形に直すか、" " で囲むか、左の「1 つの語として扱う語」に加えてください。' : ''}</div>` : ''}
  ${!r.codes.length ? '' : `<div class="row">${g ? `<label>図 <select data-s3="cd.fig">${optH([['g', 'グループで比べる'], ['a', '全体']], c.fig)}</select></label>${grpSel()}` : ''}<label>文字の大きさ <input type="range" min="70" max="200" step="10" data-s3="cd.size" value="${c.size}"></label>${figBtns}</div>${g ? grpNote(g.G) : ''}
  <div class="net fig">${cdSvg()}</div><p class="hint">コードに当てはまった${un}の割合です。1 つの${un}が、いくつものコードに当てはまることがあります。</p>
  <div class="row"><h3 style="margin:8px 0 0">コードごとの集計</h3><button class="btn" data-do="copycode">表をコピー（Word 用）</button></div>
  <div class="tw"><table><thead><tr><th>コード</th><th class="n">${un}の数</th><th class="n">全体</th>${g ? g.G.lab.map(x => `<th class="n">${esc(x)}</th>`).join('') + (c.unit === 'doc' ? `${two ? '' : '<th class="n">χ²</th>'}<th class="n">p</th><th class="n">調整した p</th>` : '') + '<th class="n">Cramér の V</th>' : ''}</tr></thead><tbody>${r.codes.map((_, i) => `<tr><td>${bt(i)}</td><td class="n">${r.n[i]}</td><td class="n">${pct(r.n[i] / N)}</td>${g ? (q => q.doc.map((a, k) => `<td class="n">${pct(g.C.n[k] ? a / g.C.n[k] : 0)}</td>`).join('') + (c.unit === 'doc' ? `${two ? '' : `<td class="n">${q.x2.toFixed(2)}${q.low ? '†' : ''}</td>`}<td class="n">${pf(q.p)}</td><td class="n">${pf(q.pa)}</td>` : '') + `<td class="n">${f3(q.v)}</td>`)(g.C.rows[i]) : ''}</tr>`).join('')}<tr><td><button class="w" data-cd="-1">（どれにも当てはまらない）</button></td><td class="n">${r.none.length}</td><td class="n">${pct(r.none.length / N)}</td>${g ? g.G.names.map((_, k) => `<td class="n">${pct(g.C.n[k] ? r.none.filter(j => g.G.of[r.U[j].d] === k).length / g.C.n[k] : 0)}</td>`).join('') + '<td></td>'.repeat(c.unit === 'doc' ? two ? 3 : 4 : 1) : ''}</tr></tbody></table></div>
  <p class="hint">コードの名前を押すと、当てはまった文章を読めます。<b>規則が思ったとおりに働いているか、必ず読んで確かめてください</b>（「不安がない」も「不安」に数えられます）。</p>${g ? `<p class="hint">${c.unit === 'doc' ? `${two ? 'p は Fisher の正確確率検定（両側）です。' : `p は χ² 検定（自由度 ${g.G.names.length - 1}）です。† は期待度数が 5 未満のセルがあるコードで、p は目安です。`}コードがいくつもあるときは、Holm 法で調整した p を見ます。1 人が 1 つの文書を書いたデータを想定しています。` : '同じ人の文が何度も数えられ、検定の前提に合わないため、「文ごと」では p を出しません。検定をするときは「文書」にしてください。'}</p>` : `<p class="hint">性別や学年などの列がある表を使うと、グループごとの割合を比べられます。</p>`}
  ${r.codes.length > 1 ? `<h3>コードどうしの重なり（Jaccard 係数）</h3><div class="tw"><table><thead><tr><th></th>${r.codes.map(x => `<th class="n">${esc(x.name)}</th>`).join('')}</tr></thead><tbody>${r.codes.map((x, i) => `<tr><td>${esc(x.name)}</td>${r.J[i].map((v, j) => `<td class="n">${i === j ? '—' : f3(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="hint">同じ${un}に、いっしょに当てはまりやすいコードほど大きくなります（0〜1）。</p>` : ''}`}`;
}
function cdShow(i) {
  const r = cdCalc(), un = T.cd.unit === 'doc' ? '文書' : '文', l = (i < 0 ? r.none : r.U.map((_, j) => j).filter(j => r.X[i][j])).map(j => ({ d: r.U[j].d, k: T.cd.unit === 'sent' ? r.U[j].k : null })), { w, s } = i < 0 ? { w: new Set(), s: new Set() } : TX.codeTerms(r.codes, i);
  showDocs(i < 0 ? 'どのコードにも当てはまらない文章' : `「${r.codes[i].name}」に当てはまる文章`, `${l.length} ${un === '文' ? '文' : '件'}。数字は${T.asrc ? '表の行' : '文書'}の番号です。`, l, ts => { // 語と文字列の位置に印を付ける
    const full = ts.map(t => t.s).join(''), on = new Uint8Array(full.length); let p = 0; ts.forEach(t => { if (w.has(t.base)) on.fill(1, p, p + t.s.length); p += t.s.length; }); s.forEach(q => { for (let k = full.indexOf(q); k >= 0; k = full.indexOf(q, k + q.length)) on.fill(1, k, k + q.length); });
    let h = ''; for (let a = 0; a < full.length;) { let b = a; while (b < full.length && on[b] === on[a]) b++; h += on[a] ? `<mark>${esc(full.slice(a, b))}</mark>` : esc(full.slice(a, b)); a = b; } return h; });
}

// ---- トピックモデル ----
const ldKey = () => JSON.stringify([T.ld.k, T.ld.unit, T.ld.min, T.ld.seed]), ldOk = () => !!T.ld.res && T.ld.res.key === ldKey() && T.ld.res.of === T.corpus, ldName = k => (T.ld.names[k] || '').trim() || `トピック ${k + 1}`;
function ldData() { const l = T.ld; if (l.min == null) l.min = 2; const ids = T.rank.filter(o => o.tf >= l.min).map(o => o.i); return { ids, L: TX.ldaData(T.corpus, ids, l.unit) }; }
async function job(gen, lab) { // 画面を止めずに少しずつ計算する。途中で条件が変わったらやめる
  const me = T.ld.job = { of: T.corpus }; let r = gen.next(); while (!r.done) { const t = performance.now(); while (!r.done && performance.now() - t < 40) r = gen.next(); if (!r.done) { const e = $('#ldP'); if (e) e.textContent = `${lab}… ${Math.floor(r.value * 100)}%`; await new Promise(q => setTimeout(q)); if (T.ld.job !== me) return null; if (T.corpus !== me.of) { T.ld.job = null; return null; } } }
  T.ld.job = null; return r.value;
}
async function ldRun() {
  const l = T.ld, key = ldKey(), of = T.corpus, { ids, L } = ldData(), r = await job(TX.lda(L, l.k, { seed: l.seed }), 'トピックを計算しています'); if (!r) return; l.res = { ...r, key, of, ids, L }; l.names = {}; if (l.fig === 'k') l.fig = 'w'; if (T.tab === 'ld') pLd();
}
async function ldFind() {
  const l = T.ld, of = T.corpus, { L } = ldData(), sk = JSON.stringify([l.unit, l.min]), Ks = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15].filter(k => k <= L.V / 3), p = job(TX.ldaSearch(L, Ks), 'トピック数を変えて調べています'); pLd(); const r = await p; if (!r) return; l.ks = { rows: r, sk, of }; l.fig = 'k'; if (T.tab === 'ld') pLd();
}
const ksOk = () => T.ld.ks && T.ld.ks.of === T.corpus && T.ld.ks.sk === JSON.stringify([T.ld.unit, T.ld.min]);
function ldTop(k, n = 10) { const { res: r, sort } = T.ld, V = r.L.V, W = T.corpus.words, N = r.ids.reduce((s, i) => s + W[i].tf, 0), sc = v => sort === 'phi' ? r.phi[k][v] : .6 * Math.log(r.phi[k][v]) + .4 * Math.log(r.phi[k][v] / (W[r.ids[v]].tf / N)); return Array.from({ length: V }, (_, v) => v).sort((a, b) => sc(b) - sc(a) || a - b).slice(0, n).map(v => ({ v, w: W[r.ids[v]].w, p: r.phi[k][v] })); }
function ldGroups() { const G = getG(), r = T.ld.res; if (!G) return null; const n = G.names.map(() => 0), M = r.phi.map(() => G.names.map(() => 0)); r.L.U.forEach((u, i) => { const g = G.of[u.d]; if (g < 0) return; n[g]++; r.theta[i].forEach((t, k) => M[k][g] += t); }); return { G, n, M: M.map(x => x.map((v, g) => n[g] ? v / n[g] : 0)) }; }
function ldSvg() {
  const l = T.ld, r = l.res, fs = 15 * l.size / 100, f = v => v.toFixed(1); if (l.fig === 'k' && ksOk()) return ksSvg(l.ks.rows, fs);
  if (l.fig === 'g') { const g = ldGroups(); if (g) return barsSvg(g.M.map((v, k) => ({ label: ldName(k), v })), g.G.lab, l.size); }
  const W = 880, nc = l.size > 150 ? 2 : 3, cw = W / nc, rh = fs * 1.45, tops = r.phi.map((_, k) => ldTop(k)), mx = Math.max(...tops.flat().map(o => o.p)), ph = fs * 2.2 + rh * Math.max(...tops.map(t => t.length)) + fs, H = ph * Math.ceil(r.K / nc) + 6;
  return `<svg class="chart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${f(H)}" role="img" aria-label="トピックごとの語"><rect width="${W}" height="${f(H)}" fill="#ffffff"/>${tops.map((t, k) => { const x = k % nc * cw + 6, y = Math.floor(k / nc) * ph + 6, L = Math.min(cw * .5, Math.max(...t.map(o => twd(o.w) * fs)) + 8), bw = cw - L - 18 - fs * 2.5; return `<text x="${f(x + 4)}" y="${f(y + fs)}" style="font-size:${f(fs)}px;font-weight:700;fill:#1b2624;${FF}">${esc(clip(ldName(k), (cw - 20) / fs - 4))}（${pct(r.share[k])}）</text>${t.map((o, i) => { const yy = y + fs * 2.2 + rh * (i + .5) - fs * .4; return `<text x="${f(x + L)}" y="${f(yy)}" dy=".35em" text-anchor="end" data-word="${esc(o.w)}" style="font-size:${f(fs)}px;fill:#1b2624;cursor:pointer;${FF}">${esc(clip(o.w, L / fs))}</text><rect x="${f(x + L + 6)}" y="${f(yy - rh * .36)}" width="${f(Math.max(1, o.p / mx * bw))}" height="${f(rh * .72)}" fill="${NETC[k % NETC.length]}" stroke="#5b6b67" stroke-width=".7"/><text x="${f(x + L + 10 + o.p / mx * bw)}" y="${f(yy)}" dy=".35em" style="font-size:${f(fs * .8)}px;fill:#1b2624;${FF}">${f3(o.p)}</text>`; }).join('')}`; }).join('')}</svg>`;
}
function ksSvg(R, fs) { // 左：パープレキシティ、右：一貫性
  const W = 880, H = 250 + fs * 5, f = v => v.toFixed(1), P = (o, key, t, dg) => { const x0 = o + fs * 3.6 + 6, x1 = o + W / 2 - 20, y0 = fs * 2.6, y1 = H - fs * 3.2, v = R.map(r => r[key]), a = Math.min(...v), b = Math.max(...v), X = k => x0 + 10 + (k - R[0].k) / Math.max(R[R.length - 1].k - R[0].k, 1) * (x1 - x0 - 20), Y = q => y1 - 8 - (b > a ? (q - a) / (b - a) : .5) * (y1 - y0 - 16), tx = (x, y, s, an, z = .85, w = 400) => `<text x="${f(x)}" y="${f(y)}" text-anchor="${an}" style="font-size:${f(fs * z)}px;font-weight:${w};fill:#1b2624;${FF}">${s}</text>`; let last = -1e9; return `${tx(o + 8, fs * 1.3, t, 'start', 1, 700)}<path d="M${f(x0)} ${f(y0)}V${f(y1)}H${f(x1)}" fill="none" stroke="#5b6b67"/>${tx(x0 - 6, Y(b) + fs * .3, b.toFixed(dg), 'end')}${b > a ? tx(x0 - 6, Y(a) + fs * .3, a.toFixed(dg), 'end') : ''}<path d="M${R.map(r => f(X(r.k)) + ' ' + f(Y(r[key]))).join('L')}" fill="none" stroke="#17607a" stroke-width="2"/>${R.map(r => { const lb = X(r.k) - last > fs * 1.2 ? (last = X(r.k), tx(X(r.k), y1 + fs * 1.2, r.k, 'middle')) : ''; return `<circle cx="${f(X(r.k))}" cy="${f(Y(r[key]))}" r="4.5" fill="#17607a"/>${lb}`; }).join('')}${tx((x0 + x1) / 2, H - fs * .5, 'トピックの数', 'middle')}`; };
  return `<svg class="chart" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${f(H)}" role="img" aria-label="トピック数の目安"><rect width="${W}" height="${f(H)}" fill="#ffffff"/>${P(0, 'perp', 'パープレキシティ（低いほどよい）', 1)}${P(W / 2, 'coh', '語のまとまりのよさ（高いほどよい）', 2)}</svg>`;
}
function pLd() {
  const l = T.ld, { ids, L } = ldData(), un = l.unit === 'doc' ? '文書' : '文', bad = L.D < 10 || L.V < l.k * 2;
  const head = `<p class="hint" style="margin-top:0">文章の中でいっしょに使われやすい語から、話題（トピック）を自動で見つけます（LDA）。1 つの文章に、いくつもの話題が混ざっていると考えます。</p><div class="row"><label>トピックの数 <input type="number" min="2" max="20" data-s3="ld.k" value="${l.k}"></label><label>文章の単位 <select data-s3="ld.unit">${optH([['doc', '文書（1 件ごと）'], ['sent', '文ごと']], l.unit)}</select></label><label>出現回数が <input type="number" min="1" data-s3="ld.min" value="${l.min}"> 回以上の語</label>${bad ? '' : '<button class="btn" data-cdo="find">トピック数の目安を調べる</button>'}</div>`;
  if (bad) { l.job = null; $('#pane').innerHTML = head + `<p class="warn">${L.D < 10 ? `対象の語を含む${un}が ${L.D} 件しかありません。10 件以上が必要です（長い文章が 1 件だけのときは「文ごと」にします）。` : '対象の語が少なすぎます。トピックの数か、出現回数の下限を下げてください。'}</p>`; return; }
  if (!l.job && !ldOk() && l.halt !== ldKey()) ldRun(); // はじめの 40 ミリ秒で終わることもある
  if (l.job) { $('#pane').innerHTML = head + '<div class="row"><b id="ldP" role="status">計算しています…</b><button class="btn" data-cdo="halt">中止する</button></div>'; return; }
  if (!ldOk()) { $('#pane').innerHTML = head + '<p class="hint">中止しました。</p><button class="btn" data-cdo="again">計算する</button>'; return; }
  const r = l.res, g = ldGroups(), ks = ksOk(), low = r.rep.filter(x => x < 5).length, figs = [['w', 'トピックごとの語'], ...(g ? [['g', 'グループで比べる']] : []), ...(ks ? [['k', 'トピック数の目安']] : [])]; if (!figs.some(x => x[0] === l.fig)) l.fig = 'w';
  $('#pane').innerHTML = head + `<div class="row"><label>図 <select data-s3="ld.fig">${optH(figs, l.fig)}</select></label>${l.fig === 'g' ? grpSel() : ''}${l.fig === 'w' ? `<label>語の並べ方 <select data-s3="ld.sort">${optH([['phi', '出やすい順'], ['rel', 'そのトピックらしい順']], l.sort)}</select></label>` : ''}<label>文字の大きさ <input type="range" min="70" max="200" step="10" data-s3="ld.size" value="${l.size}"></label>${figBtns}</div>${l.fig === 'g' ? grpNote(g.G) : ''}
  ${L.D < 100 ? `<p class="warn">対象が ${L.D} ${l.unit === 'doc' ? '件' : '文'}と少なめです。トピックモデルは数百件以上の文章に向いた方法で、少ないと結果が安定しません。操作の練習や、話題のヒントとして見てください。</p>` : ''}
  <div class="net fig">${ldSvg()}</div>
  ${l.fig === 'w' ? '<p class="hint">棒と数字は、そのトピックでの語の出やすさ（確率）です。（ ）内は、文章全体に占めるトピックの割合の平均です。語を押すと文脈を見られます。</p>' : l.fig === 'g' ? `<p class="hint">グループごとの、トピックの割合の平均です。1 人ずつの割合は「書き出し」の CSV に入るので、差の検定はブラウザ統計ラボでできます${l.unit === 'doc' ? '' : '（「文書」単位のとき）'}。</p>` : '<p class="hint">パープレキシティは、隠した語をどのくらい当てられるかです。下がり方がゆるやかになるところが目安です。語のまとまりのよさ（NPMI）は、上位の語どうしが同じ文章に出やすい程度です。どちらも目安なので、<b>最後は、語と文章を読んで意味の通る数</b>に決めます。</p>'}
  <div class="row"><h3 style="margin:8px 0 0">トピックの一覧</h3><button class="btn" data-do="copylda">表をコピー（Word 用）</button><button class="btn" data-cdo="seed">別の初期値で計算し直す</button></div>
  <div class="tw"><table><thead><tr><th>名前（書きかえられます）</th><th class="n">割合</th><th>上位の語</th><th class="n">再現</th><th class="n">まとまり</th><th></th></tr></thead><tbody>${r.phi.map((_, k) => `<tr><td><i class="sw" style="background:${NETC[k % NETC.length]}"></i><input type="text" size="14" data-tn="${k}" value="${esc(l.names[k] || '')}" placeholder="トピック ${k + 1}" aria-label="トピック ${k + 1} の名前"></td><td class="n">${pct(r.share[k])}</td><td>${ldTop(k).map(o => `<button class="w" data-word="${esc(o.w)}">${esc(o.w)}</button>`).join('、')}</td><td class="n">${r.rep[k].toFixed(1)} 語</td><td class="n">${r.coh[k].toFixed(2)}</td><td><button class="btn" data-tp="${k}">文章を読む</button></td></tr>`).join('')}</tbody></table></div>
  ${low ? `<p class="warn">「再現」が 5 語に満たないトピックが ${low} 個あります。計算の初期値しだいで中身が変わるので、解釈は控えめにしてください。トピックの数を減らすと安定することがあります。</p>` : ''}
  <p class="hint">「再現」は、初期値を変えて計算した 4 回で、よく似たトピックの上位 10 語が平均でいくつ共通していたかです（10 が最高）。「まとまり」は上位の語どうしが同じ${un}に出やすい程度（NPMI、−1〜1）です。トピックの名前は自動では決まらないので、「文章を読む」で確かめてから付けてください。</p>
  <p class="hint">周辺化ギブスサンプリング（α = 1/${r.K}、β = ${r.beta}）。初期値を変えた 5 回から、最も当てはまりのよい回を採用しています。${L.D} ${l.unit === 'doc' ? '件' : '文'}、${ids.length} 語（延べ ${L.d.length}）。</p>`;
}
function ldShow(k) {
  const r = T.ld.res, s = new Set(ldTop(k).map(o => r.ids[o.v])), l = r.L.U.map((u, i) => ({ d: u.d, k: T.ld.unit === 'sent' ? u.k : null, t: r.theta[i][k] })).sort((a, b) => b.t - a.t).slice(0, 20).map(x => ({ ...x, extra: `割合 ${pct(x.t)}` }));
  showDocs(`「${ldName(k)}」の割合が高い文章`, '割合の高い順に 20 件です。印は、このトピックの上位 10 語です。', l, ts => ts.map(t => s.has(t.w) ? `<mark>${esc(t.s)}</mark>` : esc(t.s)).join(''));
}
Object.assign(FIGN, { cd: 'コーディング', ld: 'トピックモデル' });

// ---- 表のコピー・Excel・CSV ----
const COPY3 = {
  copycode() { const r = cdCalc(), g = cdG(r), d = T.cd.unit === 'doc'; return [['コード', d ? '文書の数' : '文の数', '全体', ...(g ? [...g.G.lab, ...(d ? ['p', '調整した p'] : []), 'Cramér の V'] : [])], r.codes.map((c, i) => [c.name, r.n[i], pct(r.n[i] / r.U.length), ...(g ? [...g.C.rows[i].doc.map((a, k) => pct(g.C.n[k] ? a / g.C.n[k] : 0)), ...(d ? [pf(g.C.rows[i].p), pf(g.C.rows[i].pa)] : []), f3(g.C.rows[i].v)] : [])]), 0]; },
  copylda() { const r = T.ld.res; return [['トピック', '上位の語', '割合'], r.phi.map((_, k) => [ldName(k), ldTop(k).map(o => o.w).join('、'), pct(r.share[k])]), 1]; } };
function book3() {
  const sh = [], r6 = v => +v.toFixed(6), r = cdCalc(), W = T.corpus.words;
  if (r.codes.length) { const g = cdG(r), d = T.cd.unit === 'doc', un = d ? '文書' : '文', at = u => [T.docs[u.d].row + 1, ...(d ? [] : [u.k + 1])];
    sh.push({ name: 'コード集計', rows: [['コード', `${un}の数`, '割合', ...(g ? [...g.G.names.map(x => `${g.G.col}:${x}（${un}数）`), ...g.G.names.map(x => `${g.G.col}:${x}（割合）`), ...(d ? ['カイ2乗', 'p', '調整したp', '期待度数5未満'] : []), 'CramerのV'] : [])], ...r.codes.map((c, i) => [c.name, r.n[i], r6(r.n[i] / r.U.length), ...(g ? (q => [...q.doc, ...q.doc.map((a, k) => r6(g.C.n[k] ? a / g.C.n[k] : 0)), ...(d ? [r6(q.x2), r6(q.p), r6(q.pa), q.low ? 'あり' : ''] : []), r6(q.v)])(g.C.rows[i]) : [])]), ['（どれにも当てはまらない）', r.none.length, r6(r.none.length / r.U.length)]], widths: [24, 10, 10] });
    if (r.codes.length > 1) sh.push({ name: 'コード間Jaccard', rows: [['', ...r.codes.map(c => c.name)], ...r.codes.map((c, i) => [c.name, ...r.J[i].map(r6)])], widths: [24] });
    sh.push({ name: 'コードの当てはめ', rows: [['文書', ...(d ? [] : ['文']), ...r.codes.map(c => c.name)], ...r.U.map((u, j) => [...at(u), ...r.X.map(x => x[j])])] }); }
  if (ldOk()) { const l = T.ld.res, g = ldGroups(), d = T.ld.unit === 'doc', nm = l.phi.map((_, k) => ldName(k));
    sh.push({ name: 'トピック', rows: [['トピック', '割合', '再現（10語中）', 'まとまり（NPMI）', '上位の語', ...(g ? g.G.names.map(x => `${g.G.col}:${x}（平均の割合）`) : [])], ...nm.map((x, k) => [x, r6(l.share[k]), r6(l.rep[k]), r6(l.coh[k]), l.tops[k].map(v => W[l.ids[v]].w).join('、'), ...(g ? g.M[k].map(r6) : [])])], widths: [18, 10, 14, 16, 60] },
      { name: 'トピックと語', rows: [['語', '出現回数', ...nm], ...l.ids.map((i, v) => [W[i].w, W[i].tf, ...l.phi.map(p => r6(p[v]))])], widths: [18] }, { name: 'トピックと文章', rows: [['文書', ...(d ? [] : ['文']), ...nm], ...l.L.U.map((u, i) => [T.docs[u.d].row + 1, ...(d ? [] : [u.k + 1]), ...l.theta[i].map(r6)])] }); }
  if (ksOk()) sh.push({ name: 'トピック数の目安', rows: [['トピックの数', 'パープレキシティ', '語のまとまり（NPMI）'], ...T.ld.ks.rows.map(x => [x.k, r6(x.perp), r6(x.coh)])], widths: [14, 18, 20] });
  return sh;
}
function set3() { const r = cdCalc(), l = T.ld.res; return [...(r.codes.length ? [['コーディングルール', T.cd.text], ['コーディングの単位', T.cd.unit === 'doc' ? '文書' : '文']] : []), ...(ldOk() ? [['トピックモデル', `LDA（周辺化ギブスサンプリング）、トピック数 ${l.K}、α=1/${l.K}、β=${l.beta}、出現回数 ${T.ld.min} 回以上（${l.ids.length} 語）、${T.ld.unit === 'doc' ? '文書' : '文'}単位、初期値 5 通り（番号 ${T.ld.seed}）、各 500 回＋採用した回を 400 回`]] : [])]; }
function extraCols() { // CSV に加える列：コード（使ったか 1／0）とトピックの割合
  const o = []; const P = TX.parseRules(T.cd.text, T.set.syn); if (P.codes.length) { const U = TX.codeUnits(T.corpus, 'doc'), X = TX.applyRules(P.codes, U), at = new Map(U.map((u, j) => [u.d, j])); P.codes.forEach((c, i) => o.push(['コード_' + c.name, d => at.has(d) ? X[i][at.get(d)] : ''])); }
  if (ldOk() && T.ld.unit === 'doc') { const l = T.ld.res, at = new Map(l.L.U.map((u, j) => [u.d, j])); l.phi.forEach((_, k) => o.push([T.ld.names[k] ? 'トピック_' + ldName(k) : `トピック${k + 1}`, d => at.has(d) ? +l.theta[at.get(d)][k].toFixed(4) : ''])); } return o;
}

// ---- 操作 ----
document.addEventListener('click', e => {
  const q = k => { const x = e.target.closest(`[data-${k}]`); return x ? x.dataset[k] : null; }, a = q('cdo'), l = T.ld; let v;
  if (a === 'run' || a === 'ex') { T.cd.text = a === 'ex' ? RULE_EX : $('#cdT').value; keep(); pCd(); }
  else if (a === 'find') { l.job = null; ldFind(); } else if (a === 'halt') { l.job = null; if (!ldOk()) l.halt = ldKey(); pLd(); } else if (a === 'again') { l.halt = null; pLd(); } else if (a === 'seed') { l.seed++; pLd(); }
  else if ((v = q('cd')) != null) cdShow(+v); else if ((v = q('tp')) != null) ldShow(+v);
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'cdT') { T.cd.text = t.value; keep(); return; } if (t.dataset.tn) { T.ld.names[t.dataset.tn] = t.value; const f = $('#pane .net.fig'); if (f) f.innerHTML = ldSvg(); return; }
  const k = t.dataset.s3; if (!k) return; const [a, b] = k.split('.'); T[a][b] = b === 'k' ? Math.max(2, Math.min(20, Math.round(+t.value) || 5)) : b === 'min' ? Math.max(1, Math.round(+t.value) || 1) : b === 'size' ? +t.value : t.value; if (a === 'ld' && ['k', 'unit', 'min'].includes(b)) { T.ld.job = null; T.ld.halt = null; } pane();
});
