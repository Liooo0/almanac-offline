/* ============================================================================
 * 命理引擎 —— 命主档案 · 四柱十神 · 命理神煞 · 结合生辰的择日
 * ----------------------------------------------------------------------------
 * 依赖 vendor/lunar.min.js（全局 Solar / Lunar / EightChar）。
 * 库里已提供、且可信的部分直接复用：四柱、纳音、藏干、旬空、大运、流年、流月。
 * 库没有、或包在 i18n 里不好用的部分自己实现：十神、命理神煞、地支刑冲合害。
 *
 * 【口径说明】十神与神煞用的是《渊海子平》《三命通会》的通行版本，各家小异处
 * （如乙羊刃在寅或在辰）已在注释里标出。择日的轻重权重没有古法可依——古书只
 * 说「忌」，不说「忌几分」。这里给的是可调的经验值，全部集中在 ML.RULES，
 * 觉得不合自己的用法就直接改。
 * ========================================================================== */
(function (root) {
  'use strict';

  // ── 干支基础 ────────────────────────────────────────────────────────────
  const GAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  const ZHI = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  const ZODIAC = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

  const GAN_WX = { 甲: '木', 乙: '木', 丙: '火', 丁: '火', 戊: '土', 己: '土', 庚: '金', 辛: '金', 壬: '水', 癸: '水' };
  const ZHI_WX = { 子: '水', 丑: '土', 寅: '木', 卯: '木', 辰: '土', 巳: '火', 午: '火', 未: '土', 申: '金', 酉: '金', 戌: '土', 亥: '水' };
  const GAN_YANG = { 甲: 1, 乙: 0, 丙: 1, 丁: 0, 戊: 1, 己: 0, 庚: 1, 辛: 0, 壬: 1, 癸: 0 };  // 1=阳

  const SHENG = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };   // 我生者
  const KE = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };      // 我克者

  // ── 地支关系 ────────────────────────────────────────────────────────────
  const toMap = pairs => {
    const m = {};
    for (const [a, b] of pairs) { m[a] = b; m[b] = a; }
    return m;
  };
  const CHONG = toMap([['子', '午'], ['丑', '未'], ['寅', '申'], ['卯', '酉'], ['辰', '戌'], ['巳', '亥']]);
  const HE = toMap([['子', '丑'], ['寅', '亥'], ['卯', '戌'], ['辰', '酉'], ['巳', '申'], ['午', '未']]);
  const HAI = toMap([['子', '未'], ['丑', '午'], ['寅', '巳'], ['卯', '辰'], ['申', '亥'], ['酉', '戌']]);
  const PO = toMap([['子', '酉'], ['丑', '辰'], ['寅', '亥'], ['卯', '午'], ['巳', '申'], ['未', '戌']]);

  // 三刑：寅巳申、丑戌未；子卯相刑；辰午酉亥自刑
  const SAN_XING = [['寅', '巳', '申'], ['丑', '戌', '未']];
  const ZI_XING_ZHI = ['辰', '午', '酉', '亥'];
  function xingWith(z) {
    for (const g of SAN_XING) if (g.includes(z)) return g.filter(x => x !== z);
    if (z === '子') return ['卯'];
    if (z === '卯') return ['子'];
    if (ZI_XING_ZHI.includes(z)) return [z];      // 自刑
    return [];
  }

  // 三合局：申子辰水、亥卯未木、寅午戌火、巳酉丑金
  const SAN_HE = {};
  for (const [set, wx] of [[['申', '子', '辰'], '水'], [['亥', '卯', '未'], '木'],
                           [['寅', '午', '戌'], '火'], [['巳', '酉', '丑'], '金']]) {
    for (const z of set) SAN_HE[z] = { set, wx };
  }
  function sanHe(a, b) {
    const A = SAN_HE[a], B = SAN_HE[b];
    return !!(A && B && A.wx === B.wx && a !== b);
  }

  // ── 十神 ────────────────────────────────────────────────────────────────
  // 以日干为「我」：
  //   同五行 阴阳同 → 比肩，异 → 劫财
  //   我生者 阴阳同 → 食神，异 → 伤官
  //   我克者 阴阳同 → 偏财，异 → 正财
  //   克我者 阴阳同 → 七杀，异 → 正官
  //   生我者 阴阳同 → 偏印，异 → 正印
  function shiShen(dayGan, otherGan) {
    if (!dayGan || !otherGan) return '';
    if (dayGan === otherGan) return '比肩';
    const me = GAN_WX[dayGan], you = GAN_WX[otherGan];
    const same = GAN_YANG[dayGan] === GAN_YANG[otherGan];
    if (you === me) return same ? '比肩' : '劫财';
    if (SHENG[me] === you) return same ? '食神' : '伤官';
    if (KE[me] === you) return same ? '偏财' : '正财';
    if (KE[you] === me) return same ? '七杀' : '正官';
    if (SHENG[you] === me) return same ? '偏印' : '正印';
    return '';
  }
  // 十神归组，便于按「吉／凶／平」粗分
  const SS_JI = { 正官: 1, 正财: 1, 正印: 1, 食神: 1 };      // 四吉神
  const SS_XIONG = { 七杀: 1, 伤官: 1, 劫财: 1, 偏印: 1 };   // 四凶神
  function ssNature(ss) { return SS_JI[ss] ? '吉' : SS_XIONG[ss] ? '凶' : '平'; }

  // ── 命理神煞 ────────────────────────────────────────────────────────────
  // 通行口诀，各家小异处已标注
  const TABLE = {
    // 天乙贵人：甲戊庚牛羊，乙己鼠猴乡，丙丁猪鸡位，壬癸兔蛇藏，六辛逢马虎
    tianYi: { 甲: '丑未', 戊: '丑未', 庚: '丑未', 乙: '子申', 己: '子申',
              丙: '亥酉', 丁: '亥酉', 壬: '卯巳', 癸: '卯巳', 辛: '午寅' },
    // 文昌贵人
    wenChang: { 甲: '巳', 乙: '午', 丙: '申', 丁: '酉', 戊: '申', 己: '酉',
                庚: '亥', 辛: '子', 壬: '寅', 癸: '卯' },
    // 禄神（临官位）
    luShen: { 甲: '寅', 乙: '卯', 丙: '巳', 丁: '午', 戊: '巳', 己: '午',
              庚: '申', 辛: '酉', 壬: '亥', 癸: '子' },
    // 羊刃（帝旺位）—— 阴干取刃古有两说，此处从「乙寅、丁己巳」通行本
    yangRen: { 甲: '卯', 乙: '寅', 丙: '午', 丁: '巳', 戊: '午', 己: '巳',
               庚: '酉', 辛: '申', 壬: '子', 癸: '亥' }
  };
  // 三合局起煞：按年支（或日支）所属三合局查
  const BY_SANHE = {
    桃花: { 申: '酉', 子: '酉', 辰: '酉', 寅: '卯', 午: '卯', 戌: '卯',
            巳: '午', 酉: '午', 丑: '午', 亥: '子', 卯: '子', 未: '子' },
    驿马: { 申: '寅', 子: '寅', 辰: '寅', 寅: '申', 午: '申', 戌: '申',
            巳: '亥', 酉: '亥', 丑: '亥', 亥: '巳', 卯: '巳', 未: '巳' },
    华盖: { 申: '辰', 子: '辰', 辰: '辰', 寅: '戌', 午: '戌', 戌: '戌',
            巳: '丑', 酉: '丑', 丑: '丑', 亥: '未', 卯: '未', 未: '未' },
    将星: { 申: '子', 子: '子', 辰: '子', 寅: '午', 午: '午', 戌: '午',
            巳: '酉', 酉: '酉', 丑: '酉', 亥: '卯', 卯: '卯', 未: '卯' }
  };
  // 孤辰寡宿（年支查）
  const GU_GUA = {
    亥: ['寅', '戌'], 子: ['寅', '戌'], 丑: ['寅', '戌'],
    寅: ['巳', '丑'], 卯: ['巳', '丑'], 辰: ['巳', '丑'],
    巳: ['申', '辰'], 午: ['申', '辰'], 未: ['申', '辰'],
    申: ['亥', '未'], 酉: ['亥', '未'], 戌: ['亥', '未']
  };

  // 天干五合：甲己合土、乙庚合金、丙辛合水、丁壬合木、戊癸合火
  const GAN_HE = toMap([['甲', '己'], ['乙', '庚'], ['丙', '辛'], ['丁', '壬'], ['戊', '癸']]);
  const GAN_CHONG = toMap([['甲', '庚'], ['乙', '辛'], ['丙', '壬'], ['丁', '癸']]);  // 戊己无冲

  const PILLAR_CN = ['年柱', '月柱', '日柱', '时柱'];

  /**
   * 查命主四柱中的神煞。
   * 天乙／文昌／禄神／羊刃以日干查，桃花／驿马／华盖／将星以年支或日支查，
   * 孤辰寡宿以年支查——**四柱地支都要过一遍**，只查年支日支会漏。
   */
  function shenShaOf(p) {
    const out = [], seen = {};
    const zhis = [p.yearZhi, p.monthZhi, p.dayZhi, p.hourZhi];
    const add = (name, zhi, at) => {
      const k = name + '|' + at;
      if (seen[k]) return;
      seen[k] = 1;
      out.push({ name, zhi, at });
    };
    const ty = TABLE.tianYi[p.dayGan] || '';
    zhis.forEach((z, i) => {
      if (!z) return;
      if (ty.indexOf(z) >= 0) add('天乙贵人', z, PILLAR_CN[i]);
      if (TABLE.wenChang[p.dayGan] === z) add('文昌贵人', z, PILLAR_CN[i]);
      if (TABLE.luShen[p.dayGan] === z) add('禄神', z, PILLAR_CN[i]);
      if (TABLE.yangRen[p.dayGan] === z) add('羊刃', z, PILLAR_CN[i]);
    });
    for (const k of ['桃花', '驿马', '华盖', '将星']) {
      const t1 = BY_SANHE[k][p.yearZhi], t2 = BY_SANHE[k][p.dayZhi];
      zhis.forEach((z, i) => { if (z && (z === t1 || z === t2)) add(k, z, PILLAR_CN[i]); });
    }
    const gg = GU_GUA[p.yearZhi];
    if (gg) {
      zhis.forEach((z, i) => {
        if (!z) return;
        if (z === gg[0]) add('孤辰', z, PILLAR_CN[i]);
        if (z === gg[1]) add('寡宿', z, PILLAR_CN[i]);
      });
    }
    // 同一神煞落在多柱就并成一条，免得「华盖 日柱」「华盖 时柱」看着啰嗦
    const merged = [], mi = {};
    for (const s of out) {
      if (mi[s.name] == null) { mi[s.name] = merged.length; merged.push({ name: s.name, zhi: s.zhi, at: s.at }); }
      else merged[mi[s.name]].at += '·' + s.at;
    }
    return merged;
  }

  // ── 命主档案 ────────────────────────────────────────────────────────────
  /**
   * @param {object} o { name, date:'YYYY-MM-DD', time:'HH:MM', gender:1男/0女, place }
   * @returns 命主档案；date 非法返回 null
   */
  function buildProfile(o) {
    if (!o || !o.date) return null;
    const [y, m, d] = o.date.split('-').map(Number);
    if (!y || !m || !d) return null;
    const hm = String(o.time || '12:00').split(':');
    const hh = parseInt(hm[0], 10) || 0, mi = parseInt(hm[1], 10) || 0;

    const solar = Solar.fromYmdHms(y, m, d, hh, mi, 0);
    const lunar = solar.getLunar();
    const ec = lunar.getEightChar();

    const p = {
      name: o.name || '本人',
      date: o.date,
      time: (o.time || '12:00'),
      gender: (o.gender === 0 || o.gender === '女') ? 0 : 1,
      solar: solar.toYmd(),
      lunarCn: lunar.toString(),
      shengXiao: lunar.getYearShengXiao(),
      xingZuo: solar.getXingZuo(),
      // 四柱
      pillars: [ec.getYear(), ec.getMonth(), ec.getDay(), ec.getTime()],
      yearGan: ec.getYearGan(), yearZhi: ec.getYearZhi(),
      monthGan: ec.getMonthGan(), monthZhi: ec.getMonthZhi(),
      dayGan: ec.getDayGan(), dayZhi: ec.getDayZhi(),
      hourGan: ec.getTimeGan(), hourZhi: ec.getTimeZhi(),
      // 十神（地支取藏干本气）
      shiShen: {
        year: shiShen(ec.getDayGan(), ec.getYearGan()),
        month: shiShen(ec.getDayGan(), ec.getMonthGan()),
        day: '日主',
        hour: shiShen(ec.getDayGan(), ec.getTimeGan())
      },
      // 纳音
      naYin: { year: ec.getYearNaYin(), month: ec.getMonthNaYin(), day: ec.getDayNaYin(), hour: ec.getTimeNaYin() },
      // 旬空（逐柱）/ 胎元 / 命宫 / 身宫 / 地势
      xunKong: ec.getDayXunKong(),
      xunKongAll: [ec.getYearXunKong(), ec.getMonthXunKong(), ec.getDayXunKong(), ec.getTimeXunKong()],
      taiYuan: ec.getTaiYuan(), mingGong: ec.getMingGong(), shenGong: ec.getShenGong(),
      diShi: [ec.getYearDiShi(), ec.getMonthDiShi(), ec.getDayDiShi(), ec.getTimeDiShi()],
      wuXing: [ec.getYearWuXing(), ec.getMonthWuXing(), ec.getDayWuXing(), ec.getTimeWuXing()],
      hideGan: [ec.getYearHideGan(), ec.getMonthHideGan(), ec.getDayHideGan(), ec.getTimeHideGan()]
    };
    p.riZhu = p.dayGan + p.dayZhi;
    p.shenSha = shenShaOf(p);
    p.wuXingCount = countWuXing(p);
    p.strong = judgeStrong(p);
    p.xiYong = pickXiYong(p);
    return p;
  }

  /** 八字五行统计（含地支藏干） */
  function countWuXing(p) {
    const c = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
    GAN.forEach(() => {});
    for (const g of [p.yearGan, p.monthGan, p.dayGan, p.hourGan]) c[GAN_WX[g]]++;
    for (const z of [p.yearZhi, p.monthZhi, p.dayZhi, p.hourZhi]) c[ZHI_WX[z]]++;
    // 藏干按本气计（中气余气不额外加权，避免过度解读）
    return c;
  }

  /**
   * 日主强弱：以「同类（比劫+印）vs 异类（食伤+财+官杀）」的粗略票数判断。
   * 这只是入门级的月令权重法，不做真正的旺衰格局分析——真要精算得看月令得时、
   * 地支通根、天干透出，各家算法差异很大，这里只给出一个倾向性的参考。
   */
  function judgeStrong(p) {
    const me = GAN_WX[p.dayGan];
    const c = p.wuXingCount;
    const shengMe = Object.keys(SHENG).find(k => SHENG[k] === me);   // 生我者
    const woSheng = SHENG[me];                                        // 我生者
    const woKe = KE[me];                                              // 我克者
    const keMe = Object.keys(KE).find(k => KE[k] === me);             // 克我者
    const same = c[me] + c[shengMe];
    const diff = c[woSheng] + c[woKe] + c[keMe];
    // 月令得力额外加权
    const monthWx = ZHI_WX[p.monthZhi];
    const monthBonus = (monthWx === me || monthWx === shengMe) ? 1.5 : -0.5;
    const score = same + monthBonus - diff;
    return { same, diff, score, label: score > 1 ? '偏强' : score < -1 ? '偏弱' : '中和' };
  }

  /** 喜用神（由强弱倾向粗取；真判断需格局与调候，此处只作筛选参考） */
  function pickXiYong(p) {
    const me = GAN_WX[p.dayGan];
    const shengMe = Object.keys(SHENG).find(k => SHENG[k] === me);
    const woSheng = SHENG[me], woKe = KE[me];
    const keMe = Object.keys(KE).find(k => KE[k] === me);
    if (p.strong.label === '偏强') return { good: [woSheng, woKe, keMe], bad: [me, shengMe] };
    if (p.strong.label === '偏弱') return { good: [me, shengMe], bad: [woKe, keMe] };
    return { good: [], bad: [] };
  }

  // ── 大运 / 流年 ─────────────────────────────────────────────────────────
  /** 起运与大运。sect: 1=按节气（默认），2=按农历 */
  function buildYun(profile, sect) {
    if (!profile) return null;
    try {
      const [y, m, d] = profile.date.split('-').map(Number);
      const ec = Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar().getEightChar();
      const yun = ec.getYun(profile.gender, sect || 1);
      const daYun = yun.getDaYun()
        .filter(dy => dy.getGanZhi())            // 首项是「起运前」，干支为空，去掉
        .map(dy => ({
        gz: dy.getGanZhi(),
        startAge: dy.getStartAge(), endAge: dy.getEndAge(),
        startYear: dy.getStartYear(), endYear: dy.getEndYear(),
        gan: dy.getGanZhi() ? dy.getGanZhi()[0] : '',
        zhi: dy.getGanZhi() ? dy.getGanZhi()[1] : '',
        shiShen: dy.getGanZhi() ? shiShen(profile.dayGan, dy.getGanZhi()[0]) : '',
        liuNian: (dy.getLiuNian() || []).map(ln => ({
          year: ln.getYear(), age: ln.getAge(), gz: ln.getGanZhi(),
          shiShen: shiShen(profile.dayGan, ln.getGanZhi()[0])
        }))
      }));
      return {
        qiYun: { year: yun.getStartYear(), month: yun.getStartMonth(), day: yun.getStartDay(),
                 solar: yun.getStartSolar() ? yun.getStartSolar().toYmd() : '' },
        forward: yun.isForward(),
        daYun
      };
    } catch (e) { return null; }
  }

  // ── 结合生辰的择日 ──────────────────────────────────────────────────────
  /**
   * 权重表。古书只说「忌」不说「忌几分」，这里给的是经验值，可自行调整。
   * 带 hard:true 的项是硬排除（不进入候选池），其余只影响排序与提示。
   */
  const RULES = {
    hard: ['chongNian', 'chongRi', 'xingNian'],   // 日支冲年命／冲本命／刑年命 —— 传统大忌
    weight: {
      chongNian: -1000, chongRi: -1000, xingNian: -500, xingRi: -200,
      chongGanNian: -40,          // 日干冲年干
      hai: -20, po: -12,
      he: 15, sanHe: 20,
      tianYi: 14, luShen: 10, wenChang: 7, jiShenSS: 8,
      yangRen: -25, xiongSS: -6, taoHua: -4, yima: -2
    }
  };

  /**
   * 某一天对某命主的关系
   * @param {object} p     命主档案（buildProfile 的返回）
   * @param {object} day   { gz:'戊戌', zhi, gan, naYin, chong }
   * @returns {object}     { level:'bad|warn|ok|good', hard:bool, score, notes:[{t,k}] }
   */
  function dayRelation(p, day) {
    const notes = [];
    let score = 0, hard = false;
    if (!p || !day || !day.gz) return { level: 'ok', hard: false, score: 0, notes };
    const dg = day.gz[0], dz = day.gz[1];
    const W = RULES.weight, isHard = k => RULES.hard.indexOf(k) >= 0;

    // 1) 日支 与 命主年支 / 日支
    for (const [kind, pz, lbl] of [['Nian', p.yearZhi, '年命'], ['Ri', p.dayZhi, '本命']]) {
      if (!pz) continue;
      if (dz === CHONG[pz]) {
        const k = 'chong' + kind; score += W[k]; if (isHard(k)) hard = true;
        notes.push({ t: '日支' + dz + '冲' + lbl + pz, k });
      } else if (dz === HE[pz]) {
        score += W.he; notes.push({ t: '日支' + dz + '合' + lbl + pz, k: 'he' });
      } else if (dz === HAI[pz]) {
        score += W.hai; notes.push({ t: '日支' + dz + '害' + lbl + pz, k: 'hai' });
      } else if (dz === PO[pz]) {
        score += W.po; notes.push({ t: '日支' + dz + '破' + lbl + pz, k: 'po' });
      } else if (sanHe(dz, pz)) {
        score += W.sanHe; notes.push({ t: '日支' + dz + '与' + lbl + pz + '三合', k: 'sanHe' });
      }
      // 刑
      if (dz !== pz && xingWith(dz).includes(pz)) {
        const k = 'xing' + kind; score += W[k]; if (isHard(k)) hard = true;
        notes.push({ t: '日支' + dz + '刑' + lbl + pz, k });
      }
    }
    // 自刑（日支与命主日支同为辰午酉亥）
    if (dz === p.dayZhi && ZI_XING_ZHI.includes(dz)) {
      score += W.xingRi; notes.push({ t: '日支' + dz + '自刑', k: 'xingRi' });
    }

    // 2) 日干 对 命主日干：十神
    const ss = shiShen(p.dayGan, dg);
    if (ss) {
      const nat = ssNature(ss);
      if (nat === '吉') { score += W.jiShenSS; notes.push({ t: '日干' + dg + '为' + ss + '（吉神）', k: 'jiShenSS' }); }
      else if (nat === '凶') { score += W.xiongSS; notes.push({ t: '日干' + dg + '为' + ss + '（凶神）', k: 'xiongSS' }); }
      else notes.push({ t: '日干' + dg + '为' + ss, k: 'ping' });
    }
    // 天干冲
    if (p.yearGan && GAN_CHONG[dg] === p.yearGan) {
      score += W.chongGanNian; notes.push({ t: '日干' + dg + '冲年干' + p.yearGan, k: 'chongGanNian' });
    }

    // 3) 神煞：以日支查命主神煞
    const ty = TABLE.tianYi[p.dayGan] || '';
    if (ty.includes(dz)) { score += W.tianYi; notes.push({ t: '日支' + dz + '为天乙贵人', k: 'tianYi' }); }
    if (TABLE.luShen[p.dayGan] === dz) { score += W.luShen; notes.push({ t: '日支' + dz + '为禄神', k: 'luShen' }); }
    if (TABLE.wenChang[p.dayGan] === dz) { score += W.wenChang; notes.push({ t: '日支' + dz + '为文昌', k: 'wenChang' }); }
    if (TABLE.yangRen[p.dayGan] === dz) { score += W.yangRen; notes.push({ t: '日支' + dz + '为羊刃', k: 'yangRen' }); }
    if (BY_SANHE.桃花[p.yearZhi] === dz) { score += W.taoHua; notes.push({ t: '日支' + dz + '为桃花', k: 'taoHua' }); }
    if (BY_SANHE.驿马[p.yearZhi] === dz) { score += W.yima; notes.push({ t: '日支' + dz + '为驿马', k: 'yima' }); }

    // 4) 纳音生克：日纳音 对 年命纳音（纳音末字即其五行，如「山头火」→ 火）
    const a = (day.naYin || '').slice(-1), b = (p.naYin.year || '').slice(-1);
    if (SHENG[a] && SHENG[b]) {
      if (a === b) score += 3;
      else if (SHENG[a] === b) { score += 6; notes.push({ t: '日纳音' + a + '生命主年命' + b, k: 'naYin' }); }
      else if (KE[a] === b) { score -= 8; notes.push({ t: '日纳音' + a + '克命主年命' + b, k: 'naYin' }); }
    }

    const level = hard ? 'bad' : score >= 25 ? 'good' : score > 0 ? 'ok' : score > -30 ? 'ok' : 'warn';
    return { level, hard, score, notes, shiShen: ss };
  }

  root.ML = {
    GAN, ZHI, ZODIAC, GAN_WX, ZHI_WX, GAN_YANG, SHENG, KE,
    CHONG, HE, HAI, PO, SAN_XING, SAN_HE, ZI_XING_ZHI, GAN_HE, GAN_CHONG,
    xingWith, sanHe, shiShen, ssNature, SS_JI, SS_XIONG,
    TABLE, BY_SANHE, GU_GUA, shenShaOf,
    buildProfile, countWuXing, judgeStrong, pickXiYong,
    buildYun, RULES, dayRelation
  };
})(typeof globalThis !== 'undefined' ? globalThis
   : typeof window !== 'undefined' ? window : this);
