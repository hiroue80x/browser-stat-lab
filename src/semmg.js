// ===== 構造方程式モデリング：多母集団の同時分析（グループごとの分析）=====
// パス図エディタの「グループ」の行で、グループの列・等値制約・不変性の検定を設定する。設定はモデル（state.db.semModel）に保存
const SEM_EQ = [['loadings', '因子負荷量'], ['intercepts', '切片（観測変数）'], ['residuals', '誤差分散'], ['regressions', 'パス係数'], ['lv.variances', '潜在変数の分散'], ['lv.covariances', '潜在変数の共分散'], ['residual.covariances', '誤差共分散']];
const SEM_EQ_L = Object.fromEntries(SEM_EQ);
const SEM_PRESET = [['free', '制約なし（配置不変：グループごとに自由に推定）', []], ['metric', '測定不変（因子負荷量を等しく）', ['loadings']], ['scalar', 'スカラー不変（負荷量＋切片を等しく）', ['loadings', 'intercepts']], ['strict', '厳密不変（負荷量＋切片＋誤差分散）', ['loadings', 'intercepts', 'residuals']], ['paths', 'パス係数を等しく', ['regressions']], ['custom', '自分で選ぶ', null]];
const fx = (v, d = 3) => { if (!isFinite(v)) return '—'; if (Math.abs(v) < .5 * 10 ** -d) v = 0; return v.toFixed(d).replace('-', '−'); }; // 指数表記にしない
const semEqText = eq => (eq && eq.length) ? eq.map(k => SEM_EQ_L[k] || k).join('・') + 'を等しく' : 'なし';
function semGroupCands() { // グループに使える列（2〜10 区分、モデルの観測変数でない列）
  const m = state.db.semModel, used = new Set(m.nodes.filter(n => n.kind === 'obs').map(n => n.name));
  return state.db.cols.map((c, j) => ({ c, j, k: levelsOf(dbCol(j).filter(v => v !== '')).length })).filter(x => !used.has(x.c.name) && x.k >= 2 && x.k <= 10);
}
function semPresetOf(eq) { const s = [...(eq || [])].sort().join(','); const p = SEM_PRESET.find(x => x[2] && [...x[2]].sort().join(',') === s); return p ? p[0] : 'custom'; }
function semGroupBar() {
  const m = state.db.semModel, cands = semGroupCands(), on = !!m.group, eq = m.equal || [];
  return `<div class="semhd semgrp"><b>グループ</b>
    <label class="hint">グループごとに分析 <select id="seGroup"><option value="">しない（全員で 1 つのモデル）</option>${cands.map(x => `<option value="${esc(x.c.name)}" ${m.group === x.c.name ? 'selected' : ''}>${esc(x.c.name)}（${x.k} 群）</option>`).join('')}${m.group && !cands.some(x => x.c.name === m.group) ? `<option value="${esc(m.group)}" selected>${esc(m.group)}（使えません）</option>` : ''}</select></label>
    ${on ? `<label class="hint">等値制約 <select id="seEqPreset">${SEM_PRESET.map(([v, l]) => `<option value="${v}" ${semPresetOf(eq) === v ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
    <span class="semeq">${SEM_EQ.map(([k, l]) => `<label class="hint"><input type="checkbox" data-eq="${k}" ${eq.includes(k) ? 'checked' : ''}> ${l}</label>`).join('')}</span>
    <label class="hint"><input type="checkbox" id="seInv" ${m.invTest ? 'checked' : ''}> 不変性を順に検定する（配置 → 測定 → スカラー → 厳密）</label>` : `<span class="hint">性別・学年などの列を選ぶと、グループごとに同じモデルを同時に推定し、係数がグループで等しいかを検定できます（多母集団の同時分析）。</span>`}</div>`;
}
function semView(F, g) { // 図に描くための、そのグループだけの結果
  return { ...F, est: F.est.filter(e => e.g === g), r2: F.r2.filter(r => r.g === g), indirect: F.indirect.filter(e => e.g === g), mgGroup: F.groups[g] };
}
function semShowGroupSel(F) { return `<h5>図に表示するグループ</h5><select id="seShowG">${F.groups.map((g, i) => `<option value="${i}" ${(SE.g || 0) === i ? 'selected' : ''}>${esc(g)}（n = ${F.Ns[i]}）</option>`).join('')}</select>`; }
function semFitLinesMG(F) {
  const head = [['グループ', F.mgGroup ? `${F.mgGroup}（全 ${F.G} 群）` : `${F.G} 群`], ['N', `${F.N}（${F.Ns.join('・')}）`]];
  if (F.df === 0) return [...head, ['χ²', '0.00（df = 0）'], ['', '飽和モデルのため'], ['AIC', fmt(F.aic, 1)], ['BIC', fmt(F.bic, 1)]];
  return [...head, ['χ²', `${fmt(F.chi, 2)}（df = ${F.df}）`], ['p', fp(F.pv)], ['CFI', c3(F.cfi)], ['TLI', c3(F.tli)], ['RMSEA', `${c3(F.rmsea)} [${c3(F.rL)}, ${c3(F.rU)}]`], ['SRMR', c3(F.srmr)], ['AIC', fmt(F.aic, 1)], ['BIC', fmt(F.bic, 1)]];
}

// ---- 推定 ----
function semRunMG(m, spec, raw, ok, colIx) {
  const gj = state.db.cols.findIndex(c => c.name === m.group); need(gj >= 0, `グループの列「${m.group}」がデータシートにありません。エディタの「グループ」の行で選び直してください。`);
  need(!colIx.includes(gj), 'グループの列は、モデルの観測変数とは別の列を選んでください。');
  const gv = dbCol(gj), okg = ok.map((o, i) => o && String(gv[i] ?? '').trim() !== ''), gl = levelsOf(gv.filter((v, i) => okg[i]));
  need(gl.length >= 2 && gl.length <= 10, `グループの列は 2〜10 区分にしてください（いまは ${gl.length} 区分）。`);
  const datas = gl.map(l => raw.map(c => c.filter((_, i) => okg[i] && gv[i] === l)));
  datas.forEach((d, k) => need(d[0].length > spec.obs.length + 1, `グループ「${gl[k]}」の人数（${d[0].length} 人）が少なすぎます（観測変数の数 ${spec.obs.length} より十分多い人数が必要です）。`));
  const F = S.sem.fitMG(spec, datas, gl, m.equal || []); F.groupVar = m.group; F.data = null;
  F.dropped = state.db.rows.filter(r => colIx.some(j => String(r[j] ?? '').trim() !== '')).length - datas.reduce((s, d) => s + d[0].length, 0);
  if (m.invTest) F.inv = semInvariance(spec, datas, gl);
  return F;
}
function semInvariance(spec, datas, gl) {
  const hasLat = spec.lat.length > 0, hasReg = spec.paths.some(p => !(spec.lat.includes(p.from) && spec.obs.includes(p.to)));
  const steps = hasLat ? [['配置不変（制約なし）', [], -1], ['測定不変（因子負荷量）', ['loadings'], 0], ['スカラー不変（＋切片）', ['loadings', 'intercepts'], 1], ['厳密不変（＋誤差分散）', ['loadings', 'intercepts', 'residuals'], 2], ...(hasReg ? [['構造の不変（測定不変＋パス係数）', ['loadings', 'regressions'], 1]] : [])]
    : [['制約なし', [], -1], ['パス係数を等しく', ['regressions'], 0], ['＋切片を等しく', ['regressions', 'intercepts'], 1]];
  const rows = steps.map(([label, eq, base]) => { try { return { label, eq, base, F: S.sem.fitMG(spec, datas, gl, eq) }; } catch (e) { return { label, eq, base, err: e.message }; } });
  rows.forEach(r => { const b = rows[r.base]; if (!r.F || !b || !b.F) return; r.dchi = r.F.chi - b.F.chi; r.ddf = r.F.df - b.F.df; r.p = r.ddf > 0 ? S.pchiU(Math.max(0, r.dchi), r.ddf) : NaN; r.dcfi = r.F.cfi - b.F.cfi; r.drmsea = r.F.rmsea - b.F.rmsea; r.ok = r.dcfi >= -.01 && r.drmsea <= .015; });
  return { rows, hasLat };
}

// ---- 結果 ----
function semReportMG(m, F) {
  const std = state.opt.semStd, v = semFitVerdict(F), J = { good: '○ 良好', fair: '△ 許容', poor: '× 不十分' }, G = F.G, gs = F.groups;
  let h = `<p class="note">多母集団の同時分析（最尤法・平均構造つき）。グループ ＝ ${esc(F.groupVar)}（${gs.map((g, i) => `${esc(g)} n = ${F.Ns[i]}`).join('、')}）、等値制約 ＝ ${semEqText(F.equal)}。N = ${F.N}${F.dropped > 0 ? `（欠測のある ${F.dropped} 人を除外）` : ''}・推定するパラメータ ${F.nparRep} 個・自由度 ${F.df}。${F.conv ? '' : '<b>推定が収束しませんでした。</b>'}${F.heywood.length ? `<b>${F.heywood.map(esc).join('・')}の分散が負です（不適解）。</b>` : ''}</p>`;
  h += '<h4>パス図（グループごと）</h4>' + gs.map((g, i) => `<h5 style="margin:8px 0 2px">${esc(g)}（n = ${F.Ns[i]}）</h5><div class="semfig">${semSvg(m, { fit: semView(F, i), std, fitBox: i === 0 && !(m.fitShow || []).length, fitShow: m.fitShow, indShow: m.indShow })}</div>`).join('') + `<p class="note">${std ? '係数は標準化推定値（グループごとに標準化）' : '係数は非標準化推定値'}。等値制約をかけた係数は、非標準化推定値がグループで同じになります（標準化推定値は、グループごとの分散が違うので少しずれます）。</p>`;
  if (F.df === 0) h += '<h4>適合度指標</h4><p class="note">自由度が 0 の飽和モデルのため、適合度指標は意味をもちません。</p>';
  else h += '<h4>適合度指標（全グループをまとめたモデル）</h4>' + table(['指標', '値', '判定', '目安'], [
    ['χ²（df）', `${fmt(F.chi, 3)}（${F.df}）, p ${F.pv < .001 ? '< .001' : '= ' + fp(F.pv)}`, '', `グループごとの寄与：${gs.map((g, i) => `${esc(g)} ${fmt(F.chiG[i], 2)}`).join('、')}`],
    ['CFI', c2(F.cfi), J[v.CFI], '.95 以上で良好、.90 以上で許容'], ['TLI', c2(F.tli), J[v.TLI], '.95 以上で良好、.90 以上で許容'],
    ['RMSEA [90%CI]', `${c2(F.rmsea)} [${c2(F.rL)}, ${c2(F.rU)}]`, J[v.RMSEA], '.06 以下で良好、.08 以下で許容'], ['SRMR', c2(F.srmr), J[v.SRMR], '.08 以下で良好'],
    ['AIC', fmt(F.aic, 2), '', 'モデルどうしの比較用（小さいほうがよい）'], ['BIC', fmt(F.bic, 2), '', '同上']]) + `<p class="note">多母集団の RMSEA・SRMR は lavaan と同じ定義（RMSEA は √グループ数 を掛ける、SRMR はグループの人数で重みづけた平均）。独立モデルの χ² = ${fmt(F.chiB, 2)}（df = ${F.dfB}）。</p>`;
  // 不変性の検定
  if (F.inv) {
    const I = F.inv.rows;
    h += '<h4>不変性の検定（制約を順に加えたモデルの比較）</h4>' + table(['モデル', 'χ²（df）', 'CFI', 'RMSEA', 'SRMR', 'AIC', '比べる相手', 'Δχ²（Δdf）', 'p', 'ΔCFI', 'ΔRMSEA', '判定'],
      I.map(r => r.err ? [esc(r.label), `推定できません：${esc(r.err)}`, '', '', '', '', '', '', '', '', '', ''] : [esc(r.label), `${fmt(r.F.chi, 2)}（${r.F.df}）`, c2(r.F.cfi), c2(r.F.rmsea), c2(r.F.srmr), fmt(r.F.aic, 1), r.base >= 0 ? esc(I[r.base].label.replace(/（.*/, '')) : '—',
        isFinite(r.dchi) ? `${fx(r.dchi, 2)}（${r.ddf}）` : '—', isFinite(r.p) ? pcell(r.p) : '—', isFinite(r.dcfi) ? fx(r.dcfi, 3) : '—', isFinite(r.drmsea) ? fx(r.drmsea, 3) : '—', r.base < 0 ? '' : r.ok ? '○ 成り立つ' : '× 成り立たない']))
      + '<p class="note">判定は ΔCFI ≥ −.01（Cheung & Rensvold, 2002）かつ ΔRMSEA ≤ .015（Chen, 2007）を目安にしています。Δχ² 検定は人数が多いと小さな違いでも有意になりやすいので、ΔCFI などとあわせて判断するのが一般的です（lavaan の lavTestLRT と同じ Δχ²）。</p>';
  }
  // 係数の表（グループを横に並べる）
  const key = e => e.type + e.i + ',' + e.j, by = e => gs.map((_, g) => F.est.find(x => x.g === g && key(x) === key(e)));
  const waldOf = e => F.wald.find(w => w.type + w.i + ',' + w.j === key(e));
  const cell = x => !x ? ['—', '', ''] : !x.free ? [String(+x.est.toFixed(3)) + '（固定）', '', ''] : x.fixedX ? [fmt(x.est, 3), '（標本値）', c2(x.std)] : [fmt(x.est, 3) + (isFinite(x.p) && x.p < .05 ? ' ' + star(x.p) : ''), fmt(x.se, 3), c2(x.std)];
  const lab = e => esc(e.type === 'A' ? e.from + ' → ' + e.to : e.type === 'M' ? e.to : e.i === e.j ? e.to : e.from + ' ↔ ' + e.to);
  const hd = ['パラメータ', ...gs.flatMap(g => [`${esc(g)}<br>推定値`, 'SE', '標準化']), 'グループ間の差'];
  const grp = [['因子負荷（潜在変数 → 観測変数）', e => e.role === 'load'], ['パス係数（回帰）', e => e.type === 'A' && e.role !== 'load'], ['共分散（標準化列は相関）', e => e.type === 'S' && e.i !== e.j], ['分散・誤差分散', e => e.type === 'S' && e.i === e.j], ['切片（観測変数）と潜在変数の平均', e => e.type === 'M' && (e.free || e.i >= F.p)]];
  grp.forEach(([t, f]) => { const r = F.est.filter(e => e.g === 0 && f(e)); if (!r.length) return;
    h += `<h4>${t}</h4>` + table(hd, r.map(e => { const xs = by(e), w = waldOf(e), eqd = xs[0] && xs[0].eq; return [lab(e) + (eqd ? ' <small>（等値）</small>' : ''), ...xs.flatMap(cell), eqd ? '等値制約' : w ? `χ²(${w.df}) = ${fx(w.chi, 2)}, p ${w.p < .001 ? '< .001' : '= ' + fp(w.p)}${w.p < .05 ? ' *' : ''}` : '']; })); });
  h += '<p class="note">「グループ間の差」は、その係数がすべてのグループで等しいかを調べる Wald 検定（lavaan の lavTestWald と同じ）。等値制約をかけた係数は、グループで同じ値になります。切片（観測変数の平均）の標準化列は、平均 ÷ 標準偏差です。潜在変数の平均は、1 つめのグループを 0 とした差です（切片を等しくしたときに推定されます）。</p>';
  if (F.r2.length) { const names = [...new Set(F.r2.map(r => r.name))]; h += '<h4>決定係数 R²</h4>' + table(['変数', ...gs.map(esc)], names.map(n => [esc(n), ...gs.map((_, g) => { const r = F.r2.find(x => x.g === g && x.name === n); return r ? c2(r.r2) : '—'; })])); }
  if (F.indirect.length) h += '<h4>間接効果と総合効果（グループごと、デルタ法）</h4>' + table(['グループ', '経路', '直接効果', '間接効果', '95%信頼区間', 'p', '総合効果', '間接効果（標準化）'], F.indirect.map(e => [esc(e.group), `${esc(e.from)} → ${esc(e.to)}`, fmt(e.direct, 3), fmt(e.est, 3), `[${fmt(e.L, 3)}, ${fmt(e.U, 3)}]`, fp(e.p) + star(e.p), fmt(e.total, 3), c2(e.std)])) + '<p class="note">多母集団の同時分析ではブートストラップ法は使わず、デルタ法で検定しています。</p>';
  h += semRouteTable(F, null);
  // 読み方
  const regW = F.wald.filter(w => w.role === 'reg'), sigW = regW.filter(w => w.p < .05), loadW = F.wald.filter(w => w.role === 'load' && w.p < .05);
  const good = F.df > 0 ? ['CFI', 'TLI', 'RMSEA', 'SRMR'].filter(k => v[k] === 'good').length : 0;
  let invTxt = '';
  if (F.inv) { const I = F.inv.rows.filter(r => r.F && r.base >= 0), meas = I.filter(r => !r.eq.includes('regressions') || !F.inv.hasLat), st = F.inv.hasLat ? I.find(r => r.eq.includes('regressions')) : null, fail = meas.find(r => !r.ok), lastOk = meas.filter(r => r.ok).pop();
    invTxt = F.inv.hasLat ? (fail ? `不変性の検定では、「${esc(fail.label)}」で当てはまりが悪くなりました（ΔCFI = ${fx(fail.dcfi, 3)}、ΔRMSEA = ${fx(fail.drmsea, 3)}）。${fail.eq.includes('intercepts') && !fail.eq.includes('residuals') ? '因子負荷量はグループで等しいと考えられるので、パス係数（因子どうしの関係）は比べられますが、潜在変数の平均の比較には注意が必要です。' : fail.eq.length === 1 ? '因子負荷量がグループで違うため、同じものを測れていない可能性があります。グループ間で係数や平均を比べる前に、どの項目が違うかを確かめてください（部分的な測定不変）。' : '誤差分散はグループで違いますが、ふつうはスカラー不変まで成り立てば、潜在変数の平均やパス係数を比べてよいとされます。'}`
      : `不変性の検定では、どの段階でも当てはまりの悪化は小さく（ΔCFI ≥ −.01、ΔRMSEA ≤ .015）、${esc(lastOk ? lastOk.label.replace(/（.*/, '') : '')}まで成り立つと考えられます。グループ間で同じものを同じ尺度で測れているので、潜在変数の平均やパス係数を比べることができます。`)
      + (st ? (st.ok ? `パス係数をグループで等しくしても当てはまりはほとんど悪くならず（ΔCFI = ${fx(st.dcfi, 3)}）、因子どうしの関係はグループで同じと考えられます。` : `パス係数をグループで等しくすると当てはまりが悪くなり（ΔCFI = ${fx(st.dcfi, 3)}）、因子どうしの関係がグループで違うと考えられます。下の Wald 検定で、どのパスが違うかを確かめてください。`) : '')
      : (fail ? `制約を加えると当てはまりが悪くなり（「${esc(fail.label)}」：ΔCFI = ${fx(fail.dcfi, 3)}）、グループによって係数が違うと考えられます。` : '係数をグループで等しくしても当てはまりはほとんど悪くならず、グループで同じモデルが成り立つと考えられます。'); }
  h += interp(
    '多母集団の同時分析は、同じモデルを複数のグループで同時に推定し、係数がグループで等しいかを調べる方法です。測定のモデル（因子負荷量・切片）がグループで等しいこと（測定不変性）を確かめてから、パス係数や潜在変数の平均を比べるのが基本の手順です。',
    F.df > 0 ? `全グループをまとめたモデルの当てはまりは、主な 4 指標のうち ${good} つが良好の基準を満たしています（CFI = ${c2(F.cfi)}、RMSEA = ${c2(F.rmsea)}）。` : '',
    invTxt,
    regW.length ? (sigW.length ? `グループ間で有意に違ったパス係数は ${sigW.map(w => `${esc(w.from)} → ${esc(w.to)}（${gs.map((g, i) => `${esc(g)} ${fmt(w.est[i], 2)}`).join('、')}、${pTxt(w.p)}）`).join('、')} です。` : 'パス係数には、グループ間で有意な違いはありませんでした（Wald 検定）。') : '',
    loadW.length ? `因子負荷量で、グループ間に有意な違いがあったもの：${loadW.map(w => `${esc(w.from)} → ${esc(w.to)}`).join('、')}。測定不変性が成り立たない原因の候補です。` : '');
  const regs = F.est.filter(e => e.g === 0 && e.type === 'A' && e.role !== 'load' && e.free);
  h += apa('論文記載例', `${esc(F.groupVar)}（${gs.map(esc).join('・')}）による多母集団の同時分析を行った。${F.inv && F.inv.hasLat ? `測定不変性を検討した結果、${F.inv.rows.filter(r => r.F).map(r => `${esc(r.label.replace(/（.*/, ''))}モデル（χ²(${r.F.df}) = ${fmt(r.F.chi, 2)}, CFI = ${c2(r.F.cfi)}, RMSEA = ${c2(r.F.rmsea)}${r.base >= 0 ? `；ΔCFI = ${fx(r.dcfi, 3)}` : ''}）`).join('、')} であった。` : ''}${F.df > 0 ? `等値制約（${semEqText(F.equal)}）を置いたモデルの適合度は χ²(${F.df}) = ${fmt(F.chi, 2)}, ${apaP(F.pv)}, CFI = ${c2(F.cfi)}, RMSEA = ${c2(F.rmsea)}, SRMR = ${c2(F.srmr)} であった。` : ''}${regs.map(e => { const xs = by(e), w = waldOf(e); return `${esc(e.from)}から${esc(e.to)}へのパスは${gs.map((g, i) => `${esc(g)}で β = ${c2(xs[i].std)}`).join('、')}${w ? `であり、グループ間の差は${w.p < .05 ? '有意であった' : '有意ではなかった'}（χ²(${w.df}) = ${fx(w.chi, 2)}, ${apaP(w.p)}）` : 'であった（等値制約）'}`; }).join('。')}${regs.length ? '。' : ''}`);
  return h;
}

// ---- エディタの操作 ----
document.addEventListener('change', e => {
  if (!e.target.closest('#semEd')) return; const m = state.db.semModel, id = e.target.id;
  if (id === 'seGroup') { semPush(); m.group = e.target.value || null; if (!m.group) { delete m.equal; delete m.invTest; } else if (!m.equal) m.equal = []; SE.g = 0; semChanged(true); renderSemEditor(true); return; }
  if (id === 'seEqPreset') { const p = SEM_PRESET.find(x => x[0] === e.target.value); if (p && p[2]) { semPush(); m.equal = [...p[2]]; semChanged(true); renderSemEditor(true); } return; }
  if (e.target.dataset.eq) { semPush(); const k = e.target.dataset.eq; m.equal = e.target.checked ? [...new Set([...(m.equal || []), k])] : (m.equal || []).filter(x => x !== k); semChanged(true); renderSemEditor(true); return; }
  if (id === 'seInv') { m.invTest = e.target.checked; save(); return; }
  if (id === 'seShowG') { SE.g = +e.target.value; renderSemEditor(); }
});

// ---- R スクリプト ----
{ const orig = RCODE.db.sem;
  RCODE.db.sem = () => {
    const m = state.db.semModel; if (!m.group) return orig();
    const obs = m.nodes.filter(n => n.kind === 'obs').map(n => n.name), gj = state.db.cols.findIndex(c => c.name === m.group), js = obs.map(nm0 => state.db.cols.findIndex(c => c.name === nm0)).filter(j => j >= 0), D = dbData([...js, gj]);
    const auto = semAutoCov(m).map(e => `${m.nodes.find(n => n.id === e.from).name} ~~ ${m.nodes.find(n => n.id === e.to).name}`), eq = m.equal || [], gq = RS(m.group), ac = m.autoCov ? '' : ', auto.cov.lv.x = FALSE';
    const sp = semSpec(m), hasLat = sp.lat.length > 0, hasReg = sp.paths.some(p => !(sp.lat.includes(p.from) && sp.obs.includes(p.to)));
    const ge = e => e.length ? `, group.equal = c(${e.map(RS).join(', ')})` : '';
    let s = rHeader('構造方程式モデリング（多母集団の同時分析）', ['lavaan', 'semPlot']) + D.src + `d$${RQ(m.group)} <- factor(d$${RQ(m.group)}, levels = c(${levelsOf(dbCol(gj).filter(v => v !== '')).map(RS).join(', ')}))\nmodel <- '\n${semSyntax(m)}${auto.length ? `\n# 外生変数どうしの共分散（アプリの「自動で仮定」に合わせて明示）\n${auto.join('\n')}` : ''}\n'\n`
      + `fit <- lavaan::sem(model, data = d, group = ${gq}${ge(eq)}${ac})   # 等値制約：${semEqText(eq)}\nsummary(fit, fit.measures = TRUE, standardized = TRUE, rsquare = TRUE)\nlavaan::fitMeasures(fit, c("chisq", "df", "pvalue", "cfi", "tli", "rmsea", "rmsea.ci.lower", "rmsea.ci.upper", "srmr", "aic", "bic"))\n`;
    if (m.invTest) {
      const steps = hasLat ? [['configural', []], ['metric', ['loadings']], ['scalar', ['loadings', 'intercepts']], ['strict', ['loadings', 'intercepts', 'residuals']]] : [['free', []], ['paths', ['regressions']], ['paths_int', ['regressions', 'intercepts']]];
      s += `\n# 不変性の検定（制約を順に加える）\n${steps.map(([n, e]) => `f_${n} <- lavaan::sem(model, data = d, group = ${gq}${ge(e)}${ac})`).join('\n')}\nlavaan::lavTestLRT(${steps.map(([n]) => 'f_' + n).join(', ')})\nround(sapply(list(${steps.map(([n]) => `${n} = f_${n}`).join(', ')}), lavaan::fitMeasures, c("chisq", "df", "cfi", "rmsea", "srmr", "aic")), 3)\n`;
      if (hasLat && hasReg) s += `f_struct <- lavaan::sem(model, data = d, group = ${gq}, group.equal = c("loadings", "regressions")${ac})   # 測定不変＋パス係数\nlavaan::lavTestLRT(f_metric, f_struct)\n`;
    }
    s += `\n# グループ間の差の Wald 検定は、係数にラベルをつけて lavaan::lavTestWald(fit, "b1 == b2") のように行います\nsemPlot::semPaths(fit, "std", layout = "tree2", edge.label.cex = .9)   # グループごとに 1 枚ずつ描きます\n`;
    return s;
  };
}
