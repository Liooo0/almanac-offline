const L = require(__dirname+'/vendor/lunar.min.js');
Object.assign(global, L);                 // 模拟浏览器的全局暴露
require(__dirname+'/js/mingli.js');
const ML = global.ML;

let pass = 0, fail = 0;
const eq = (n, got, want) => {
  const ok = String(got) === String(want);
  ok ? pass++ : fail++;
  console.log(`  ${ok ? '✓' : '✗'} ${n.padEnd(34)} ${got}${ok ? '' : '   期望 ' + want}`);
};

console.log('【基础表自检】');
eq('子冲午', ML.CHONG['子'], '午');
eq('寅合亥', ML.HE['寅'], '亥');
eq('子害未', ML.HAI['子'], '未');
eq('子破酉', ML.PO['子'], '酉');
eq('申子辰三合', ML.sanHe('申','子'), 'true');
eq('申寅三合?', ML.sanHe('申','寅'), 'false');
eq('三刑 寅→巳申', ML.xingWith('寅').join(''), '巳申');
eq('自刑 辰→辰', ML.xingWith('辰').join(''), '辰');
eq('自刑 子→卯', ML.xingWith('子').join(''), '卯');
eq('甲见甲=比肩', ML.shiShen('甲','甲'), '比肩');
eq('甲见乙=劫财', ML.shiShen('甲','乙'), '劫财');
eq('甲见丙=食神', ML.shiShen('甲','丙'), '食神');
eq('甲见丁=伤官', ML.shiShen('甲','丁'), '伤官');
eq('甲见戊=偏财', ML.shiShen('甲','戊'), '偏财');
eq('甲见己=正财', ML.shiShen('甲','己'), '正财');
eq('甲见庚=七杀', ML.shiShen('甲','庚'), '七杀');
eq('甲见辛=正官', ML.shiShen('甲','辛'), '正官');
eq('甲见壬=偏印', ML.shiShen('甲','壬'), '偏印');
eq('甲见癸=正印', ML.shiShen('甲','癸'), '正印');

console.log('\n【命主档案】1995-03-08 14:30 男');
const p = ML.buildProfile({ name:'测试', date:'1995-03-08', time:'14:30', gender:1 });
eq('四柱', p.pillars.join(' '), '乙亥 己卯 戊戌 己未');
eq('日主', p.dayGan, '戊');
eq('生肖', p.shengXiao, '猪');
eq('年命纳音', p.naYin.year, '山头火');
eq('十神年', p.shiShen.year, '正官');
eq('十神月', p.shiShen.month, '劫财');
eq('日主位', p.shiShen.day, '日主');
eq('旬空', p.xunKong, '辰巳');
eq('命宫', p.mingGong, '癸未');
console.log('  五行统计:', JSON.stringify(p.wuXingCount));
console.log('  日主强弱:', JSON.stringify(p.strong), '喜用:', JSON.stringify(p.xiYong));
console.log('  神煞:', p.shenSha.map(s=>s.name+s.at).join(' ') || '（无）');
// 时支「未」正是戊日的天乙贵人——四柱全查才抓得到
eq('神煞含时柱天乙贵人', p.shenSha.some(s => s.name === '天乙贵人' && s.at === '时柱'), 'true');
eq('神煞含寡宿', p.shenSha.some(s => s.name === '寡宿'), 'true');

console.log('\n【大运】');
const yun = ML.buildYun(p);
console.log('  起运:', JSON.stringify(yun.qiYun), '顺排:', yun.forward);
yun.daYun.slice(0,5).forEach(d => console.log(`    ${d.gz||'（起运前）'} ${d.startAge}-${d.endAge}岁 ${d.startYear}-${d.endYear} ${d.shiShen}`));

