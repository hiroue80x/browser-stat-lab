// ===== 動画による解析の説明（videos.html へのリンク） =====
// GitHub Pages と手元の確認用サーバー（localhost）では同じ場所の videos.html、それ以外（ファイルで開いたときなど）は公開版へ
const VID_BASE = /^https?:$/.test(location.protocol) && /(github\.io|localhost|127\.0\.0\.1)$/.test(location.hostname) ? '' : 'https://hiroue80x.github.io/browser-stat-lab/';
const VIDEOS = {
  d1: '基礎① 記述統計・標準化', d2: '基礎② 母集団と標本・中心極限定理', d3: '基礎③ 尤度と最尤法・信頼区間',
  mean: '平均値・標準偏差・標準誤差', ttest: 't 検定のしくみ', cor: '相関係数 r・ρ・τ',
  reg1: '単回帰① 最小二乗法', reg2: '単回帰② 分散分析・R²・AIC・β',
  mreg1: '重回帰① 偏回帰係数・β・R', mreg2: '重回帰② ダミー・VIF・変数選択', mreg3: '重回帰③ 階層的重回帰・交互作用',
  anova1: '分散分析① しくみ・多重比較', anova2: '分散分析② 2 要因・交互作用',
  mw: 'U 検定・符号付き順位検定', kw: 'Kruskal-Wallis・Friedman',
  chi1: 'クロス集計① χ² 検定・V', chi2: 'クロス集計② Fisher・φ・オッズ比',
  f1: '因子分析① 考え方・モデル', f2: '因子分析② 因子数・回転', f3: '因子分析③ 解釈・α と ω・報告',
  o1: 'オプション① 回帰はなぜ分散分析に', o2: 'オプション② 共分散分析と平行性',
  s1: 'シグモイド① なぜ S 字に', s2: 'シグモイド② 脳と心', s3: 'シグモイド③ ロジスティック回帰へ',
  fit1: '適合度指標① χ²・GFI・CFI', fit2: '適合度指標② RMSEA・SRMR・AIC'
};
// 解析（データ形式:ボタン）→ 関係する動画
const VIDMAP = {
  'indep:desc': ['d1', 'd2', 'mean'], 'indep:two': ['ttest', 'mw'], 'indep:multi': ['anova1', 'kw'], 'indep:box': ['d1'], 'indep:hist': ['d1', 'd2'],
  'paired:desc': ['d1', 'd2', 'mean'], 'paired:ptwo': ['ttest', 'mw'], 'paired:rm': ['anova2', 'kw'],
  'bivar:desc': ['d1', 'd2', 'mean'], 'bivar:cor': ['cor'], 'bivar:reg': ['reg1', 'reg2', 'o1'], 'bivar:scatter': ['cor'],
  'table:chi': ['chi1', 'chi2'],
  'db:cross': ['chi1', 'chi2', 'mw'], 'db:graph': ['d1'], 'db:logit': ['s3', 'd3'], 'db:fa': ['f1', 'f2', 'f3'], 'db:sem': ['fit1', 'fit2', 'f3'],
  'db:anova1': ['anova1', 'kw'], 'db:rm1': ['anova2', 'kw'], 'db:anova2': ['anova2'], 'db:mixed': ['anova2'], 'db:ancova': ['o2', 'anova2', 'mreg1'],
  'db:mreg': ['mreg1', 'mreg2'], 'db:hreg': ['mreg3'], 'db:mregcmp': ['mreg2'], 'db:mlreg': ['mreg1', 'd3'],
  'db:mod': ['mreg3', 'o2'], 'db:lmAnova': ['o1', 'anova1', 'reg2'], 'db:ancova2': ['o2', 'anova2', 'mreg1'], 'db:med': ['mreg1'], 'db:serial': ['mreg1'], 'db:modmed': ['mreg3'], 'db:glmFam': ['s3', 'd3', 'anova1'], 'db:kappa': ['chi1'], 'paired:profile': ['anova2'], 'paired:alpha': ['f3']
};
// 分析ナビのおすすめ → 関係する動画
const NAVVID = {
  r_tind: ['ttest', 'mean'], r_tpair: ['ttest'], r_anova1: ['anova1'], r_rm1: ['anova2', 'kw'], r_anova2: ['anova2'], r_mixed: ['anova2'], r_within2: ['anova2'], r_ancova: ['o2', 'anova2', 'mreg1'],
  r_mw: ['mw'], r_wil: ['mw'], r_kw: ['kw'], r_fried: ['kw'], r_chisq: ['chi1', 'chi2'], r_cor: ['cor'], r_spear: ['cor'],
  r_mreg: ['mreg1', 'mreg2'], r_hreg: ['mreg3'], r_mlreg: ['mreg1'], r_mod: ['mreg3', 'o2'], r_lmguide: ['o1', 'anova1', 'reg2'], r_desc: ['d1', 'd2'], r_logit: ['s3', 'd3'], r_efa: ['f1', 'f2', 'f3'], r_cfa: ['f1', 'f3', 'fit1'], r_rel: ['f3'], r_score: ['f3'], r_sem: ['fit1', 'fit2', 'd3'], r_power: ['d2', 'd3']
};
function vidBtns(ids) {
  return (ids || []).filter(id => VIDEOS[id]).map(id => `<a class="btn vid" href="${VID_BASE}videos.html#${id}" target="_blank" rel="noopener" title="動画による解析の説明（新しいタブで開きます）">▶ ${esc(VIDEOS[id])}</a>`).join('');
}
// 解析ボタンの下に、その解析の動画ボタンを付ける（ボタンの中に a は入れられないので、包んで並べる）
function runBtns(runs, fmt) {
  return runs.map(r => { const ids = (VIDMAP[`${fmt}:${r[0]}`] || []).filter(id => VIDEOS[id]);
    return `<div class="runwrap"><button class="btn run" data-run="${r[0]}"><b>${r[1]}</b><span>${r[2]}</span></button>${ids.length ? `<div class="runvids">${ids.map(id => `<a class="btn vid sm" href="${VID_BASE}videos.html#${id}" target="_blank" rel="noopener" title="この解析を動画で説明します（新しいタブ）">▶ ${esc(VIDEOS[id])}</a>`).join('')}</div>` : ''}</div>`; }).join('');
}
function vidRow(runs, fmt) {
  const ids = [...new Set(runs.flatMap(r => VIDMAP[`${fmt}:${r[0]}`] || []))];
  return ids.length ? `<div class="vidrow"><span class="vidlab">動画による解析の説明</span>${vidBtns(ids)}</div>` : '';
}
{ const vt = document.getElementById('vidTop'); if (vt) vt.href = VID_BASE + 'videos.html'; const tx = document.getElementById('txTop'); if (tx) tx.href = VID_BASE + 'text.html'; }
