// ===== パス図の保存：画像（PNG・SVG）と、あとで続きを編集できるファイル（.json）=====
const SEM_FILE = { app: 'browser-stat-lab', type: 'sem-model', version: 1 };
const semStamp = () => { const d = new Date(), p = v => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`; };
const semFileName = ext => `${safeName('パス図_' + (state.db.semModel.nodes.filter(n => n.kind === 'lat').map(n => n.name).join('_') || 'パス解析'))}_${semStamp()}.${ext}`;
function semSaveMenu() {
  return `<details class="semsave" id="seSave"><summary class="btn">保存・開く ▾</summary><div class="semsavebox">
    <button class="btn" data-se="savepng">画像で保存（PNG）<small>Word・PowerPoint・論文に貼る</small></button>
    <button class="btn" data-se="savesvg">画像で保存（SVG）<small>拡大しても粗くならない。Illustrator などで編集</small></button>
    <button class="btn" data-se="savefile">編集用ファイルで保存（⌘/Ctrl＋S）<small>あとで開いて、続きを編集できる（.json。データは含まない）</small></button>
    <button class="btn" data-se="openfile">編集用ファイルを開く<small>保存したパス図を呼び出す</small></button></div></details><input type="file" id="seOpenF" accept=".json,application/json" hidden>`;
}
function semFigureSvg() { // いま見えている図（選択の印などは除く）
  const m = state.db.semModel, box = document.createElement('div');
  box.innerHTML = semSvg(m, { fit: semCurFit(), std: state.opt.semStd, fitShow: m.fitShow, indShow: m.indShow, boot: SE.boot }); return box.querySelector('svg');
}
async function semSaveAs(ext) {
  const m = state.db.semModel; if (!m.nodes.length) { alert('保存するパス図がありません。先に変数を置いてください。'); return; }
  const name = semFileName(ext), T = { png: ['PNG 画像', 'image/png'], svg: ['SVG 画像', 'image/svg+xml'], json: ['パス図（編集用）', 'application/json'] }[ext];
  const make = async () => ext === 'png' ? svgToPng(semFigureSvg()) : new Blob([ext === 'svg' ? '<?xml version="1.0" encoding="UTF-8"?>\n' + svgForFile(semFigureSvg()) : JSON.stringify({ ...SEM_FILE, saved: new Date().toISOString(), model: m }, null, 1)], { type: T[1] });
  try {
    let saved = name;
    if (rlinkFsOK() && typeof window.showSaveFilePicker === 'function') { // Chrome・Edge：保存先と名前を選べる
      let h; try { h = await window.showSaveFilePicker({ id: 'statlab-sem', suggestedName: name, types: [{ description: T[0], accept: { [T[1]]: ['.' + ext] } }] }); } catch (e) { if (e && e.name === 'AbortError') return; throw e; }
      const data = await make(), w = await h.createWritable(); await w.write(data); await w.close(); saved = h.name;
    } else await saveFile(name, await make());
    semSay(`「${saved}」を保存しました。${ext === 'json' ? '「保存・開く」の「編集用ファイルを開く」から、続きを編集できます。' : ''}`);
  } catch (e) { alert(e && e.code === 'declined' ? '保存をやめました。' : '保存できませんでした：' + (e && (e.message || e.name) || e)); }
}
// ----- 開く：ファイルの中身は、決まった形のものだけを取り出して組み立て直す -----
function semModelFromFile(obj) {
  const bad = t => { throw new Error(t); };
  if (!obj || obj.type !== SEM_FILE.type || !obj.model || !Array.isArray(obj.model.nodes) || !Array.isArray(obj.model.edges)) bad('パス図の編集用ファイルではないようです（「編集用ファイルで保存」で作った .json を選んでください）。');
  if (obj.version > SEM_FILE.version) bad('新しい版で保存されたファイルです。ページを読み込み直してから、もう一度開いてください。');
  const build = (s, deep) => {
    const m = emptySemModel(), map = {}, num = v => typeof v === 'number' && isFinite(v), names = new Set(), str = v => String(v).slice(0, 200);
    s.nodes.forEach(n => { if (!n || !['lat', 'obs'].includes(n.kind) || !num(n.x) || !num(n.y) || n.name == null) bad('ファイルの中の変数を読めませんでした。');
      const o = { id: 'n' + m.nid++, name: str(n.name), kind: n.kind, x: n.x, y: n.y }; if (names.has(o.name)) bad(`同じ名前の変数（${o.name}）が 2 つあります。`); names.add(o.name); map[n.id] = o.id;
      ['rx', 'ry', 'w', 'h', 'fk'].forEach(k => { if (num(n[k]) && n[k] > 0) o[k] = n[k]; }); if (num(n.errAng)) o.errAng = n.errAng; if (n.ph) o.ph = true; m.nodes.push(o); });
    s.edges.forEach(e => { if (!e || !['path', 'cov'].includes(e.type) || !map[e.from] || !map[e.to]) bad('ファイルの中の矢印を読めませんでした。');
      const o = { id: 'e' + m.nid++, type: e.type, from: map[e.from], to: map[e.to], fix: num(e.fix) ? e.fix : null }; if (num(e.bend)) o.bend = e.bend; if (Array.isArray(e.lo) && e.lo.length === 2 && e.lo.every(num)) o.lo = [...e.lo]; m.edges.push(o); });
    m.autoCov = s.autoCov !== false; ['latK', 'obsK', 'fontK', 'coefK', 'fitK', 'fitCols'].forEach(k => { if (num(s[k]) && s[k] > 0) m[k] = s[k]; });
    if (s.fontFollow === false) m.fontFollow = false; if (s.fitBold) m.fitBold = true; ['fontFam', 'fitFam'].forEach(k => { if (Object.keys(SEM_FONTS).includes(s[k])) m[k] = s[k]; });
    ['fitPos', 'indPos'].forEach(k => { if (Array.isArray(s[k]) && s[k].length === 2 && s[k].every(num)) m[k] = [...s[k]]; }); if (s.boxFixed) m.boxFixed = { fitPos: !!s.boxFixed.fitPos, indPos: !!s.boxFixed.indPos };
    if (Array.isArray(s.fitShow)) m.fitShow = SEM_FIT_KEYS.filter(k => s.fitShow.includes(k));
    if (Array.isArray(s.indShow)) m.indShow = s.indShow.map(k => String(k).split('>').map(i => i === '計' ? i : map[i] || '').join('>')).filter(k => !/(^|>)(>|$)/.test(k));
    if (Array.isArray(s.indAdd)) m.indAdd = s.indAdd.filter(p => p && map[p.from] && map[p.to]).map(p => ({ from: map[p.from], to: map[p.to] }));
    if (s.group) { m.group = str(s.group); m.equal = Array.isArray(s.equal) ? S.sem.EQ_CLASSES.filter(k => s.equal.includes(k)) : []; if (s.invTest) m.invTest = true; }
    if (s.parcels && typeof s.parcels === 'object') { m.parcels = {}; Object.entries(s.parcels).forEach(([l, p]) => { if (p && Array.isArray(p.items) && Array.isArray(p.groups) && p.groups.every(Array.isArray)) m.parcels[l] = { method: str(p.method), k: +p.k || p.groups.length, items: p.items.map(str), groups: p.groups.map(g => g.map(str)) }; });
      if (deep && s.parcelOrig && Array.isArray(s.parcelOrig.nodes) && Array.isArray(s.parcelOrig.edges)) m.parcelOrig = build(s.parcelOrig, false); }
    return m;
  };
  return build(obj.model, true);
}
async function semOpenFile(file) {
  let nm; try { let o; try { o = JSON.parse(await file.text()); } catch (e) { throw new Error('ファイルを読めませんでした（パス図の編集用ファイルは .json です）。'); } nm = semModelFromFile(o); } catch (e) { alert(e.message); return; }
  const old = state.db.semModel; if (old.nodes.length && !confirm(`いまのパス図を、「${file.name}」のパス図に置き換えますか？（「元に戻す」で戻せます）`)) return;
  semPush(); state.db.semModel = nm; SE.sel = SE.pending = null; SE.msel = []; SE.boot = null; SE.g = 0;
  const cols = new Set(state.db.cols.map(c => c.name)), miss = nm.nodes.filter(n => n.kind === 'obs' && !n.ph && !cols.has(n.name)).map(n => n.name), gm = nm.group && !cols.has(nm.group);
  SE.say = `「${file.name}」を開きました。${miss.length ? `いまのデータにない変数：${miss.slice(0, 6).join('・')}${miss.length > 6 ? ` ほか ${miss.length - 6} 個` : ''}。もとのデータを読み込むか、右の変数を四角の上へドラッグして入れ替えてください。` : gm ? `グループの列「${nm.group}」がいまのデータにありません。` : '「推定する」を押すと、係数と適合度が出ます。'}`;
  semChanged(true); renderSemEditor(true);
}
