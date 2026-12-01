// .cube LUT 파일을 photobooth.html의 기본 필터로 넣는 스크립트
// 사용법: node add-lut.js <파일.cube> "<버튼 이름>" [grain=0~40] [bloom=0~60] [halation=0~60] [leak=0~100] [vignette=0~70] [strength=0~100] [deyellow=0~100] [dered=0~100] [exposure=-50~50] [contrast=0~100] [lipdark=0~100] [id=버튼ID]
//   grain 필름 입자 · bloom 뽀얀 번짐 · halation 밝은 곳 붉은 빛 번짐 · leak 빛샘 · vignette 가장자리 어둡게 · strength LUT 강도
const fs = require('fs');
const path = require('path');

const [file, name, ...opts] = process.argv.slice(2);
if (!file || !name) { console.error('사용법: node add-lut.js <파일.cube> "<버튼 이름>" grain=10 halation=20 leak=30 ...'); process.exit(1); }
const params = { strength:100, grain:0, bloom:0, halation:0, leak:0, vignette:0, deyellow:0, dered:0, exposure:0, contrast:0, lipdark:0 };
let customId = null;
for (const o of opts) {
  const [k, v] = o.split("=");
  if (k === "id") { customId = v; continue; }
  if (!(k in params) || isNaN(+v)) throw new Error('알 수 없는 옵션: ' + o);
  params[k] = +v;
}

const clamp = v => v < 0 ? 0 : v > 255 ? 255 : v;
let size = 0, min = [0,0,0], max = [1,1,1];
const vals = [];
for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
  const line = raw.trim();
  if (!line || line[0] === '#') continue;
  const parts = line.split(/\s+/), key = parts[0].toUpperCase();
  if (key === 'LUT_3D_SIZE') size = +parts[1];
  else if (key === 'LUT_1D_SIZE') throw new Error('1D LUT은 지원하지 않아요.');
  else if (key === 'DOMAIN_MIN') min = parts.slice(1, 4).map(Number);
  else if (key === 'DOMAIN_MAX') max = parts.slice(1, 4).map(Number);
  else if (/^[-+]?[\d.]/.test(parts[0]) && parts.length >= 3) vals.push(+parts[0], +parts[1], +parts[2]);
}
if (!size || vals.length !== size ** 3 * 3) throw new Error(`LUT 데이터가 올바르지 않아요 (size ${size}, 값 ${vals.length / 3}개).`);
const table = Buffer.alloc(vals.length);
vals.forEach((v, i) => { const c = i % 3; table[i] = Math.round(clamp((v - min[c]) / (max[c] - min[c]) * 255)); });

const id = customId || 'lut_' + name.replace(/[^\w가-힣]+/g, '_');
const entry = `  { id:${JSON.stringify(id)}, name:${JSON.stringify(name)}, size:${size}, params:${JSON.stringify(params)},\n    data:"${table.toString('base64')}" },\n`;

const html = path.join(__dirname, 'photobooth.html');
let s = fs.readFileSync(html, 'utf8');
const END = '  /* LUT_FILTERS_END */';
if (!s.includes(END)) throw new Error('photobooth.html에서 LUT 자리 표시를 찾지 못했어요.');
// 같은 이름이 이미 있으면 교체
s = s.replace(new RegExp(`  \\{ id:${JSON.stringify(id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\s\\S]*?\\},\\n    data:"[^"]*" \\},\\n`), '');
s = s.replace(END, entry + END);
fs.writeFileSync(html, s);
console.log(`'${name}' 추가 완료 (LUT ${size}³)`);