console.log('\n【择日：以本人 1995-03-08 为命主，扫 2026 年 9-10 月】');
const solar = L.Solar;
let bad=0, good=0, n=0;
for (let i=0;i<60;i++){
  const s = solar.fromYmd(2026,9,1).next(i);
  const lu = s.getLunar();
  const gz = lu.getDayInGanZhi();
  const rel = ML.dayRelation(p, { gz, naYin: lu.getDayNaYin() });
  n++;
  if (rel.hard) bad++; else if (rel.level==='good') good++;
  if (i<8 || rel.hard) {
    console.log(`    ${s.toYmd()} ${gz}  ${rel.hard?'【硬排除】':rel.level.padEnd(4)} ${String(rel.score).padStart(5)}  ${rel.notes.filter(x=>x.k!=='ping').map(x=>x.t).join('；')||'—'}`);
  }
}
console.log(`  共 ${n} 天：硬排除 ${bad} 天，吉 ${good} 天`);

// ══════════════════════════════════════════════════════════════════════════
//  解读层（js/reading.js）
// ══════════════════════════════════════════════════════════════════════════
require(__dirname+'/js/reading.js');
const RD = global.RD;

const ok = (n, cond, extra) => {
  cond ? pass++ : fail++;
  console.log(`  ${cond ? '✓' : '✗'} ${n.padEnd(34)} ${extra === undefined ? '' : extra}`);
};

console.log('\n【解读：结构化自检】');
const secs = RD.read(p, yun, 2026);
eq('解读出 6 节', secs.length, 6);
ok('每节都有标题/正文/依据',
   secs.every(s => s.h && s.body && Array.isArray(s.ev) && s.ev.length),
   secs.map(s => s.h + '(' + s.ev.length + ')').join(' '));
