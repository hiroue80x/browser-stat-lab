#!/bin/sh
# テキスト分析ラボを作る：text.html（サイト用、辞書は textdict/ から読む）と、引数があれば 1 ファイル版（辞書を埋め込み、直接開ける）
cd "$(dirname "$0")"
node - "$1" <<'JS'
const fs = require('fs'), r = f => fs.readFileSync(f, 'utf8'), one = process.argv[2];
const cut = (f, a, b) => { const s = r(f), i = s.indexOf(a), j = s.indexOf(b, i + a.length); if (i < 0 || j < 0) throw new Error(`${f}: 「${a}」から「${b}」までが見つかりません`); return s.slice(i, j) + '\n'; };
const strip = s => s.replace(/if \(typeof module[^\n]*\n?$/, '');
const lib = strip(r('src/xlsx.js')) + '\n' + cut('src/export.js', 'const CRC_T', '// ---- Word（.docx） ----') + cut('src/export.js', 'async function saveFile(', '\n}\n') + '}\n' + cut('src/codebook.js', 'function xlsxMulti(', 'async function exportCodebook') + cut('src/db.js', 'const LIGHT = ', '\n') + cut('src/db.js', 'function svgForFile(', 'function decorateFigures(');
const put = (h, k, s) => h.replace(k, () => s.replace(/<\/script/gi, '<\\/script'));
let h = r('src/text.html'); h = put(h, '/*LIB*/', lib); h = put(h, '/*KUROMOJI*/', r('src/kuromoji.js')); h = put(h, '/*APP*/', strip(r('src/textcalc.js')) + '\n' + r('src/textcalc2.js') + '\n' + r('src/textcalc3.js') + '\n' + r('src/textui.js') + '\n' + r('src/textui2.js') + '\n' + r('src/textui3.js'));
fs.writeFileSync('text.html', h);
if (one) { const d = fs.readdirSync('textdict').filter(f => f.endsWith('.gz')).map(f => `<script type="text/plain" id="dict:${f}">${fs.readFileSync('textdict/' + f).toString('base64')}</script>`).join('\n');
  fs.writeFileSync(one, h.replace('</body>', () => d + `\n<details style="max-width:1400px;margin:0 auto;padding:0 16px 24px;font-size:12px"><summary id="notice">辞書の権利表示（NOTICE）</summary><pre style="white-space:pre-wrap">${r('textdict/NOTICE.md').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre></details>\n</body>`).replace('href="textdict/NOTICE.md"', 'href="#notice"')); }
JS
