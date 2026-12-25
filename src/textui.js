// ===== テキスト分析ラボ：画面 =====
const $ = s => document.querySelector(s), esc = xe, T = { src: null, tok: null, key: null, corpus: null, tab: 'freq', net: { link: 'ww', unit: 'doc', coef: 'jaccard', min: null, k: 60, color: 'com', val: false, size: 100, seed: 1 }, kw: { q: '', ids: null, span: 24, sort: 'no' }, fq: { cat: '', find: '' } };
const f3 = v => v.toFixed(3).replace(/^0/, ''), say = t => { $('#msg').textContent = t; };
const stampT = () => { const d = new Date(), p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; };

// ---- 辞書：1 ファイル版では埋め込み、サイトではダウンロード（2 回目からはブラウザに残したもの） ----
let dictN = 0;
globalThis.TL_LOAD_DICT = async (file, cb) => {
  let buf; try {
    const el = document.getElementById('dict:' + file); let u8;
    if (el) { const b = atob(el.textContent.trim()); u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); el.remove(); }
    else {
      const url = 'textdict/' + file; let c = null, r = null; try { c = await caches.open('textlab-dict-v1'); r = await c.match(url); } catch (e) { }
      if (!r) { r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); if (c) try { await c.put(url, r.clone()); } catch (e) { } }
      u8 = new Uint8Array(await r.arrayBuffer());
    }
    buf = u8[0] === 0x1f && u8[1] === 0x8b ? await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : u8.buffer;
    say(`辞書を読み込んでいます…（${++dictN} / 12）`);
  } catch (e) { cb(e); return; }
  cb(null, buf);
};
let kuroP = null;
const getKuro = () => kuroP || (dictN = 0, kuroP = new Promise((ok, ng) => { let done = false; kuromoji.builder({ dicPath: 'd' }).build((e, k) => { if (done) return; done = true; e ? ng(e) : ok(k); }); }).catch(e => { kuroP = null; throw new Error('辞書を読み込めませんでした。インターネットの接続を確かめて、もう一度「分析する」を押してください。' + (location.protocol === 'file:' ? '（ファイルを直接開くときは、1 ファイル版の「テキスト分析ラボ.html」を使ってください）' : '')); }));

// ---- 文章の読み込み ----
const SAMPLE = [['学年', '性別', '自由記述'],
  ...`1|女|友達と一緒に授業を受けたり、サークルの活動をしたりするのが楽しい。
1|男|一人暮らしを始めて、家事と勉強の両立が難しいと感じている。
1|女|授業の課題が多くて、睡眠時間が足りない。朝早く起きるのがつらい。
1|男|サークルの友人と旅行に行ったことが一番楽しかった。
1|女|高校と違って自由な時間が多いが、自分で計画を立てるのが難しい。
1|男|授業についていけるか不安だったが、友達に教えてもらって安心した。
1|女|アルバイトを始めて、人と話すことに自信がついた。
1|男|オンライン授業は便利だが、集中力が続かない。
1|女|新しい友達ができるか不安だったけれど、サークルに入って友達が増えた。
1|男|課題の締め切りが重なると、睡眠時間を削ってしまう。
2|女|アルバイトと勉強の両立が難しく、授業中に眠くなることがある。
2|男|サークルの活動が楽しくて、授業の課題を後回しにしてしまう。
2|女|SNSを見ていると、他人と自分を比べて落ち込むことがある。
2|男|アルバイトで収入が増えたので、友達と旅行に行けるようになった。
2|女|心理学の授業が面白くて、もっと勉強したいと思うようになった。
2|男|将来のことを考えると不安になる。自分に合う仕事が分からない。
2|女|友人関係に悩んで、学生相談室で話を聞いてもらった。気持ちが軽くなった。
2|男|睡眠時間が短くて、授業に集中できない日が多い。
2|女|SNSで友人の楽しそうな写真を見ると、不安な気持ちになる。
2|男|心理学の実験の授業で、グループの仲間と協力するのが楽しかった。
3|女|就職活動が始まり、将来への不安が大きくなった。
3|男|ゼミの発表は緊張したが、仲間が助けてくれて嬉しかった。
3|女|就職活動の面接に落ちて、自尊感情が下がってしまった。
3|男|ゼミの先生が丁寧に相談に乗ってくれて、安心した。
3|女|就職活動とゼミの発表が重なって、ストレスで眠れなかった。
3|男|インターンシップに参加して、将来の仕事について考えるようになった。
3|女|友達と就職活動の情報を交換すると、不安が軽くなる。
3|男|ゼミの仲間と夜遅くまで議論した時間が楽しかった。
3|女|自分と他人を比べてしまい、自尊感情が低くなることがある。
3|男|アルバイトを減らして、就職活動の準備に時間を使っている。
4|女|卒業論文の調査が大変だったが、先生の助言で進めることができた。
4|男|就職活動が終わって安心した。残りの時間は友達と旅行に行きたい。
4|女|卒業論文の分析が難しくて、ストレスを感じている。
4|男|ゼミの仲間と励まし合いながら、卒業論文を書いている。
4|女|内定をもらえず不安だったが、家族が支えてくれて気持ちが軽くなった。
4|男|卒業論文の締め切りが近くて、睡眠時間が足りない。
4|女|四年間で出会った友人が、一番の財産だと思う。
4|男|将来の仕事への不安はあるが、大学生活はとても楽しかった。
4|女|卒業論文で心理学の調査をして、自分の成長を感じた。
4|男|先生と相談しながら卒業論文の分析を進めるのは、難しいが面白い。`.split('\n').map(l => l.split('|'))];
function setTable(rows, name) {
  const d = rowsToDb(rows); if (!d.rows.length) throw new Error('データの行がありません。');
  const len = d.cols.map((_, j) => d.rows.reduce((s, r) => s + String(r[j] ?? '').length, 0)); // いちばん長い列を文章とみなす
  T.src = { name, cols: d.cols.map(c => c.name), rows: d.rows, col: len.indexOf(Math.max(...len)) }; drawSrc();
}
function drawSrc() {
  const s = T.src; $('#srcPaste').hidden = !!s; $('#srcFile').hidden = !s; if (!s) return;
  const ex = s.rows.map(r => r[s.col]).filter(Boolean).slice(0, 3);
  $('#srcFile').innerHTML = `<p style="margin:6px 0"><b>${esc(s.name)}</b>（${s.rows.length} 行）</p><div class="row"><label>文章の列 <select id="sCol">${s.cols.map((c, j) => `<option value="${j}"${j === s.col ? ' selected' : ''}>${esc(c)}</option>`).join('')}</select></label><button class="btn" id="bBack">貼り付けに戻る</button></div>${ex.map(x => `<p class="hint">・${esc(String(x).slice(0, 60))}${x.length > 60 ? '…' : ''}</p>`).join('')}`;
}
async function openText(f) {
  try {
    const n = f.name.toLowerCase(), buf = await f.arrayBuffer();
    if (n.endsWith('.txt')) { let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('shift_jis').decode(buf); } T.src = null; drawSrc(); $('#tText').value = t.replace(/^\uFEFF/, ''); say(`「${f.name}」を読み込みました。1 件の区切りを確かめてください。`); return; }
    const sh = n.endsWith('.xlsx') ? (await readXlsx(buf)).filter(s => s.rows.length) : readCsv(buf); if (!sh.length) throw new Error('データが見つかりません。');
    setTable(sh[0].rows, f.name); say(`「${f.name}」${sh.length > 1 ? `の 1 枚目のシート「${sh[0].name}」` : ''}を読み込みました。文章の列を確かめて「分析する」を押してください。`);
  } catch (e) { say('読み込めませんでした：' + e.message); }
}
function getDocs() { // { text, row（表の行番号）, attrs }
  if (T.src) return T.src.rows.map((r, i) => ({ text: String(r[T.src.col] ?? ''), row: i })).filter(d => d.text.trim());
  const t = $('#tText').value.replace(/\r\n?/g, '\n'), m = $('#sSep').value; return (m === 'all' ? [t] : t.split(m === 'para' ? /\n\s*\n/ : /\n/)).map((x, i) => ({ text: x.trim(), row: i })).filter(d => d.text);
}