// 模板拼接最容易出的错就是漏了参数，蹦出 undefined / NaN / [object Object]
const junk = [];
secs.forEach(s => {
  s.body.replace(/<[^>]*>/g, ' ').split(/[，。；、：\s]+/).forEach(w => {
    if (/undefined|NaN|\[object|null/.test(w)) junk.push(s.h + ' → ' + w);
  });
});
ok('正文里没有 undefined/NaN/[object', junk.length === 0, junk.slice(0, 4).join(' | '));
ok('「一句话」点出最重与最轻的一组', /最重/.test(secs[0].body) && /最轻/.test(secs[0].body));
ok('神煞那一节把命里的星都解释了',
   p.shenSha.every(s => secs[3].body.indexOf(s.name) >= 0),
   p.shenSha.map(s => s.name).join(' '));
ok('大运那节写到了当前大运与今年',
   /现在走的是/.test(secs[5].body) && /今年 \d{4} 是/.test(secs[5].body));

console.log('\n【解读：十神口径】');
const gc = RD.groupCount(p);
const tot = Object.keys(gc).reduce((a, k) => a + gc[k].pct, 0);
ok('五组占比合计 ≈ 100', Math.abs(tot - 100) <= 2, tot);
ok('数量最多的一组占比最高',
   Object.keys(gc).sort((a, b) => gc[b].v - gc[a].v)[0] ===
   Object.keys(gc).sort((a, b) => gc[b].pct - gc[a].pct)[0]);
const sc = RD.ssCount(p);
ok('十神里不含「日主」这一项', sc['日主'] === undefined);
ok('十神计数都是正值', Object.keys(sc).every(k => sc[k] > 0), JSON.stringify(sc));

console.log('\n【解读：四柱关系】');
const prs = RD.branchPairs(p);
console.log('  ' + (prs.map(x => x.t).join('　') || '（无）'));
// 乙亥 己卯 戊戌 己未：亥卯未三合木、卯戌六合、未戌刑+破
ok('抓到亥卯未三合', prs.some(x => x.kinds.indexOf('三合') >= 0));
ok('抓到卯戌六合', prs.some(x => x.t.indexOf('卯六合') >= 0 || x.t.indexOf('六合') >= 0));
ok('未戌既报刑也报破（不能只取一个）',
   prs.some(x => x.kinds.indexOf('刑') >= 0 && x.kinds.indexOf('破') >= 0),
   prs.filter(x => x.kinds.length > 1).map(x => x.t).join(' '));
ok('一对地支不会重复出现', new Set(prs.map(x => x.a + x.b)).size === prs.length);
// 辰午酉亥自刑：自己跟自己才算，子丑寅这些不算
const selfXing = RD.branchPairs({ yearZhi: '辰', monthZhi: '辰', dayZhi: '子', hourZhi: '丑' });
ok('辰见辰报自刑', selfXing.some(x => x.a === x.b && x.kinds.indexOf('刑') >= 0),
   selfXing.map(x => x.t).join(' '));
ok('子见子不报自刑',
   RD.branchPairs({ yearZhi: '子', monthZhi: '子', dayZhi: '寅', hourZhi: '寅' })
     .every(x => x.kinds.indexOf('刑') < 0));

console.log('\n【合婚】');
const mk = o => ML.buildProfile(o);
const people = [
  mk({ name: 'A', date: '1995-03-08', time: '14:30', gender: 1 }),
  mk({ name: 'B', date: '1997-11-02', time: '08:15', gender: 0 }),
  mk({ name: 'C', date: '1988-06-15', time: '23:40', gender: 1 }),
  mk({ name: 'D', date: '2000-01-01', time: '03:00', gender: 0 })
];
let mBad = 0, mN = 0;
for (const x of people) for (const y of people) {
  if (x === y) continue;
  const m = RD.marriage(x, y);
  mN++;
  if (!m || typeof m.score !== 'number' || !m.items.length || !m.level) mBad++;
  if (m && m.items.some(it => !it.note || /undefined|NaN/.test(it.note))) mBad++;
}
ok(`${mN} 组配对都算得出来且有话说`, mBad === 0, mBad);
const mm = RD.marriage(people[0], people[1]);
console.log('  A×B:', mm.level, mm.score, '|', mm.items.map(i => i.t + '/' + i.s).join(' '));
ok('合婚的五层都在', mm.items.length === 5, mm.items.length);

console.log('\n【起名】');
const nmv = RD.names(people[0]);
ok('给出至少一组用字', nmv.rows.length >= 1);
ok('每组都有 20 个以上的字', nmv.rows.every(r => r.chars.length >= 20),
   nmv.rows.map(r => r.w + ':' + r.chars.length).join(' '));
ok('用字没有重复', nmv.rows.every(r => new Set(r.chars).size === r.chars.length));
ok('补的五行都落在喜用里',
   people[0].xiYong.good.length === 0 || nmv.rows.every(r => people[0].xiYong.good.indexOf(r.w) >= 0),
   nmv.rows.map(r => r.w).join(''));

console.log('\n【号码数理】');
let nBad = 0, seen81 = {};
for (let i = 0; i < 3000; i++) {
  const s = String(Math.floor(Math.random() * 1e11));
  const r = RD.numberLuck(s);
  if (!r || !(r.n >= 1 && r.n <= 81) || !r.luck || !r.text) nBad++;
}
ok('3000 个随机号码都归到 1–81', nBad === 0, nBad);
// 随机号码的和集中在中间，覆盖不到两头，所以再按位数和逐个扫一遍
for (let s = 1; s <= 200; s++) {
  const digits = '9'.repeat(Math.floor(s / 9)) + (s % 9 || '');
  seen81[RD.numberLuck(digits).n] = 1;
}
ok('1–81 每个数都能被算出来', Object.keys(seen81).length === 81, Object.keys(seen81).length);
eq('空输入返回 null', RD.numberLuck(''), 'null');
eq('全是汉字（没有数字字母）返回 null', RD.numberLuck('粤'), 'null');
eq('边界：和=1 → 数理 1', RD.numberLuck('1').n, 1);
eq('边界：和=81 → 数理 81', RD.numberLuck('9'.repeat(9)).n, 81);
eq('边界：和=82 → 滚回 1', RD.numberLuck('8'.repeat(10) + '2').n, 1);
ok('1–81 表没有空洞、每条都是「吉/半吉/凶 + 短语」',
   RD.S81.slice(1).every(x => /^(吉|半吉|凶)\|.+/.test(x)) && RD.S81.length === 82,
   RD.S81.length);

console.log('\n【择时】');
const hrsA = RD.hours(people[0], '2026-09-25');
eq('一天 13 个时辰', hrsA.length, 13);
eq('按分数倒序', hrsA.every((h, i) => i === 0 || hrsA[i - 1].score >= h.score), 'true');
ok('子时分成早晚两段',
   hrsA.some(h => h.label === '早子时') && hrsA.some(h => h.label === '晚子时'));
ok('每个时辰都有时段', hrsA.every(h => /^\d/.test(h.range)), hrsA.map(h => h.range).join(' '));
ok('冲本命的时辰一定被硬排除',
   hrsA.filter(h => h.notes.some(x => /冲(本命|年命)/.test(x))).every(h => h.hard));
ok('拿掉命主也能只按当天吉时挑', RD.hours(null, '2026-09-25').length === 13);
let hBad = 0;
for (const d of ['2026-01-01', '2026-02-28', '2026-06-15', '2026-12-31', '2027-02-04']) {
  const hs = RD.hours(people[0], d);
  if (hs.length !== 13 || hs.some(h => !h.gz || h.gz.length !== 2)) hBad++;
}
ok('跨年几个月都算得出来', hBad === 0, hBad);

console.log('\n【提醒】');
const rmd = RD.reminders(people, ['2026-11-11'], '2026-09-20', 120);
ok('标记的日子排在最前（最近的在前）', rmd.every((x, i) => i === 0 || rmd[i - 1].days <= x.days));
ok('只列 0–120 天内的', rmd.every(x => x.days >= 0 && x.days <= 120), rmd.map(x => x.days).join(' '));
ok('标记那天被认出来了', rmd.some(x => x.kind === 'fav' && x.when === '2026-11-11'));
// 闰月生 / 腊月三十生 / 2 月 29 日生：这几个是老出错的边界
const edge = [
  mk({ name: '闰月生', date: '2020-06-01', time: '12:00', gender: 1 }),
  mk({ name: '闰二生', date: '2004-03-21', time: '12:00', gender: 1 }),
  mk({ name: '闰四生', date: '2020-06-21', time: '12:00', gender: 0 }),
  mk({ name: '除夕生', date: '1994-02-09', time: '12:00', gender: 1 }),
  mk({ name: '二二九生', date: '1996-02-29', time: '12:00', gender: 1 })
];
let eBad = [];
for (const e of edge) {
  const r = RD.reminders([e], [], '2026-01-01', 400);
  if (!r.length) { eBad.push(e.name + ' 一条都没出'); continue; }
  if (r.some(x => !/^\d{4}-\d{2}-\d{2}$/.test(x.when) || x.days < 0)) eBad.push(e.name + ' 日期不对');
  console.log('    ' + e.name + '（' + e.lunarCn + '）→ ' +
    r.map(x => x.kind + ' ' + x.when).join('，'));
}
ok('闰月/除夕/2月29日都算得出来', eBad.length === 0, eBad.join(' | '));
ok('闰月生会额外说明按哪个四月算',
   /闰|正常月/.test(RD.reminders([edge[0]], [], '2026-01-01', 400).map(x => x.note).join('')));
// 回归：农历年跨公历年。1 月里「腊月生日」属上一个农历年，
// 早期版本从今年这个农历年找起，结果整整漏掉一年
const rJan = RD.reminders([edge[3]], [], '2026-01-01', 120);
ok('春节前的腊月生日不会漏到明年',
   rJan.some(x => x.kind === 'lunar' && x.when < '2026-03-01'),
   rJan.map(x => x.kind + ' ' + x.when).join(' '));

console.log('\n【导出日历 .ics】');
const ICS_OPTS = { years: 10, stamp: '2026-09-20T00:00:00Z' };
const ICS_PROFS = people.slice(0, 2);          // A、B 两个人
const ics = RD.ics(ICS_PROFS, ['2026-11-11'], '2026-09-20', ICS_OPTS);
ok('导出得出来', typeof ics === 'string' && ics.length > 0, ics ? ics.length + ' 字节' : '');
ok('BEGIN/END:VCALENDAR 各一个',
   (ics.match(/BEGIN:VCALENDAR/g) || []).length === 1 &&
   (ics.match(/END:VCALENDAR/g) || []).length === 1);
// RFC 5545 要求 CRLF。用 LF 的话 Outlook 会读成一整行
const segs = ics.split('\n');
ok('全部用 CRLF 换行', segs[segs.length - 1] === '' && segs.slice(0, -1).every(l => l.endsWith('\r')));
ok('DTSTAMP 是 UTC 格式', /^DTSTAMP:\d{8}T\d{6}Z$/m.test(ics));

const phys = ics.split('\r\n').filter(l => l !== '');
// ★ 折行是这里最容易错的地方：数的是字节不是字符，一个汉字 3 字节，
//   按 slice(0,75) 折会把字劈成两半，日历里就是一片乱码方块
const tooLong = phys.filter(l => Buffer.byteLength(l, 'utf8') > 75);
ok('每行不超过 75 字节（中文按字节算）', tooLong.length === 0,
   tooLong.slice(0, 2).map(l => Buffer.byteLength(l, 'utf8') + 'B ' + l.slice(0, 24)).join(' | '));
ok('没有折坏的字（U+FFFD）', ics.indexOf('�') < 0);

// 把续行接回去，应该还原成一行行完整的「键:值」
const logical = [];
for (const l of phys) {
  if (l[0] === ' ' && logical.length) logical[logical.length - 1] += l.slice(1);
  else logical.push(l);
}
const KEYRE = /^(BEGIN|END|VERSION|CALSCALE|METHOD|PRODID|NAME|X-WR-CALNAME|UID|DTSTAMP|DTSTART|DTEND|SUMMARY|DESCRIPTION|TRANSP|TRIGGER|ACTION)(;[^:]*)?:/;
const badKey = logical.filter(l => !KEYRE.test(l));
ok('折开的行能还原成完整键值对', badKey.length === 0, badKey.slice(0, 3).join(' | '));
const icsText = logical.filter(l => /^(SUMMARY|DESCRIPTION):/.test(l)).join('\n');
ok('正文里没有 HTML 残留', !/<(span|b|br)\b|&amp;|&lt;/.test(icsText),
   (icsText.match(/<(span|b)\b|&amp;/g) || []).slice(0, 3).join(' '));

const evs = ics.split('BEGIN:VEVENT').slice(1);
// 生日每年一次 → ×10；标记的日子是单次事件，不乘
const WANT = ICS_PROFS.length * 2 * 10 + 1;
ok('事件数 = 生日 × 年数 + 单次事件数', evs.length === WANT, evs.length + ' 条（期望 ' + WANT + '）');
ok('每个事件都有 UID/DTSTAMP/DTSTART/DTEND/SUMMARY',
   evs.every(e => /UID:/.test(e) && /DTSTAMP:/.test(e) && /DTSTART;VALUE=DATE:/.test(e) &&
                  /DTEND;VALUE=DATE:/.test(e) && /SUMMARY:/.test(e)));
const uids = evs.map(e => (e.match(/UID:(\S+)/) || [])[1]);
ok('UID 不重复（不同的日在不同年，同一天的不同事也不同）',
   uids.every(Boolean) && new Set(uids).size === uids.length, uids.length);
ok('事件不占「忙碌」，且提前一天提醒',
   evs.every(e => /TRANSP:TRANSPARENT/.test(e) && /TRIGGER:-P1D/.test(e)));
// 整天事件的 DTEND 是「不含」的，写错就成了隔一天才结束
const dayAfter = s => { const d = new Date(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8) + 1);
  return d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0'); };
ok('DTEND = DTSTART 的第二天', evs.every(e => {
  const a = (e.match(/DTSTART;VALUE=DATE:(\d{8})/) || [])[1];
  const b = (e.match(/DTEND;VALUE=DATE:(\d{8})/) || [])[1];
  return a && b && dayAfter(a) === b;
}));
const allDays = evs.map(e => (e.match(/DTSTART;VALUE=DATE:(\d{8})/) || [])[1]).sort();
// 第 10 次农历生日最晚可以落到 384×10 天之外（农历年比公历年长），所以放宽到 11 年
ok('最远的一条没超出约 11 年', allDays[allDays.length - 1] <= '20371001', allDays[allDays.length - 1]);
const kindOf = e => (e.match(/UID:([a-z]+)-/) || [])[1];
ok('公历/农历生日各 20 条（2 人 × 10 年）',
   evs.filter(e => kindOf(e) === 'birth').length === 20 &&
   evs.filter(e => kindOf(e) === 'lunar').length === 20,
   'birth ' + evs.filter(e => kindOf(e) === 'birth').length +
   ' / lunar ' + evs.filter(e => kindOf(e) === 'lunar').length);

// 标记的日子标题都一样，按标题分组会互相顶掉，10 个标记只导出 10 条就错了
const manyFav = ['2026-10-01', '2026-10-02', '2026-10-03', '2026-11-01'];
const fics = RD.ics([], manyFav, '2026-09-20', { years: 3, stamp: '2026-09-20T00:00:00Z' });
ok('多个标记的日子各导出各的（不按标题合并）',
   fics.split('BEGIN:VEVENT').length - 1 === manyFav.length, fics.split('BEGIN:VEVENT').length - 1);

// 标题里的逗号不转义的话，日历会把它当成分隔符，事件就裂成两个属性
const cm = RD.ics([mk({ name: '张,三', date: '1990-05-05', time: '12:00', gender: 1 })], [],
  '2026-09-20', { years: 1, stamp: '2026-09-20T00:00:00Z' });
ok('标题里的逗号被转义', /SUMMARY:.*\\,/.test(cm));

eq('没有任何档案和标记时返回 null', RD.ics([], [], '2026-09-20', ICS_OPTS), 'null');

// 除夕生 / 2 月 29 日生 / 闰月生：reminders() 里那几个老出错的边界，导出时也要过一遍
const eics = RD.ics(edge, ['2026-12-25'], '2026-01-01', { years: 3, stamp: '2026-01-01T00:00:00Z' });
ok('除夕/2月29日/闰月生都导得出来', typeof eics === 'string' && eics.length > 0);
ok('这几个边界案例一条不漏',
   eics.split('BEGIN:VEVENT').length - 1 === edge.length * 2 * 3 + 1,
   (eics.split('BEGIN:VEVENT').length - 1) + ' 条（期望 ' + (edge.length * 2 * 3 + 1) + '）');
// 这条是「为什么不能用 RRULE:FREQ=YEARLY」的证据
const lunarDays = RD.ics([people[0]], [], '2026-09-20', { years: 5, stamp: '2026-09-20T00:00:00Z' })
  .split('BEGIN:VEVENT').slice(1).filter(e => /农历生日/.test(e))
  .map(e => (e.match(/DTSTART;VALUE=DATE:(\d{8})/) || [])[1].slice(4, 8));
ok('农历生日每年的公历日子确实在变（所以用不了 RRULE）',
   new Set(lunarDays).size >= 3, lunarDays.join(' '));

console.log(`\n通过 ${pass}，失败 ${fail}`);
process.exit(fail?1:0);
