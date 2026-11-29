// ===== 過去の解析の状態（データ・設定・結果ツリー）を保存して呼び出す =====
// このブラウザの IndexedDB（statlab-sessions）に保存する。外には送らない。
// 開くたびに新しいセッションになり、変更があると自動で保存する（自動保存は新しい順に 10 件まで）。名前をつけて保存したものは、消すまで残る。
// var にするのは、起動時（このファイルより前のコード）から sessTouch が呼ばれても止まらないようにするため
var SESS = { id: 'auto-' + Date.now(), started: false, dirty: false, timer: 0, confirmDel: '' };
function sessDb() { return new Promise((res, rej) => { const rq = indexedDB.open('statlab-sessions', 1); rq.onupgradeneeded = () => rq.result.createObjectStore('s', { keyPath: 'id' }); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); }); }
async function sessAll() {
  try { const db = await sessDb(); return await new Promise(res => { const rq = db.transaction('s').objectStore('s').getAll(); rq.onsuccess = () => res(rq.result.sort((a, b) => b.time - a.time)); rq.onerror = () => res([]); }); }
  catch (e) { return []; }
}
async function sessWrite(fn) { const db = await sessDb(); return new Promise((res, rej) => { const tx = db.transaction('s', 'readwrite'); fn(tx.objectStore('s')); tx.oncomplete = () => res(true); tx.onerror = () => rej(tx.error); }); }
function sessResults() {
  return [...document.querySelectorAll('#results article.res')].reverse().map(a => ({
    title: a.dataset.title, html: a.querySelector('.body')?.innerHTML || '', r: a.querySelector('.rcode pre')?.textContent || null,
    vids: [...a.querySelectorAll('header a.vid')].map(x => (x.getAttribute('href') || '').split('#')[1]).filter(Boolean), meta: a.querySelector('header .meta')?.textContent || '' }));
}
function sessSnapshot(id, name) {
  const res = sessResults();
  return { id, name: name || '', time: Date.now(), auto: id.startsWith('auto-'), file: state.db?.file || (setupCfg.sample ? '練習用のデータ' : ''), fmt: state.fmt, nres: res.length, titles: res.slice(-3).map(r => r.title), state: JSON.parse(JSON.stringify(state)), results: res };
}
async function sessSaveAuto() {
  if (!SESS.started || !SESS.dirty) return; SESS.dirty = false;
  if (!state.db?.file && !setupCfg.sample && !document.querySelector('#results article.res')) return; // 例のデータを見ただけのときは残さない
  try { await sessWrite(st => st.put(sessSnapshot(SESS.id))); const autos = (await sessAll()).filter(s => s.auto); if (autos.length > 10) await sessWrite(st => autos.slice(10).forEach(s => st.delete(s.id))); } catch (e) { }
}
// 変更があったら少し待って自動保存（save() と結果ツリーの変化から呼ばれる）
function sessTouch() { if (!SESS || !SESS.started) return; SESS.dirty = true; clearTimeout(SESS.timer); SESS.timer = setTimeout(sessSaveAuto, 1500); }
addEventListener('pagehide', () => { sessSaveAuto(); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sessSaveAuto(); });
function sessClearResults() { $('#results').innerHTML = '<p class="empty">解析パネルのボタンを押すと、ここに結果が積み重なります。</p>'; renderToc(); }
function sessNew() {
  // データだけを初めの状態に戻す（解析の設定 state.opt は、起動時に入る既定値ごと残す）
  const f = freshState(); ['indep', 'paired', 'bivar', 'table'].forEach(k => { state[k] = f[k]; });
  state.db = makeDbSample(); if (!state.db.semModel) state.db.semModel = emptySemModel(); delete state.opt.pick; state.fmt = 'db'; setupCfg.sample = false; setupSave(); save(); renderAll(); sessClearResults();
  SESS.id = 'auto-' + Date.now(); SESS.started = true; SESS.dirty = false;
}
function sessRestore(rec) {
  state = JSON.parse(JSON.stringify(rec.state)); state.opt = state.opt || {}; save(); renderAll(); sessClearResults();
  (rec.results || []).forEach(r => addResult(r, true));
  SESS.id = 'auto-' + Date.now(); SESS.started = true; SESS.dirty = false; // 呼び出したものはそのまま残し、ここからの変更は新しい記録に保存する
}
function sessWhen(t) { const d = new Date(t), p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`; }
function sessDesc(s) { return `${s.file ? esc(s.file) : (s.state?.db ? '入力したデータ' : '例のデータ')}・結果 ${s.nres} 件${s.titles && s.titles.length ? `（${s.titles.map(esc).join('、')}${s.nres > 3 ? ' ほか' : ''}）` : ''}`; }
function sessListHtml(list) {
  if (!list.length) return '<p class="hint">保存された状態はまだありません。解析をすると自動で保存されます。</p>';
  return `<div class="sslist">${list.map(s => `<div class="ssrow"><div class="ssinfo"><b>${s.auto ? '自動保存' : '📌 ' + esc(s.name || '名前なし')}</b><span class="hint">${sessWhen(s.time)}</span><div class="ssdesc">${sessDesc(s)}</div></div>
    <button class="btn primary" data-ss="load" data-id="${esc(s.id)}">呼び出す</button><button class="btn" data-ss="del" data-id="${esc(s.id)}">${SESS.confirmDel === s.id ? '本当に削除' : '削除'}</button></div>`).join('')}</div>`;
}
// 「はじめの設定」の最初の画面（開くたび）と、「保存・呼び出し」の画面
async function sessRenderInto(box, mode) {
  const list = await sessAll(), last = list[0];
  const head = `<div class="suhead"><b>${mode === 'start' ? 'はじめの設定' : '解析の状態の保存・呼び出し'}</b><span class="hint">${mode === 'start' ? 'どこから始めますか？' : ''}</span><button class="btn" data-su="${mode === 'start' ? 'startclose' : 'close'}" aria-label="閉じる">×</button></div>`;
  let body = '';
  if (mode === 'start') body = `<h3>どこから始めますか？</h3>
    <div class="sschoice"><button class="btn primary big" data-ss="new"><b>新しく始める</b><span>データを読み込むところから（前回のデータや結果は表示しません）</span></button>
    ${last ? `<button class="btn big" data-ss="load" data-id="${esc(last.id)}"><b>前回の続きから</b><span>${sessWhen(last.time)}　${sessDesc(last)}</span></button>` : (state.db?.file ? `<button class="btn big" data-su="startclose"><b>前回のデータのまま続ける</b><span>${esc(state.db.file)}（結果ツリーは保存されていません）</span></button>` : '')}</div>
    <h4>保存した状態・過去の状態から選ぶ</h4>${sessListHtml(list)}
    <p class="hint">状態（データ・設定・結果ツリー）は、このブラウザの中だけに保存されます（自動保存は新しい順に 10 件まで、📌 は名前をつけて保存したもの）。別のパソコンやブラウザには引き継がれません。</p>`;
  else body = `<h3>今の状態に名前をつけて保存</h3>
    <div class="suact"><input id="ssName" placeholder="例：卒論データ 11/30 因子分析まで" value="${esc((state.db?.file || '解析') + ' ' + sessWhen(Date.now()).slice(5))}" style="flex:1;min-width:220px"><button class="btn primary" data-ss="savenamed">保存する</button></div>
    <p class="hint">データ・設定・結果ツリーの内容がそのまま保存され、次に開いたとき「はじめの設定」から呼び出せます。</p>
    <h4>保存した状態・過去の状態</h4>${sessListHtml(list)}`;
  box.innerHTML = head + `<div class="subody">${body}</div>${SU.msg ? `<p class="sumsg">${esc(SU.msg)}</p>` : ''}`;
}
document.addEventListener('click', async e => {
  if (e.target.closest('#sessBtn')) { SU.msg = ''; setupOpen('sess'); return; }
  const b = e.target.closest('[data-ss]'); if (!b) return; const a = b.dataset.ss, id = b.dataset.id;
  if (a === 'new') { sessNew(); SU.msg = ''; SU.step = 0; setupRender(); return; }
  if (a === 'load') { const rec = (await sessAll()).find(s => s.id === id); if (!rec) return; sessRestore(rec); setupCfg.seen = true; setupSave(); setupClose(); return; }
  if (a === 'del') { if (SESS.confirmDel !== id) { SESS.confirmDel = id; setupRender(); return; } SESS.confirmDel = ''; try { await sessWrite(st => st.delete(id)); } catch (err) { } SU.msg = '削除しました。'; setupRender(); return; }
  if (a === 'savenamed') { const nm = (document.getElementById('ssName')?.value || '').trim() || '名前なし'; try { await sessWrite(st => st.put(sessSnapshot('named-' + Date.now(), nm))); SU.msg = `「${nm}」として保存しました。`; } catch (err) { SU.msg = '保存できませんでした（ブラウザの保存領域が使えない可能性があります）。'; } setupRender(); return; }
});
// 結果ツリーの見出しに「保存・呼び出し」ボタン
document.getElementById('clearRes')?.insertAdjacentHTML('beforebegin', '<button class="btn" id="sessBtn" title="データ・設定・結果ツリーを保存したり、過去の状態を呼び出したりします">保存・呼び出し</button>');
