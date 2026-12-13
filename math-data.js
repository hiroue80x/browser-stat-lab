// 統計のための楽しく学ぶ数学：単元の一覧と、統計ラボの動画との関係（math.html と videos.html が読み込む）
// st: 'open'（公開中）／'soon'（準備中）。uses: この数学が使われる統計ラボの動画（videos.html の id）。pre: 先に見ておくとよい単元
const MATH_STAGES = [
  { id: 'read', t: '式を読む', c: 'var(--s0)' }, { id: 'func', t: '関数とグラフ', c: 'var(--s1)' }, { id: 'diff', t: '微分', c: 'var(--s2)' },
  { id: 'exp', t: '指数・対数', c: 'var(--s3)' }, { id: 'int', t: '積分', c: 'var(--s4)' }, { id: 'multi', t: '多変数', c: 'var(--s5)' },
  { id: 'prob', t: '確率', c: 'var(--s0)' }, { id: 'lin', t: '三角関数・ベクトル・行列', c: 'var(--s1)' }
];
const MATH = [
  { id: 'sym1', g: 'read', st: 'soon', t: '記号①：Σ と Π（全部足す・全部掛ける）', uses: ['d1', 'mean', 'cor', 'anova1', 'd3'], pre: [] },
  { id: 'func1', g: 'func', st: 'soon', t: '1 次関数と 2 次関数（傾き・切片・平方完成）', uses: ['reg1', 'cor'], pre: [] },
  { id: 'diff1', g: 'diff', st: 'open', t: '微分①：微分の意味と導関数', f: 'm01_diff1', sec: 737, pdf: 'diff1', ex: 'y ＝ x² の傾き、正方形と立方体、落ちるボール、逆U字（覚醒と成績）',
    pts: ['直線の傾き Δy／Δx、幅を 0 に近づける（極限）', '導関数の定義と、同じ意味の書き方（f′(x)・y′・dy/dx）', '累乗の公式：なぜ n が前に出るのか', '定数倍・足し算、多項式の微分', '回帰係数は傾き、微分して 0 とおく ＝ 最小二乗法'],
    uses: ['reg1', 'mreg1', 's1', 'd3'], pre: ['func1'] },
  { id: 'diff2', g: 'diff', st: 'open', t: '微分②：最大・最小を探す', f: 'm02_diff2', sec: 548, pdf: 'diff2', ex: '投げ上げたボール、一番大きな箱、10 問中 7 問正解の正答率',
    pts: ['傾き 0 は候補、増減表で符号の変化を確かめる', '踊り場の注意、第 2 次導関数 y″ で山と谷を見分ける', '極大・極小と、範囲の端', '平均はずれの 2 乗を最小にする（証明）、回帰係数、最尤法'],
    uses: ['reg1', 'mreg1', 'mean', 'd3', 's3', 'f2'], pre: ['diff1'] },
  { id: 'diff3', g: 'diff', st: 'soon', t: '微分③：合成関数の微分（連鎖律）', uses: ['s1', 's3'], pre: ['diff1'] },
  { id: 'exp1', g: 'exp', st: 'soon', t: '指数・対数・ネイピア数 e（log と ln、eˣ の微分）', uses: ['s1', 's2', 's3', 'd3', 'chi2'], pre: ['diff1'] },
  { id: 'sym2', g: 'read', st: 'soon', t: '記号②：dx と ∫、いろいろな書き方', uses: ['d2', 'ttest'], pre: ['diff1'] },
  { id: 'int1', g: 'int', st: 'open', t: '積分①：積分は、細い長方形を足すこと', f: 'm03_int1', sec: 492, pdf: 'int1', ex: '桜の開花予想「400℃の法則」、y ＝ x² の下の面積、バスの待ち時間、正規分布',
    pts: ['気温を足す ＝ 棒グラフの面積を足す', '曲線の下の面積は、細い長方形に切って足す（Σ → ∫）', '記号 ∫ と dx の意味、読み方', '公式「1 つ上げて、その数で割る」と「上 − 下」、台形で検算', '確率 ＝ 分布の下の面積、p 値も面積'],
    uses: ['d2', 'ttest', 'd3', 'chi1'], pre: ['diff1'] },
  { id: 'int2', g: 'int', st: 'open', t: '積分②：たまる量と、たまる速さ（微分積分学の基本定理）', f: 'm04_int2', sec: 599, pdf: 'int2', ex: '水そうと蛇口、水を抜くとき、車のメーター、正規分布の山と S 字',
    pts: ['速さのグラフの下の面積 ＝ たまった量、量を微分すると速さに戻る', '微分は上の「傾き」を下の「高さ」に、積分は下の「面積」を上の「高さ」に写す', '足す ⇄ 差を見る：だから積分と微分は逆の操作', '積分の公式は微分の逆再生、「上 − 下」と積分定数 C', '正規分布の山（密度）と S 字（累積確率）、dnorm と pnorm'],
    uses: ['d2', 'ttest'], pre: ['int1', 'diff1'] },
  { id: 'int3', g: 'int', st: 'soon', t: '積分③：平均と分散も、積分で求める（期待値）', uses: ['d2', 'd3', 'mean'], pre: ['int1'] },
  { id: 'part1', g: 'multi', st: 'soon', t: '偏微分（3D の山と谷、切片もある回帰）', uses: ['reg1', 'mreg1', 'f2'], pre: ['diff2'] },
  { id: 'int4', g: 'multi', st: 'soon', t: '積分④：2 変数の確率は、山の体積（重積分）', uses: ['cor', 'd3'], pre: ['int1', 'part1'] },
  { id: 'prob1', g: 'prob', st: 'soon', t: '確率・組合せ・期待値と分散', uses: ['d2', 'd3', 'chi1', 'chi2', 'ttest'], pre: ['sym1'] },
  { id: 'trig1', g: 'lin', st: 'soon', t: '三角関数（角度・コサイン）', uses: ['cor', 'f2'], pre: [] },
  { id: 'vec1', g: 'lin', st: 'soon', t: 'ベクトル（内積と相関係数）', uses: ['cor', 'mreg1', 'f1'], pre: ['trig1'] },
  { id: 'mat1', g: 'lin', st: 'soon', t: '行列（掛け算・逆行列・固有値）', uses: ['mreg1', 'f1', 'f2'], pre: ['vec1'] },
  { id: 'lin3', g: 'lin', st: 'soon', t: '3 つのつながり：回帰分析・多変量解析で働く三角関数・ベクトル・行列', uses: ['mreg1', 'mreg2', 'f1', 'f2', 'cor'], pre: ['trig1', 'vec1', 'mat1'] }
];
// 統計ラボの動画の短い名前（数学の地図で使う。正式な一覧は videos.html）
const STATV = { d1: '記述統計①', d2: '記述統計②：母集団と標本', d3: '記述統計③：推定・最尤法', mean: '平均・SD・SE', ttest: 't 検定', cor: '相関係数', reg1: '単回帰①：最小二乗法', reg2: '単回帰②', mreg1: '重回帰①', mreg2: '重回帰②',
  mreg3: '重回帰③', anova1: '分散分析①', anova2: '分散分析②', mw: 'U 検定', kw: 'Kruskal-Wallis', chi1: 'クロス集計①：χ²', chi2: 'クロス集計②：オッズ比', f1: '因子分析①', f2: '因子分析②：抽出・回転', f3: '因子分析③',
  o1: 'オプション①', o2: 'オプション②', s1: 'シグモイド①', s2: 'シグモイド②', s3: 'シグモイド③：ロジスティック回帰' };