// ---- 分析 ----
const posOn = () => [...document.querySelectorAll('#pos input:checked')].map(i => i.value);
const LSK = 'textlab-v1', keep = () => { try { localStorage.setItem(LSK, JSON.stringify({ force: $('#tForce').value, syn: $('#tSyn').value, stop: $('#tStop').value, pos: posOn(), code: T.cd.text })); } catch (e) { } };
let running = false;
async function run() {
  if (running) return; const docs = getDocs(); if (!docs.length) { say('文章がありません。左に貼り付けるか、ファイルを開いてください。'); return; }
  running = true; $('#bRun').disabled = true; keep();
  try {
    const force = TX.lines($('#tForce').value), key = JSON.stringify([force, docs.map(d => d.text)]);
    if (T.key !== key) {
      say('辞書を読み込んでいます…'); const tk = TX.makeTokenizer(await getKuro(), force), tok = []; let t0 = performance.now();
      for (let i = 0; i < docs.length; i++) { tok.push(tk(docs[i].text)); if (performance.now() - t0 > 60) { say(`語に分けています… ${i + 1} / ${docs.length} 件`); await new Promise(r => setTimeout(r)); t0 = performance.now(); } }
      T.tok = tok; T.docs = docs; T.asrc = T.src && { ...T.src }; T.key = key; T.cand = TX.compounds(tok);
    }
    const syn = TX.parseSyn($('#tSyn').value); $('#synBad').innerHTML = syn.bad.length ? `<p class="warn">読み取れない行があります：${esc(syn.bad.slice(0, 3).join('／'))}<br>「友人, 友だち → 友達」の形で書いてください。</p>` : '';
    T.set = { force, syn: syn.map, stop: TX.lines($('#tStop').value), pos: posOn() }; T.corpus = TX.buildCorpus(T.tok, { syn: syn.map, stop: T.set.stop, posOn: T.set.pos }); T.rank = TX.rank(T.corpus.words);
    T.asrc = T.src && { ...T.src }; T.docs = docs; T.net.min = null; T.cl.min = null; T.ld.min = null; T.ld.job = null; T.ld.halt = null; T.off = {}; if (T.kw.w) { const o = T.rank.find(x => x.w === T.kw.w); T.kw.ids = o ? sameWord(o.w) : null; }
    drawCand(); draw(); say(`${docs.length} 件の文章を分析しました。`);
  } catch (e) { console.error(e); say(e.message); }
  running = false; $('#bRun').disabled = false;
}
const sameWord = w => new Set(T.corpus.words.filter(o => o.w === w).map(o => o.i));
function drawCand() {
  const F = new Set(T.set.force), l = T.cand.filter(c => !F.has(c.w)).slice(0, 40);
  $('#cand').innerHTML = l.length ? `<details><summary>候補：続けて使われている名詞（${l.length}）</summary><p class="hint">押すと上に加わります。加えたら「分析する」を押し直してください。</p><div class="chips">${l.map(c => `<button class="btn" data-cand="${esc(c.w)}">${esc(c.w)} ${c.n}</button>`).join('')}</div></details>` : '';
}
function draw() {
  const C = T.corpus, all = T.tok.reduce((s, d) => s + d.filter(t => t.pos !== '記号' && t.s.trim()).length, 0), used = C.words.reduce((s, o) => s + o.tf, 0), sent = TX.units(C, 'sent').length;
  $('#out').innerHTML = `<section class="box"><div class="stats"><span>文書 <b>${C.docs.length}</b> 件</span><span>文 <b>${sent}</b></span><span>総抽出語数 <b>${all}</b></span><span>分析に使う語 <b>${used}</b>（異なり <b>${C.words.length}</b>）</span></div>
    <div class="tabs" role="tablist">${[['freq', '頻出語'], ['kwic', '文脈（KWIC）'], ['net', '共起ネットワーク'], ['feat', '特徴語'], ['ca', '対応分析'], ['cl', 'クラスター'], ['md', '多次元尺度法'], ['cd', 'コーディング'], ['ld', 'トピック'], ['save', '書き出し']].map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${T.tab === k}">${l}</button>`).join('')}</div><div id="pane"></div></section>`;
  pane();
}
function pane() { if (!T.corpus.words.length) { $('#pane').innerHTML = '<p class="warn">分析に使う語がありません。品詞の選び方や、除く語を確かめてください。</p>'; return; } ({ freq: pFreq, kwic: pKwic, net: pNet, feat: pFeat, ca: pCa, cl: pCl, md: pMd, cd: pCd, ld: pLd, save: pSave })[T.tab](); }

// ---- 頻出語 ----
function freqRows() { const q = TX.norm(T.fq.find).trim(); return T.rank.filter(o => (!T.fq.cat || o.cat === T.fq.cat) && (!q || o.w.includes(q))); }
function pFreq() {
  const cats = TX.POS.filter(p => T.corpus.words.some(o => o.cat === p));
  $('#pane').innerHTML = `<div class="row"><label>品詞 <select data-fq="cat"><option value="">すべて</option>${cats.map(c => `<option${c === T.fq.cat ? ' selected' : ''}>${c}</option>`).join('')}</select></label><label>語をさがす <input type="text" data-fq="find" value="${esc(T.fq.find)}" size="12"></label><button class="btn" data-do="copyfreq">上位 50 語の表をコピー（Word 用）</button></div><div id="fqT"></div><p class="hint">出現回数は、その語が使われた延べの回数です。文書数は、その語が 1 回でも出た文書の数です。語を押すと、使われている文脈を見られます。「除く」を押すと、除く語に加わります。</p>`; fqTable();
}
function fqTable() {
  const l = freqRows(), mx = l.length ? l[0].tf : 1, N = T.corpus.docs.length;
  $('#fqT').innerHTML = `<div class="tw"><table><thead><tr><th class="n">順位</th><th>抽出語</th><th>品詞</th><th class="n">出現回数</th><th style="width:26%"></th><th class="n">文書数</th><th class="n">文書の割合</th><th></th></tr></thead><tbody>${l.slice(0, 300).map(o => `<tr><td class="n">${T.rank.findIndex(x => x.tf === o.tf) + 1}</td><td><button class="w" data-word="${esc(o.w)}">${esc(o.w)}</button></td><td>${o.cat}</td><td class="n">${o.tf}</td><td><div class="bar" style="width:${o.tf / mx * 100}%"></div></td><td class="n">${o.df}</td><td class="n">${(o.df / N * 100).toFixed(1)}%</td><td><button class="btn" data-stop="${esc(o.w)}">除く</button></td></tr>`).join('')}</tbody></table></div>${l.length > 300 ? `<p class="hint">${l.length} 語のうち、上位 300 語を表示しています。すべての語は「書き出し」で保存できます。</p>` : l.length ? '' : '<p class="hint">当てはまる語がありません。</p>'}`;
}

// ---- KWIC ----
function kwRows() {
  const k = T.kw; if (!k.ids && !k.q) return []; const R = TX.kwic(T.corpus, k.ids ? { ids: k.ids } : { str: TX.norm(k.q).trim() }, k.span), key = { l1: r => (r.L[0] || {}).s || '', l2: r => (r.L[1] || {}).s || '', r1: r => (r.Z[0] || {}).s || '', r2: r => (r.Z[1] || {}).s || '' }[k.sort];
  if (key) { const n = {}; R.forEach(r => n[key(r)] = (n[key(r)] || 0) + 1); R.sort((a, b) => n[key(b)] - n[key(a)] || (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0) || a.d - b.d); }
  return R;
}
function pKwic() {
  const k = T.kw, R = kwRows(), w = k.ids ? k.w : k.q, co = TX.colloc(R).slice(0, 30), W = T.corpus.words; T.kwR = R;
  $('#pane').innerHTML = `<form class="row" id="kwF"><label>調べる語 <input type="text" id="kwQ" list="kwL" value="${esc(w || '')}" size="14"></label><datalist id="kwL">${T.rank.slice(0, 200).map(o => `<option value="${esc(o.w)}">`).join('')}</datalist><button class="btn">さがす</button><label>前後 <select data-kw="span">${[12, 24, 40, 80].map(n => `<option value="${n}"${n === k.span ? ' selected' : ''}>${n} 文字</option>`).join('')}</select></label><label>並べ替え <select data-kw="sort">${[['no', '出てきた順'], ['l1', '左の 1 語目（多い順）'], ['l2', '左の 2 語目（多い順）'], ['r1', '右の 1 語目（多い順）'], ['r2', '右の 2 語目（多い順）']].map(([v, l]) => `<option value="${v}"${v === k.sort ? ' selected' : ''}>${l}</option>`).join('')}</select></label></form>
  ${!w ? '<p class="hint">語を入れるか、「頻出語」の表で語を押してください。</p>' : !R.length ? `<p class="warn">「${esc(w)}」は見つかりませんでした。</p>` : `<p style="margin:6px 0">「<b>${esc(w)}</b>」 ${R.length} 件${k.ids ? '（活用した形や、まとめた語も含む）' : '（文字のとおりに探しました）'}</p><div class="tw"><table class="kw"><thead><tr><th class="n">文書</th><th class="l">前</th><th></th><th>後</th></tr></thead><tbody>${R.slice(0, 300).map((r, i) => `<tr data-kwr="${i}"><td class="n"><button class="w" title="全文を見る">${T.docs[r.d].row + 1}</button></td><td class="l">${esc(r.l)}</td><td class="m">${esc(r.m)}</td><td>${esc(r.r)}</td></tr>`).join('')}</tbody></table></div><p class="hint">行を押すと、その文書の全文を見られます。${R.length > 300 ? 'はじめの 300 件を表示しています。' : ''}</p>
  ${co.length ? `<h3>前後 5 語以内によく出る語</h3><div class="tw" style="max-height:320px"><table><thead><tr><th>語</th><th class="n">合計</th><th class="n">前</th><th class="n">後</th>${['左5', '左4', '左3', '左2', '左1', '右1', '右2', '右3', '右4', '右5'].map(x => `<th class="n">${x}</th>`).join('')}</tr></thead><tbody>${co.map(o => `<tr><td><button class="w" data-word="${esc(W[o.w].w)}">${esc(W[o.w].w)}</button></td><td class="n">${o.n}</td><td class="n">${o.l}</td><td class="n">${o.r}</td>${[4, 3, 2, 1, 0, 5, 6, 7, 8, 9].map(i => `<td class="n">${o.c[i] || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="hint">左右の位置は、助詞なども 1 語と数えた位置です。表には分析に使う語だけを出しています。</p>` : ''}`}`;
}
function goWord(w) { T.kw.w = w; T.kw.q = w; const s = sameWord(w); T.kw.ids = s.size ? s : null; T.tab = 'kwic'; draw(); }
function showDoc(r) {
  const d = T.docs[r.d], s = T.asrc, k = T.kw, ts = T.corpus.docs[r.d], q = TX.norm(k.q).trim();
  const h = k.ids ? ts.map(t => k.ids.has(t.w) ? `<mark>${esc(t.s)}</mark>` : esc(t.s)).join('') : ts.map(t => t.s).join('').split(q).map(esc).join(`<mark>${esc(q)}</mark>`);
  $('#dlgB').innerHTML = `<h2>${s ? `${d.row + 1} 行目` : `文書 ${d.row + 1}`}</h2>${s ? `<p class="hint">${s.cols.map((c, j) => j === s.col ? '' : `${esc(c)}：${esc(s.rows[d.row][j] ?? '')}`).filter(Boolean).slice(0, 12).join('　')}</p>` : ''}<p style="white-space:pre-wrap">${h}</p>`; $('#dlg').showModal();
}

// ---- 共起ネットワーク ----
const NETC = ['#9ed0e0', '#f6c49a', '#c3dc9f', '#d3bde8', '#f3b3c1', '#f2de8d', '#a9ddcf', '#c9cfd6', '#e5c7a8', '#b9c6f0'];
function netCalc() {
  const n = T.net, auto = () => { let m = 2; while (T.rank.filter(o => o.tf >= m).length > 75) m++; return m; }; if (n.min == null) n.min = auto();
  const ids = T.rank.filter(o => o.tf >= n.min).slice(0, 300).map(o => o.i), G = n.link === 'wg' ? getG() : null, key = JSON.stringify([n.unit, n.coef, n.min, n.k, n.size, n.seed, G && T.grp]);
  if (n.key === key && n.of === T.corpus) return n.res;
  const U = TX.units(T.corpus, n.unit), E = G ? TX.groupEdges(T.corpus, G, ids, n.coef) : TX.cooc(U, ids, n.coef).E, te = TX.topEdges(E, n.k), nd = [...new Set(te.flatMap(e => [e.a, e.b]))].sort((a, b) => a - b), p = new Map(nd.map((w, i) => [w, i])), ed = te.map(e => ({ i: p.get(e.a), j: p.get(e.b), v: e.v, n: e.n }));
  const W = T.corpus.words, I = nd.map(i => i < 0 ? { w: G.lab[-1 - i], g: -1 - i, tf: G.n[-1 - i] } : W[i]), mx = Math.max(...I.filter(o => o.g == null).map(o => o.tf), 1), fs = 15 * n.size / 100, R = I.map(o => { const r = o.g != null ? fs * .9 + 4 : 7 + 21 * Math.sqrt(o.tf / mx), lw = (o.g != null ? 1.25 : 1) * [...o.w].reduce((s, c) => s + (c.charCodeAt(0) < 256 ? .6 : 1), 0) * fs; return { r, hw: Math.max(r, lw / 2) + (o.g != null ? 8 : 2), hh: Math.max(r, fs / 2 + 2) }; });
  const L = nd.length ? TX.layout(nd.length, ed, R, n.seed) : null, g = G ? I.map((o, i) => { if (o.g != null) return o.g; const l = [...new Set(ed.filter(e => e.i === i || e.j === i).map(e => I[e.i === i ? e.j : e.i].g))]; return l.length === 1 ? l[0] : -1; }) : TX.communities(nd.length, ed);
  n.key = key; n.of = T.corpus; n.pick = null; return n.res = { nd, ed, R, L, g, I, G, q: TX.modularity(nd.length, ed, g), bt: TX.betweenness(nd.length, ed), ids, fs, all: E, units: U.length };
}
function netSvg() {
  const { nd, ed, R, L, g, bt, fs, I, G } = netCalc(), n = T.net, mx = Math.max(...ed.map(e => e.v)), mn = Math.min(...ed.map(e => e.v)), bm = Math.max(...bt, 1e-9), pad = 12;
  const mix = t => { const a = [255, 255, 255], b = [226, 120, 60]; return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`; }, col = i => G ? g[i] < 0 ? '#ffffff' : NETC[g[i] % NETC.length] : n.color === 'com' ? NETC[g[i] % NETC.length] : n.color === 'bet' ? mix(bt[i] / bm) : '#ffffff';
  const x0 = Math.min(...nd.map((_, i) => L.X[i] - R[i].hw)) - pad, x1 = Math.max(...nd.map((_, i) => L.X[i] + R[i].hw)) + pad, y0 = Math.min(...nd.map((_, i) => L.Y[i] - R[i].hh)) - pad, y1 = Math.max(...nd.map((_, i) => L.Y[i] + R[i].hh)) + pad, f = v => v.toFixed(1);
  return `<svg class="chart" xmlns="http://www.w3.org/2000/svg" viewBox="${f(x0)} ${f(y0)} ${f(x1 - x0)} ${f(y1 - y0)}" role="img" aria-label="共起ネットワーク：${nd.length} 語、${ed.length} 本の線">${ed.map((e, k) => `<line data-e="${k}" x1="${f(L.X[e.i])}" y1="${f(L.Y[e.i])}" x2="${f(L.X[e.j])}" y2="${f(L.Y[e.j])}" stroke="#7d8b88" stroke-width="${f(.8 + 3.2 * (mx > mn ? (e.v - mn) / (mx - mn) : .4))}"${!G && n.color === 'com' && g[e.i] !== g[e.j] ? ' stroke-dasharray="4 4"' : ''}/>`).join('')}${n.val ? ed.map((e, k) => `<text data-v="${k}" text-anchor="middle" x="${f((L.X[e.i] + L.X[e.j]) / 2)}" y="${f((L.Y[e.i] + L.Y[e.j]) / 2)}" style="font-size:${f(fs * .72)}px;fill:#a3480f;font-family:Arial,sans-serif;paint-order:stroke;stroke:#ffffff;stroke-width:2.5px">${f3(e.v)}</text>`).join('') : ''}${nd.map((w, i) => `<g class="nd" data-n="${i}" transform="translate(${f(L.X[i])},${f(L.Y[i])})"><title>${esc(I[i].w)}：${I[i].tf} ${I[i].g != null ? '件' : '回'}</title>${I[i].g != null ? `<rect x="${f(-R[i].hw)}" y="${f(-R[i].r)}" width="${f(R[i].hw * 2)}" height="${f(R[i].r * 2)}" rx="3" fill="${col(i)}" stroke="#1b2624" stroke-width="2"/>` : `<circle r="${f(R[i].r)}" fill="${col(i)}" stroke="#5b6b67" stroke-width="1"/>`}<text text-anchor="middle" dy=".35em" style="font-size:${f(I[i].g != null ? fs * 1.15 : fs)}px;${I[i].g != null ? 'font-weight:700;' : ''}fill:#1b2624;font-family:'Hiragino Sans','Yu Gothic','Meiryo',sans-serif;paint-order:stroke;stroke:#ffffff;stroke-width:2.5px;stroke-linejoin:round">${esc(I[i].w)}</text></g>`).join('')}</svg>`;
}
const COEFN = { jaccard: 'Jaccard 係数', dice: 'Dice 係数', simpson: 'Simpson 係数', cosine: 'コサイン係数' };
function pNet() {
  const n = T.net; if (n.link === 'wg' && !getG()) { n.link = 'ww'; $('#pane').innerHTML = noGrp() + '<button class="btn" data-tab="net">語と語の図に戻る</button>'; return; }
  const r = netCalc(), G = r.G, sel = (k, o) => `<select data-net="${k}">${o.map(([v, l]) => `<option value="${v}"${v === n[k] ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
  const m = r.nd.length, dens = m > 1 ? r.ed.length / (m * (m - 1) / 2) : 0, few = r.ed.filter(e => e.n === 1).length;
  $('#pane').innerHTML = `<div class="row"><label>つなぐもの ${sel('link', [['ww', '語と語'], ['wg', '語とグループ']])}</label>${G ? grpSel() : `<label>集計の単位 ${sel('unit', [['doc', '文書（1 件ごと）'], ['sent', '文ごと']])}</label>`}<label>強さの指標 ${sel('coef', Object.entries(COEFN))}</label><label>出現回数が <input type="number" min="1" data-net="min" value="${n.min}"> 回以上の語</label><label>線は強い順に <input type="number" min="5" max="400" data-net="k" value="${n.k}"> 本</label></div>
  <div class="row">${G ? '' : `<label>色 ${sel('color', [['com', '語のまとまり'], ['bet', '媒介中心性'], ['none', 'なし（白黒）']])}</label>`}<label>文字の大きさ <input type="range" min="70" max="200" step="10" data-net="size" value="${n.size}"></label><label><input type="checkbox" data-net="val"${n.val ? ' checked' : ''}> 線に数値を出す</label><button class="btn" data-do="reseed">配置を変える</button><button class="btn" data-do="netcopy">図をコピー</button><button class="btn" data-do="netpng">PNG で保存</button><button class="btn" data-do="netsvg">SVG で保存</button></div>
  ${G ? grpNote(G) : ''}${m ? `<div class="net" id="net">${netSvg()}</div><p class="hint">語 ${m}　線 ${r.ed.length}${G ? '' : `　密度 ${f3(dens)}`}　${COEFN[n.coef]} ${f3(r.ed[r.ed.length - 1].v)} 以上${G ? '' : `　モジュラリティ ${f3(r.q)}`}　（${G || n.unit === 'doc' ? '文書' : '文'} ${G ? G.N : r.units} を集計。対象の語 ${r.ids.length}）</p>
  ${few > r.ed.length / 3 ? `<p class="warn">${r.ed.length} 本の線のうち ${few} 本は、いっしょに出たのが 1 回だけです。偶然のことが多いので、出現回数の下限を上げるか、データを増やすと安定します。</p>` : ''}${T.rank.filter(o => o.tf >= n.min).length > 300 ? '<p class="warn">対象の語が多いため、上位 300 語で計算しています。</p>' : ''}
  <p class="hint">円の大きさは出現回数、線の太さはつながりの強さです。${G ? '四角がグループです。色のついた語は 1 つのグループだけと、白い語は 2 つ以上のグループとつながっています。' : n.color === 'com' ? '同じ色は、互いによくつながる語のまとまりです（点線は、違うまとまりをまたぐ線）。' : n.color === 'bet' ? '色が濃いほど、ほかの語どうしを橋わたしする位置にある語です（媒介中心性）。' : ''}円どうしの近さには意味がなく、線の有無を見ます。円はドラッグで動かせ、押すと文脈を見られます。</p>
  <h3>つながりの強い組</h3><div class="tw" style="max-height:320px"><table><thead><tr><th>${G ? 'グループ' : '語'}</th><th>語</th><th class="n">いっしょに出た数</th><th class="n">${COEFN[n.coef]}</th></tr></thead><tbody>${r.ed.slice(0, 100).map(e => `<tr><td>${esc(r.I[G ? e.j : e.i].w)}</td><td>${esc(r.I[G ? e.i : e.j].w)}</td><td class="n">${e.n}</td><td class="n">${f3(e.v)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="warn">いっしょに出ている語がありません。出現回数の下限を下げるか、集計の単位を「文書」にしてください（全体で 1 件のときは「文ごと」にします）。</p>'}`;
}

// ---- 書き出し ----
function pSave() {
  const top = Math.min(50, T.rank.length);
  $('#pane').innerHTML = `<h3 style="margin-top:0">結果を Excel で保存</h3><p class="hint">抽出語の一覧、共起の強さ、いま開いている KWIC、特徴語とグループの比較、対応分析の座標、クラスター、コーディング、トピック（計算したとき）、使った設定を、シートに分けて保存します。</p><button class="btn" data-do="xlsx">結果を保存（.xlsx）</button>
  <h3>ブラウザ統計ラボで分析するデータを保存</h3><p class="hint">元の表に、語ごとの列を加えた CSV です。コーディングの規則があれば「コード_名前」（1／0）、トピックを計算していればトピックの割合の列も入ります（${(n => n.length ? `いま入る列：${n.map(x => esc(x[0])).join('、')}` : 'いまはどちらもありません')(extraCols())}）。語の使われ方を性別や学年で比べたり、尺度の得点との関係を調べたりできます。</p><div class="row"><label>上位 <input type="number" id="mxN" min="1" max="${T.rank.length}" value="${top}"> 語</label><label>値 <select id="mxV"><option value="bin">使ったか（1／0）</option><option value="tf">出現回数</option></select></label><button class="btn" data-do="csv">データを保存（.csv）</button></div><p class="hint">CSV には元の列（文章を含む）も入ります。個人が分かる内容が含まれていないか、渡す前に確かめてください。</p>`;
}
function resultBook() {
  const W = T.corpus.words, r = netCalc(), S = T.set, k = T.kw, kr = kwRows(), sh = [{ name: '抽出語', rows: [['順位', '抽出語', '品詞', '出現回数', '文書数'], ...T.rank.map(o => [T.rank.findIndex(x => x.tf === o.tf) + 1, o.w, o.cat, o.tf, o.df])], widths: [8, 20, 14, 12, 10] },
    { name: '共起', rows: [['語1', r.G ? 'グループ' : '語2', 'いっしょに出た数', COEFN[T.net.coef]], ...r.all.slice(0, 5000).map(e => [W[e.a].w, e.b < 0 ? r.G.names[-1 - e.b] : W[e.b].w, e.n, +e.v.toFixed(6)])], widths: [18, 18, 16, 16] }];
  if (kr.length) sh.push({ name: 'KWIC', rows: [['文書', '前', '語', '後'], ...kr.map(x => [T.docs[x.d].row + 1, x.l, x.m, x.r])], widths: [8, 50, 14, 50] });
  sh.push({ name: '設定', rows: [['項目', '内容'], ['データ', T.asrc ? `${T.asrc.name}（${T.asrc.cols[T.asrc.col]}）` : '貼り付けた文章'], ['文書数', T.docs.length], ['1つの語として扱う語', S.force.join('、')], ['同じ語にまとめる', [...S.syn].map(([a, b]) => `${a}→${b}`).join('、')], ['除く語', S.stop.join('、')], ['分析に使う品詞', S.pos.join('、')], ['共起の集計単位', r.G || T.net.unit === 'doc' ? '文書' : '文'], ['共起の対象', `出現回数 ${T.net.min} 回以上（${r.ids.length} 語）`], ['語の切り分け', 'kuromoji.js 0.1.2／mecab-ipadic-2.7.0-20070801'], ...set2(), ...set3()], widths: [24, 80] });
  sh.splice(sh.length - 1, 0, ...book2(), ...book3()); return sh;
}
function dataCsv(N, mode) {
  const top = T.rank.slice(0, N), cnt = T.corpus.docs.map(d => { const m = new Map(); d.forEach(t => t.w >= 0 && m.set(t.w, (m.get(t.w) || 0) + 1)); return m; }), s = T.asrc, base = s ? s.cols : ['文章'], used = new Set(base), nm = x => { let k = x, i = 2; while (used.has(k)) k = `${x}_${i++}`; used.add(k); return k; }, ex = extraCols();
  const head = [...base, nm('語数'), ...top.map(o => nm('語_' + o.w)), ...ex.map(x => nm(x[0]))], n = T.tok.map(d => d.filter(t => t.pos !== '記号' && t.s.trim()).length), at = new Map(T.docs.map((d, i) => [d.row, i]));
  const src = s ? s.rows.map((r, i) => [r, at.get(i)]) : T.docs.map((d, i) => [[d.text], i]); // 文章が空の行は、語の列を欠損（空）にする
  return cbCsv([head, ...src.map(([r, i]) => [...base.map((_, j) => r[j] ?? ''), ...(i == null ? ['', ...top.map(() => ''), ...ex.map(() => '')] : [n[i], ...top.map(o => { const c = cnt[i].get(o.i) || 0; return mode === 'bin' ? +(c > 0) : c; }), ...ex.map(x => x[1](i))])])]);
}
async function act(a, b) {
  const lab = b.textContent, done = t => { b.textContent = t; setTimeout(() => b.textContent = lab, 2600); }, svg = () => { const d = document.createElement('div'); d.innerHTML = curSvg(); return d.firstChild; };
  try {
    if (a === 'reseed') { T.net.seed++; pNet(); return; }
    if (a.startsWith('copy')) { const [H, rows, al = 1] = COPY3[a] ? COPY3[a]() : a === 'copyfreq' ? [['抽出語', '品詞', '出現回数', '文書数'], freqRows().slice(0, 50).map(o => [o.w, o.cat, o.tf, o.df])] : (({ G, F }) => [['グループ', '特徴語', '使った割合', 'Jaccard 係数'], G.names.flatMap((g, k) => F.top[k].slice(0, 10).map((r, i) => [i ? '' : g, T.corpus.words[r.i].w, pct(r.doc[k] / G.n[k]), f3(r.j[k])]))])(ftCalc()), B = '1px solid #000', td = (x, i, s = '') => `<td style="padding:2px 10px;text-align:${i > al ? 'right' : 'left'};${s}">${esc(x)}</td>`; const html = `<table style="border-collapse:collapse;border-top:${B};border-bottom:${B};color:#000">${[`<tr>${H.map((x, i) => td(x, i, `border-top:${B};border-bottom:${B}`)).join('')}</tr>`, ...rows.map((r, k) => `<tr>${r.map((x, i) => td(x, i, k === rows.length - 1 ? `border-bottom:${B}` : '')).join('')}</tr>`)].join('')}</table>`, tx = [H, ...rows].map(r => r.join('\t')).join('\n'); await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([tx], { type: 'text/plain' }) })]); done('コピーしました'); }
    if (a === 'netcopy') { await navigator.clipboard.write([new ClipboardItem({ 'image/png': svgToPng(svg()) })]); done('コピーしました'); }
    if (a === 'netpng') { await saveFile(`${FIGN[T.tab]}_${stampT()}.png`, await svgToPng(svg())); done('保存しました'); }
    if (a === 'netsvg') { await saveFile(`${FIGN[T.tab]}_${stampT()}.svg`, new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + svgForFile(svg())], { type: 'image/svg+xml' })); done('保存しました'); }
    if (a === 'xlsx') { await saveFile(`テキスト分析_${stampT()}.xlsx`, xlsxMulti(resultBook())); done('保存しました'); }
    if (a === 'csv') { await saveFile(`テキスト分析データ_${stampT()}.csv`, new Blob([dataCsv(Math.max(1, Math.min(T.rank.length, +$('#mxN').value || 50)), $('#mxV').value)], { type: 'text/csv;charset=utf-8' })); done('保存しました'); }
  } catch (e) { console.error(e); done('できませんでした'); }
}

// ---- 操作 ----
$('#pos').innerHTML = TX.POS.filter(p => p !== 'その他').map(p => `<label><input type="checkbox" value="${p}"> ${p}</label>`).join('');
const setPos = l => document.querySelectorAll('#pos input').forEach(i => i.checked = l.includes(i.value)); setPos(TX.POS_ON);
try { const s = JSON.parse(localStorage.getItem(LSK) || 'null'); if (s) { $('#tForce').value = s.force || ''; $('#tSyn').value = s.syn || ''; $('#tStop').value = s.stop || ''; if (Array.isArray(s.pos) && s.pos.length) setPos(s.pos); } } catch (e) { }
const addLine = (id, w) => { const e = $(id); if (!TX.lines(e.value).includes(w)) e.value = (e.value.trim() ? e.value.trimEnd() + '\n' : '') + w; };
document.addEventListener('click', e => {
  const t = e.target, c = (k, s = t.closest(`[data-${k}]`)) => s && s.dataset[k]; let v;
  if (t.id === 'bFile') $('#fFile').click(); else if (t.id === 'bSample') { setTable(SAMPLE, '例：学生生活の自由記述（架空）'); run(); } else if (t.id === 'bBack') { T.src = null; drawSrc(); } else if (t.id === 'bRun') run(); else if (t.id === 'bPos') setPos(TX.POS_ON); else if (t.id === 'dlgX' || t.id === 'dlg') $('#dlg').close();
  else if ((v = c('cand'))) { addLine('#tForce', v); t.remove(); } else if ((v = c('stop'))) { addLine('#tStop', v); const y = $('#fqT .tw').scrollTop; run().then(() => { const w = $('#fqT .tw'); if (w) w.scrollTop = y; }); }
  else if ((v = c('word'))) goWord(v); else if ((v = c('tab'))) { T.tab = v; draw(); } else if ((v = c('kwr'))) showDoc(T.kwR[+v]); else if ((v = c('do'))) act(v, t.closest('[data-do]'));
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'fFile') { const f = t.files[0]; t.value = ''; if (f) openText(f); } else if (t.id === 'sCol') { T.src.col = +t.value; drawSrc(); }
  else if (d.fq === 'cat') { T.fq.cat = t.value; fqTable(); } else if (d.kw) { T.kw[d.kw] = d.kw === 'span' ? +t.value : t.value; pKwic(); }
  else if (d.net) { const k = d.net; T.net[k] = k === 'val' ? t.checked : k === 'min' ? Math.max(1, Math.round(+t.value) || 1) : k === 'k' ? Math.max(5, Math.min(400, Math.round(+t.value) || 60)) : k === 'size' ? +t.value : t.value; pNet(); }
});
document.addEventListener('input', e => { if (e.target.dataset.fq === 'find') { T.fq.find = e.target.value; fqTable(); } });
document.addEventListener('submit', e => { if (e.target.id === 'kwF') { e.preventDefault(); const w = TX.norm($('#kwQ').value).trim(); if (w) goWord(w); } });
{ let g = null; const at = e => { const s = $('#net svg'), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(s.getScreenCTM().inverse()); return p; };
  document.addEventListener('pointerdown', e => { const n = e.target.closest('#net .nd'); if (!n) return; const i = +n.dataset.n, p = at(e), L = T.net.res.L; g = { i, n, dx: L.X[i] - p.x, dy: L.Y[i] - p.y, x: e.clientX, y: e.clientY, mv: false }; e.preventDefault(); });
  document.addEventListener('pointermove', e => { if (!g) return; if (!g.mv && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 4) return; g.mv = true; const p = at(e), r = T.net.res, i = g.i, s = $('#net svg'); r.L.X[i] = p.x + g.dx; r.L.Y[i] = p.y + g.dy; g.n.setAttribute('transform', `translate(${r.L.X[i]},${r.L.Y[i]})`); r.ed.forEach((q, k) => { if (q.i !== i && q.j !== i) return; const l = s.querySelector(`[data-e="${k}"]`), v = s.querySelector(`[data-v="${k}"]`); l.setAttribute('x1', r.L.X[q.i]); l.setAttribute('y1', r.L.Y[q.i]); l.setAttribute('x2', r.L.X[q.j]); l.setAttribute('y2', r.L.Y[q.j]); if (v) { v.setAttribute('x', (r.L.X[q.i] + r.L.X[q.j]) / 2); v.setAttribute('y', (r.L.Y[q.i] + r.L.Y[q.j]) / 2); } }); });
  document.addEventListener('pointerup', () => { if (!g) return; const k = g; g = null; if (k.mv) $('#net').innerHTML = netSvg(); else if (T.net.res.nd[k.i] >= 0) goWord(T.corpus.words[T.net.res.nd[k.i]].w); });
  document.addEventListener('pointercancel', () => { g = null; }); }
