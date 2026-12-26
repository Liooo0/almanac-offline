/* ============================================================================
 * 解读层 —— 把命盘上那堆术语翻译成人话
 * ----------------------------------------------------------------------------
 * 输入是 ML.buildProfile() 算好的档案，输出是**成段的说明文字**：
 * 不联网、不调模型、不传数据，全是本地按规则拼的。三块内容：
 *
 *   1. 命理解读   read(p)       —— 命盘→性格、十神、神煞、合冲、大运流年
 *   2. 命理小工具 marriage/names/numberLuck/hours
 *   3. 依据       EVID(p)       —— 每段话挂上它是从哪几个字段推出来的
 *
 * 【口径】这里说的每一条都能在命盘上指出来（见「依据」），不是凭空断语。
 * 但传统里同一张盘各家讲的轻重不同，本文件取的是通行讲法，只当参考。
 * ========================================================================== */
(function (root) {
  'use strict';

  const ML = root.ML;
  const GAN_WX = ML.GAN_WX, ZHI_WX = ML.ZHI_WX;

  // ── 五行底色 ────────────────────────────────────────────────────────────
  const WX_DESC = {
    木: { n: '木', xing: '生发、条达', good: '直、有主见、肯往上长、喜欢张罗事情', bad: '认死理、不服管、绕不过弯' },
    火: { n: '火', xing: '明亮、外放', good: '热得快、反应快、会来事、藏不住话', bad: '急、坐不住、三分钟热度' },
    土: { n: '土', xing: '承载、厚实', good: '稳、能扛事、守信用、让人踏实', bad: '慢、懒得变、容易原地打转' },
    金: { n: '金', xing: '收敛、锋利', good: '果断、讲规矩、办事利落、重效率', bad: '硬、话说太直、不好商量' },
    水: { n: '水', xing: '流动、通变', good: '灵活、会转弯、想得多、学东西快', bad: '散、拿不定主意、想法多做得少' }
  };
  const WX_SCENE = {
    木: '植物、木头、绿色、东方、清晨、教育文化、成长型的事',
    火: '灯、阳光、红色、南方、正午、传媒表演、露脸的事',
    土: '土地、陶瓷、黄色、中央、黄昏、房产建筑、需要熬的事',
    金: '金属、白色、西方、傍晚、机械金融、讲规矩的事',
    水: '水、黑色、北方、夜里、物流贸易、要动脑子的事'
  };
  // 生我者
  const SHENG = ML.SHENG;
  const SHENG_ME = {};
  Object.keys(SHENG).forEach(k => { SHENG_ME[SHENG[k]] = k; });

  // ── 十神 ────────────────────────────────────────────────────────────────
  const SS_GROUP = {
    正印: '印', 偏印: '印',
    比肩: '比劫', 劫财: '比劫',
    食神: '食伤', 伤官: '食伤',
    正财: '财', 偏财: '财',
    正官: '官杀', 七杀: '官杀'
  };
  const GROUP_DESC = {
    印: { n: '印', what: '学习、文凭、文书、长辈和靠山、名声',
          many: '盘里印重：靠「学」和「有人撑」的成分大。适合考证、进修、进体系、跟对的人，遇事习惯先找资源而不是硬拼。印太重又会想太多、动得少，变成「一直准备、一直不出手」。',
          few: '印薄：少现成的靠山和门路，多半得自己趟。好处是动手早、不等人。' },
    比劫: { n: '比劫', what: '同辈、朋友、合伙、竞争、自己的主张',
          many: '盘里比劫重：自我主张强，爱跟人并排站，适合组队、合伙、做需要横向协调的事。但比劫夺财——合伙要先把账和退出机制说清楚，借钱、担保这类事最伤。',
          few: '比劫轻：不太靠同辈，习惯一个人办事，好处是账目干净，坏处是少了照应。' },
    食伤: { n: '食伤', what: '表达、手艺、创作、教人、孩子',
          many: '盘里食伤重：有输出的本事，嘴上手上都来得。适合做产品、写东西、讲课、带徒弟——靠作品说话。但食伤克官，太锋利会跟规矩和上级顶，也容易操心劳神。',
          few: '食伤轻：不太爱讲、更愿意闷头做；有想法但表达这一环要刻意练。' },
    财: { n: '财', what: '收入、经营、务实、东西和账目',
          many: '盘里财重：务实，对钱和资源敏感，善于把事落成结果。适合经营、买卖、管钱管物。财多身弱就要留意——接得住的才叫财，接不住的是耗。',
          few: '财轻：对攒钱这件事没那么上心，或者挣得到却留不住，最好把理财做成规矩而不是靠感觉。' },
    官杀: { n: '官杀', what: '职位、规则、责任、压力、管着你的人',
          many: '盘里官杀重：有规矩感，扛得住压，适合在体系里往上走，或者做要担责的位置。官杀太旺则常年绷着，得有出口（运动、爱好、能说话的人）。',
          few: '官杀轻：不喜欢被管，也不太靠职位定义自己，更适合自由度高的活法。' }
  };
  const SS_DESC = {
    正官: '规矩内的位置与责任，稳当但要有台阶',
    七杀: '硬碰硬的挑战与压力，逼出来的本事',
    正财: '一分耕耘一分收获的死工资型收入',
    偏财: '机会型、流动型的钱，来得快去得也快',
    正印: '正统的学历、文书、贵人与庇护',
    偏印: '偏门的学问、直觉、手艺与独门技巧',
    食神: '顺其自然的产出，享受过程、有口福',
    伤官: '锋芒毕露的表达与才华，也主不服管',
    比肩: '平辈同侪、并肩的伙伴与自己人',
    劫财: '同场竞争、分你一杯羹的人与事'
  };

  // ── 神煞释义 ────────────────────────────────────────────────────────────
  const SHA_DESC = {
    天乙贵人: '命中带贵人。关键节点上常有人搭一手——不一定是大事，可能是一句话、一个引荐。做事别死扛，肯开口就有人接。',
    文昌贵人: '读书、考试、文书、写作这类事上手快，学东西比一般人省力。有这星的人，把知识和表达做成手艺最划算。',
    禄神: '衣食之禄，靠本事吃饭的底子。收入偏稳，适合走专业和正职的路，不靠投机。',
    羊刃: '劲头足、爆发力强，敢在关键时刻孤注一掷。用在需要冲的场面上是长处；平时则要注意脾气和「一句话说死」的毛病。',
    桃花: '人缘和异性缘旺，走到哪都不缺人搭话。做跟人打交道、跟好看有关的事有天然优势；也要留意感情上的分心。',
    驿马: '动中求财的格局。离开熟悉的地方、跑动、换环境反而顺；长期钉在一个地方容易憋。出差、外派、异地发展都不算坏事。',
    华盖: '带点文艺、玄学或思辨的倾向，喜欢独处，聪明但容易觉得旁人不懂自己。适合有深度的手艺和学问。',
    将星: '有统领的气场，在团队里能居中做主、压得住场。适合牵头的事。',
    孤辰: '性子偏独立，不惯依附别人，也不太会主动求助。不是「注定孤单」，是习惯了一个人办——留意别把帮忙的人推远。',
    寡宿: '同上，偏自守、喜清静，感情上慢热。适合先立住自己再谈别的。'
  };

  // ══════════════════════════════════════════════════════════════════════════
  //  一、命理解读
  // ══════════════════════════════════════════════════════════════════════════

  /**
   * 十神分布。天干各计 1，地支藏干按本气 1 / 中气 0.6 / 余气 0.3 加权。
   * 注意口径与「命主」页那个五行统计不同（那边只数干支本气），所以两组数字
   * 不相等是正常的，不是算错。
   */
  function ssCount(p) {
    const c = {};
    const bump = (k, v) => { if (k && k !== '日主') c[k] = (c[k] || 0) + v; };
    [p.yearGan, p.monthGan, p.hourGan].forEach(g => bump(ML.shiShen(p.dayGan, g), 1));
    const w = [1, 0.6, 0.3];
    [p.yearZhi, p.monthZhi, p.dayZhi, p.hourZhi].forEach((z, i) => {
      (p.hideGan[i] || []).forEach((g, j) => bump(ML.shiShen(p.dayGan, g), w[j] || 0.3));
    });
    return c;
  }

  function groupCount(p) {
    const c = ssCount(p), g = { 印: 0, 比劫: 0, 食伤: 0, 财: 0, 官杀: 0 };
    Object.keys(c).forEach(k => { if (SS_GROUP[k]) g[SS_GROUP[k]] += c[k]; });
    const sum = Object.keys(g).reduce((a, k) => a + g[k], 0) || 1;
    Object.keys(g).forEach(k => { g[k] = { v: g[k], pct: Math.round(g[k] / sum * 100) }; });
    return g;
  }

  /**
   * 四柱地支两两之间的关系（合/冲/刑/害/破/三合）。
   * 一对地支可能同时占两样——比如未戌既是「相刑」也是「相破」，丑戌未三刑里的
   * 任意两个都算相刑——所以是**把命中的都收进去**，不是只取第一个。
   */
  const PAIR_ORDER = [
    ['冲', z => ML.CHONG[z.a] === z.b],
    ['六合', z => ML.HE[z.a] === z.b],
    ['三合', z => ML.sanHe(z.a, z.b)],
    ['刑', z => z.a !== z.b ? ML.xingWith(z.a).indexOf(z.b) >= 0
                            : ML.ZI_XING_ZHI.indexOf(z.a) >= 0],
    ['害', z => ML.HAI[z.a] === z.b],
    ['破', z => ML.PO[z.a] === z.b]
  ];
  const PAIR_GOOD = { 六合: 1, 三合: 1 };
  const PAIR_CN = ['年', '月', '日', '时'];

  function branchPairs(p) {
    const zs = [p.yearZhi, p.monthZhi, p.dayZhi, p.hourZhi];
    const out = [];
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const a = zs[i], b = zs[j];
        if (!a || !b) continue;
        const kinds = PAIR_ORDER.filter(([, f]) => f({ a, b })).map(([k]) => k);
        if (!kinds.length) continue;
        out.push({
          a, b, kinds, good: kinds.some(k => PAIR_GOOD[k]),
          at: PAIR_CN[i] + '支' + a, bt: PAIR_CN[j] + '支' + b,
          t: PAIR_CN[i] + '支' + a + kinds.join('·') + PAIR_CN[j] + '支' + b
        });
      }
    }
    return out;
  }

  const PAIR_MEAN = {
    冲: '相冲：这两柱代表的两块（年=根基与长辈，月=事业与父母，日=自己与伴侣，时=晚辈与晚景）容易互相拉扯，做事常要一边挪一边补。',
    六合: '六合：这两块配合得顺，中间常有人牵线，事情容易谈成。',
    三合: '三合：这两块成一局，力量拧在一起，是盘里比较有力的一处。',
    刑: '相刑：这两块磨得厉害，多在内耗和口舌上，不见得是大事，但费神。',
    害: '相害：这两块容易互相耽误，多是「本来挺好，被一件小事搅了」那种。',
    破: '相破：这两块一碰就散，合作上尤其要写清楚。'
  };

  function read(p, yun, nowY) {
    if (!p) return [];
    nowY = nowY || new Date().getFullYear();
    const out = [];
    const me = GAN_WX[p.dayGan];
    const wd = WX_DESC[me];
    const g = groupCount(p);
    const ss = ssCount(p);
    const pairs = branchPairs(p);

    // ── 1. 一句话 ──
    const topG = Object.keys(g).sort((a, b) => g[b].v - g[a].v)[0];
    const weakG = Object.keys(g).sort((a, b) => g[a].v - g[b].v)[0];
    out.push({
      h: '一句话',
      ev: ['日主 ' + p.dayGan + '（' + me + '）', '日主' + p.strong.label,
           topG + '最重（' + g[topG].v.toFixed(1) + '）', weakG + '最轻（' + g[weakG].v.toFixed(1) + '）'],
      body: '<p>日主是<b>' + p.dayGan + me + '</b>，' + wd.xing + '；力量上算<b>' + p.strong.label
        + '</b>。盘里<b>' + GROUP_DESC[topG].n + '</b>这一路最重（' + GROUP_DESC[topG].what
        + '），<b>' + GROUP_DESC[weakG].n + '</b>这一路最轻。</p>'
        + '<p>说白了：' + (p.strong.label === '偏强'
            ? '你自身的劲很足，扛得住事，但容易「过刚」——一意孤行、听不进劝。'
            : p.strong.label === '偏弱'
              ? '你自身的力量偏薄，靠外部支持的时候多，硬拼消耗大的事容易累。'
              : '你的力量比较均衡，能随环境调，选择余地比一般人大。')
        + GROUP_DESC[topG].many + '</p>'
    });

    // ── 2. 五行 ──
    const c = p.wuXingCount;
    const list = ['木', '火', '土', '金', '水'].map(w => ({ w, n: c[w] }));
    const maxW = list.slice().sort((a, b) => b.n - a.n)[0];
    const minW = list.slice().sort((a, b) => a.n - b.n)[0];
    let wxBody = '<p>日主' + p.dayGan + '属<b>' + me + '</b>——'
      + wd.good + '是你的长处，' + wd.bad + '是要留意的另一面。</p>';
    wxBody += '<p>盘里五行：' + list.map(x => x.w + ' ' + x.n).join('、')
      + '。<b>' + maxW.w + '</b>最多（' + maxW.n + '），<b>' + minW.w + '</b>最少（' + minW.n + '）。';
    if (minW.n === 0) {
      wxBody += '五行缺<b>' + minW.w + '</b>——缺不等于不好，但这一类的事（' + WX_SCENE[minW.w]
        + '）在你手里通常不是顺手的那条路，要么刻意补，要么别指望靠它出彩。';
    } else if (maxW.n - minW.n >= 3) {
      wxBody += '两边差了 ' + (maxW.n - minW.n) + ' 个，属<b>偏枯</b>：'
        + maxW.w + '那一路的东西你熟，' + minW.w + '那一路偏生疏，长期会往强的那边越走越远。';
    } else {
      wxBody += '分布算均匀，没有明显偏枯。';
    }
    wxBody += '</p>';
    if (p.xiYong.good.length) {
      wxBody += '<p><b>顺着走的方向（喜用参考）：</b>' + p.xiYong.good.join('、')
        + '。日常能落地的做法——常接触这些颜色的东西（'
        + p.xiYong.good.map(w => ({ 木: '绿', 火: '红', 土: '黄', 金: '白', 水: '黑' }[w])).join('/')
        + '）、往这些方位去、做这类性质的事：'
        + p.xiYong.good.map(w => WX_SCENE[w]).join('；') + '。';
      if (p.xiYong.bad.length) wxBody += '<br>相对要收着点的：' + p.xiYong.bad.join('、') + '。';
      wxBody += '</p>';
      wxBody += '<p style="color:#8b8272;font-size:11.5px">喜用神是从「日主强弱」这一层粗取的，'
        + '真正的取用要看月令、调候、格局和通根，各家论法不一。这里给的是筛选方向，不是定论。</p>';
    } else {
      wxBody += '<p style="color:#8b8272;font-size:11.5px">日主中和，喜用神没有明显的偏向，'
        + '五行上不必刻意大补，按季节和身体的感觉调更实在。</p>';
    }
    out.push({ h: '日主与五行', ev: ['五行统计 ' + list.map(x => x.w + x.n).join(' '), '日主强弱 ' + p.strong.label], body: wxBody });

    // ── 3. 十神分组 ──
    const order = Object.keys(g).sort((a, b) => g[b].v - g[a].v);
    let ssBody = '<p>把四柱的天干和地支藏干都折算成十神，按五组归一下（口径与上面的五行统计不同：'
      + '这里天干各算 1，藏干按本气 1／中气 0.6／余气 0.3 加权）：</p>';
    ssBody += '<table class="bz" style="margin:4px 0 10px"><tr><th>组</th><th>力量</th><th>占比</th><th>管的事</th></tr>';
    order.forEach(k => {
      ssBody += '<tr' + (k === topG ? ' class="rowof"' : '') + '><th>' + GROUP_DESC[k].n + '</th><td>'
        + g[k].v.toFixed(1) + '</td><td>' + g[k].pct + '%</td><td style="text-align:left;font-size:11.5px">'
        + GROUP_DESC[k].what + '</td></tr>';
    });
    ssBody += '</table>';
    ssBody += '<p>' + GROUP_DESC[topG].many + '</p>';
    ssBody += '<p>' + GROUP_DESC[weakG].few + '</p>';
    const detail = Object.keys(ss).sort((a, b) => ss[b] - ss[a])
      .map(k => k + ' ' + ss[k].toFixed(1) + '（' + SS_DESC[k] + '）').join('<br>');
    ssBody += '<div style="color:#8b8272;font-size:11.5px;line-height:1.9">逐个：' + detail + '</div>';
    out.push({ h: '十神：哪一路重、哪一路轻', ev: ['十神分布 天干+藏干加权'], body: ssBody });

    // ── 4. 神煞 ──
    let shaBody;
    if (p.shenSha.length) {
      shaBody = p.shenSha.map(s => '<p><b>' + s.name + '</b>（' + s.zhi + '，' + s.at + '）：'
        + (SHA_DESC[s.name] || '') + '</p>').join('');
      shaBody += '<p style="color:#8b8272;font-size:11.5px">神煞是八字里最「一刀切」的一层：'
        + '口诀各家版本不同，同一个星在有的书上大吉、有的书上要制。看个倾向就好，别拿它当结论。</p>';
    } else {
      shaBody = '<p>四柱里没撞上常用的那十几个神煞。这不代表什么——神煞本来就只有几十个，'
        + '大部分人只带一两个。真正决定盘的是日主、月令和十神那几层。</p>';
    }
    out.push({ h: '命带神煞', ev: p.shenSha.length ? p.shenSha.map(s => s.name + '@' + s.at) : ['无'], body: shaBody });

    // ── 5. 合冲刑害 ──
    let prBody;
    if (pairs.length) {
      prBody = '<p>四柱之间（年=根基长辈，月=事业父母，日=自己伴侣，时=晚辈晚景）有这些关系：</p>';
      let warned = false;
      pairs.forEach(x => {
        prBody += '<p><b>' + x.t + '</b>　' + x.kinds.map(k => PAIR_MEAN[k] || '').join('');
        if (!x.good && !warned) {
          warned = true;
          prBody += '<span style="color:#8b8272">（相冲相刑不一定就是凶，盘里有冲往往也意味着这个人动得起来、敢换环境；'
            + '怕的是又冲又没出路。）</span>';
        }
        prBody += '</p>';
      });
    } else {
      prBody = '<p>四柱之间没有冲、刑、害、破，也没有合。地支彼此不碍事——'
        + '这种盘一般过得比较平，少大起大落，但也少了「被推着走」的那股劲。</p>';
    }
    out.push({ h: '四柱内部的合冲刑害', ev: pairs.length ? pairs.map(x => x.t) : ['无'], body: prBody });

    // ── 6. 大运流年 ──
    const DY_MEAN = {
      印: '学习和靠山是这十年的主调：适合考证、进修、进体系、跟定一个人或一个平台。',
      比劫: '同伴和竞争是主调：适合组队、扩摊子、跟人合作；也是容易破财、被分一杯羹的十年，账要清楚。',
      食伤: '输出是主调：适合做产品、写东西、讲课、带人。别把力气都花在嘴上，要落到作品上。',
      财: '钱和实务是主调：适合经营、攒钱、把事落成结果。机会多，消耗也大，注意别接超出自己体量的盘子。',
      官杀: '责任和压力是主调：适合往上担事、立规矩、拿职位。也容易常年绷着，要留出口。'
    };
    const LN_MEAN = {
      印: '今年适合学东西、办文书、找靠山、调养身体；不宜急着扩张。',
      比劫: '今年人多事杂，适合合伙和拓人脉，但要盯紧钱，别做担保。',
      食伤: '今年是你出作品、露头的一年，说和写都顺；注意别跟上级和规矩硬顶。',
      财: '今年是奔钱的一年，务实、有结果；也容易忙到顾不上别的。',
      官杀: '今年压力和责任偏重，容易被推着走或被人管；把节奏放慢半拍。'
    };
    let yunBody = '';
    if (yun && yun.daYun && yun.daYun.length) {
      const cur = yun.daYun.filter(d => nowY >= d.startYear && nowY <= d.endYear)[0];
      if (cur) {
        const grp = SS_GROUP[cur.shiShen] || '';
        yunBody += '<p>现在走的是 <b>' + cur.gz + '</b> 大运（' + cur.startAge + '–' + cur.endAge + ' 岁，'
          + cur.startYear + '–' + cur.endYear + ' 年），天干 <b>' + cur.gan + '</b> 对日主是 <b>'
          + cur.shiShen + '</b>。'
          + (grp && DY_MEAN[grp] ? DY_MEAN[grp] : '') + '</p>';
        const ln = (cur.liuNian || []).filter(l => l.year === nowY)[0];
        if (ln) {
          const lg = SS_GROUP[ln.shiShen] || '';
          yunBody += '<p>今年 ' + nowY + ' 是 <b>' + ln.gz + '</b> 年，天干 <b>' + ln.gz[0] + '</b> 对日主是 <b>'
            + ln.shiShen + '</b>。' + (lg && LN_MEAN[lg] ? LN_MEAN[lg] : '') + '</p>';
        }
        const next = yun.daYun[yun.daYun.indexOf(cur) + 1];
        if (next) {
          yunBody += '<p style="color:#8b8272;font-size:11.5px">下一步 ' + next.gz + ' 运从 '
            + next.startYear + ' 年（' + next.startAge + ' 岁）起，十神是 ' + next.shiShen + '。</p>';
        }
      }
    }
    if (!yunBody) yunBody = '<p>没取到大运（多半是生辰信息不全）。</p>';
    yunBody += '<p style="color:#8b8272;font-size:11.5px">大运起运天数各家算法有细微出入；'
      + '流年只论天干十神这一层，古法还要看流年支与四柱的刑冲合，这里没展开。</p>';
    out.push({ h: '大运与流年：眼下这十年', ev: ['当前大运十神'], body: yunBody });

    return out;
  }

  // ══════════════════════════════════════════════════════════════════════════
  //  二、命理小工具
  // ══════════════════════════════════════════════════════════════════════════

  // ── 合婚 ────────────────────────────────────────────────────────────────
  const NAYIN_TXT = { // 年命纳音五行相生相克的说法
    same: 6, sheng: 10, ke: -10
  };

  /**
   * 两盘对照。传统合婚主要看这几层：年支（生肖）合冲、日支（夫妻宫）、
   * 年命纳音、以及两人五行是否互补。这里按通行说法打分，只作参考。
   */
  function marriage(a, b) {
    if (!a || !b) return null;
    const items = [];
    let score = 0;
    let hard = false;

    // 1) 年支（生肖）
    const ya = a.yearZhi, yb = b.yearZhi;
    if (ML.CHONG[ya] === yb) {
      score -= 30; hard = true;
      items.push({ t: '生肖', s: '相冲', note: a.shengXiao + '（' + ya + '）与 ' + b.shengXiao + '（' + yb
        + '）六冲。传统上这一层最忌，主两人节奏难合、容易各说各话。现代看：差异大不等于不能过，'
        + '但要有话直说、别憋着。', bad: true });
    } else if (ML.xingWith(ya).indexOf(yb) >= 0) {
      score -= 18;
      items.push({ t: '生肖', s: '相刑', note: ya + '与' + yb + '相刑，多在口舌和内耗上，为小事反复磨。', bad: true });
    } else if (ML.HE[ya] === yb) {
      score += 26;
      items.push({ t: '生肖', s: '六合', note: ya + '与' + yb + '六合，是生肖里最好的一档，相处省力，'
        + '遇事容易谈拢。' });
    } else if (ML.sanHe(ya, yb)) {
      score += 22;
      items.push({ t: '生肖', s: '三合', note: ya + '与' + yb + '三合，气场合，做事容易往一个方向使劲。' });
    } else if (ML.HAI[ya] === yb) {
      score -= 12;
      items.push({ t: '生肖', s: '相害', note: ya + '与' + yb + '相害，容易互相耽误，'
        + '多是「本来挺好，被一件小事搅了」。', bad: true });
    } else {
      items.push({ t: '生肖', s: '无关系', note: ya + '与' + yb + '之间没有合也没有冲，'
        + '生肖这一层不加分也不减分。' });
    }

    // 2) 日支 == 夫妻宫
    if (ML.CHONG[a.dayZhi] === b.dayZhi) {
      score -= 22;
      items.push({ t: '夫妻宫', s: '相冲', note: '两人日支' + a.dayZhi + '—' + b.dayZhi
        + '相冲。日支是夫妻宫，这一冲主两人性格正面顶，好处是都直、不憋；'
        + '坏处是争执上来收不住。', bad: true });
    } else if (ML.HE[a.dayZhi] === b.dayZhi) {
      score += 20;
      items.push({ t: '夫妻宫', s: '六合', note: '两人日支六合，这是合婚里最看重的一层——'
        + '夫妻宫相合，主两人处得来、黏得住。' });
    } else if (ML.sanHe(a.dayZhi, b.dayZhi)) {
      score += 16;
      items.push({ t: '夫妻宫', s: '三合', note: '两人日支三合，脾性相近，能凑到一块去。' });
    } else if (ML.xingWith(a.dayZhi).indexOf(b.dayZhi) >= 0 && a.dayZhi !== b.dayZhi) {
      score -= 12;
      items.push({ t: '夫妻宫', s: '相刑', note: '两人日支相刑，日常摩擦偏多，得靠把话说开。', bad: true });
    } else {
      items.push({ t: '夫妻宫', s: a.dayZhi === b.dayZhi ? '同支' : '无关系',
        note: a.dayZhi === b.dayZhi ? '两人日支相同，脾性像，好处是互相懂，坏处是谁也劝不动谁。'
          : '两人日支之间没有明显关系，这一层中性。' });
    }

    // 3) 年命纳音
    const na = (a.naYin.year || '').slice(-1), nb = (b.naYin.year || '').slice(-1);
    if (SHENG[na] && SHENG[nb]) {
      if (na === nb) {
        score += NAYIN_TXT.same;
        items.push({ t: '年命纳音', s: '同', note: '两人年命纳音同属' + na + '（' + a.naYin.year + '／'
          + b.naYin.year + '），传统叫「同气」，相处平等。' });
      } else if (SHENG[na] === nb) {
        score += NAYIN_TXT.sheng;
        items.push({ t: '年命纳音', s: '相生', note: a.naYin.year + '（' + na + '）生 ' + b.naYin.year
          + '（' + nb + '），纳音相生是吉配。' });
      } else if (SHENG[nb] === na) {
        score += NAYIN_TXT.sheng;
        items.push({ t: '年命纳音', s: '相生', note: b.naYin.year + '（' + nb + '）生 ' + a.naYin.year
          + '（' + na + '），纳音相生是吉配。' });
      } else if (ML.KE[na] === nb || ML.KE[nb] === na) {
        score += NAYIN_TXT.ke;
        items.push({ t: '年命纳音', s: '相克', note: a.naYin.year + '与' + b.naYin.year
          + '纳音相克，传统上要留意，主两人相处时有压着对方的地方。', bad: true });
      }
    }

    // 4) 五行互补：一方多的正是另一方缺的
    const need = (x, y) => {
      const cx = x.wuXingCount, cy = y.wuXingCount;
      const mine = Object.keys(cx).filter(w => cx[w] >= 3);
      const theirs = Object.keys(cy).filter(w => cy[w] >= 3);
      return mine.filter(w => theirs.indexOf(w) < 0);
    };
    const aGive = need(a, b), bGive = need(b, a);
    if (aGive.length || bGive.length) {
      score += 14;
      const parts = [];
      if (aGive.length) parts.push(a.name + '的' + aGive.join('、') + '旺，正好是' + b.name + '那边偏少的');
      if (bGive.length) parts.push(b.name + '的' + bGive.join('、') + '旺，正好是' + a.name + '那边偏少的');
      items.push({ t: '五行互补', s: '互补', note: parts.join('；') + '。两人短板不重合，遇事容易互相搭手，'
        + '这是合婚里比较实在的一条。' });
    } else {
      items.push({ t: '五行互补', s: '不互补', note: '两人五行旺的方向重合，缺的也重合——'
        + '好处是「一路人」，看事情容易一致；坏处是同一个坑容易一起掉。' });
    }

    // 5) 日干对对方日干：彼此怎么看对方
    const ab = ML.shiShen(a.dayGan, b.dayGan), ba = ML.shiShen(b.dayGan, a.dayGan);
    const SEE = {
      正官: '把对方当「管着自己的人」，会尊重也会觉得有压力',
      七杀: '把对方当要征服或要防的对手，张力大',
      正财: '把对方当踏实过日子的对象，是柴米油盐那种看重',
      偏财: '把对方当有意思、让人上头的对象，但不太像「过日子」',
      正印: '把对方当靠山和照顾自己的人',
      偏印: '把对方当特别懂自己、但说不清的人',
      食神: '跟对方在一起放松，愿意为对方张罗',
      伤官: '觉得对方有才，也爱挑对方的刺',
      比肩: '把对方当同类、当队友',
      劫财: '把对方当同类，但也暗暗较劲、分他的东西'
    };
    const seeAb = SEE[ab] || '关系平常', seeBa = SEE[ba] || '关系平常';
    items.push({ t: '彼此的看法', s: ab + '／' + ba, note: a.name + '（' + a.dayGan + '）看'
      + b.name + '（' + b.dayGan + '）是 <b>' + ab + '</b>——' + seeAb + '；<br>反过来，'
      + b.name + '看' + a.name + '是 <b>' + ba + '</b>——' + seeBa + '。' });

    const level = hard ? '需留意' : score >= 45 ? '上配' : score >= 20 ? '中上' : score >= 0 ? '中等' : '需磨合';
    return { score, level, items, hard };
  }

  // ── 起名 ────────────────────────────────────────────────────────────────
  // 按偏旁/字义归五行，是民间通行的取法。音韵五行、数理五行另有说法，此处不用。
  const NAME_CHARS = {
    木: ['林', '森', '桐', '梓', '楠', '楷', '柠', '芸', '苒', '芷', '茉', '蕊', '竹',
         '笛', '笙', '简', '荣', '英', '茂', '茁', '萌', '苏', '蓝', '若', '茜', '柔'],
    火: ['晨', '昕', '晖', '昭', '晗', '烨', '煜', '熙', '煦', '炅', '灵', '丹', '彤',
         '明', '昱', '曜', '晴', '暖', '曦', '灿', '炜', '炫', '焕', '然', '炀', '焱', '晶'],
    土: ['安', '宇', '宸', '峰', '岚', '岳', '岐', '屿', '坤', '培', '坦', '垚', '城', '境',
         '坚', '均', '基', '增', '伊', '允', '容', '宜', '宁', '维', '亦', '韵', '阳'],
    金: ['铭', '钦', '钧', '锐', '锋', '锦', '鑫', '钥', '钰', '镇', '铮', '银', '锡', '铠',
         '金', '承', '宣', '则', '刚', '剑', '书', '齐', '素', '珊', '穆', '青', '静'],
    水: ['泽', '洋', '渊', '涵', '沐', '沛', '泓', '淼', '润', '清', '澈', '澄', '潇', '溪',
         '江', '海', '汐', '沅', '洛', '淇', '渝', '冰', '凌', '凝', '霖', '雨', '雪', '泠']
  };

  /** 起名建议：主补喜用神的五行，兼顾三才与避讳 */
  function names(p) {
    if (!p) return null;
    const good = p.xiYong.good.length ? p.xiYong.good : [];
    const bad = p.xiYong.bad || [];
    const c = p.wuXingCount;
    // 没取到喜用（日主中和）就补最少的那两行
    const pick = good.length ? good
      : Object.keys(c).sort((a, b) => c[a] - c[b]).slice(0, 2);
    const rows = pick.map(w => ({
      w, why: good.length
        ? '八字喜' + w + '，名字里带' + w + '属性能起到补的作用'
        : '日主中和，随便补不如补最少的——' + w + '只占 ' + c[w],
      chars: NAME_CHARS[w]
    }));
    return {
      rows,
      avoid: bad,
      tips: [
        '这套取法是按<b>偏旁和字义</b>定五行（带木字旁、草字头算木），是民间最通行的一种；'
        + '另有按音韵（五音配五行）和按笔画数理（五格剖象）的两套，彼此结论常常不一样。本页只用第一种，'
        + '因为它能一眼看懂、也不用先定一套数理规则。',
        '真正起名还要过这几关：<b>读音</b>（声调有起伏、别连着一堆同音）、'
        + '<b>字形</b>（笔画别太悬殊、写起来顺手）、<b>避讳</b>（不跟长辈同名同字、不撞热门字）、'
        + '<b>歧义</b>（谐音别被人起外号）。这几条比五行更影响孩子一辈子。',
        '生僻字慎用：系统打不出、老师念不出、办证排不上队，都是实打实的麻烦。'
      ]
    };
  }

  // ── 号码 ────────────────────────────────────────────────────────────────
  // 五格剖象法的 81 数理（熊崎式通行版）。原本用于姓名笔画，套到号码上是近代玩法，
  // 各版本短语也不同，这里取流传最广的一份。
  const S81 = ['',
    '吉|太极之数，万物开泰', '凶|两仪之数，混沌未定', '吉|三才之数，天地人和', '凶|四象之数，待机而动',
    '吉|五行俱权，循环相生', '吉|六爻之数，发展变化', '吉|七政之数，刚毅果断', '吉|八卦之数，无穷无尽',
    '凶|大成之数，或成或败', '凶|终结之数，雪暗飘零', '吉|旱苗逢雨，万物更新', '凶|掘井无泉，意志薄弱',
    '吉|春日牡丹，才艺多能', '凶|破兆之数，家庭缘薄', '吉|福寿之数，立身兴家', '吉|厚重之数，能获众望',
    '吉|刚强之数，突破万难', '吉|铁镜重磨，有志竟成', '凶|多难之数，风云蔽日', '凶|屋下藏金，非业破运',
    '吉|明月中天，独立权威', '凶|秋草逢霜，怀才不遇', '吉|旭日东升，壮丽壮观', '吉|掘藏得金，家门余庆',
    '吉|荣俊之数，资性英敏', '凶|变怪之数，波澜重叠', '半吉|增长之数，欲望无止', '凶|阔水浮萍，豪杰气概',
    '吉|智谋之数，财力归集', '半吉|非运之数，浮沉不定', '吉|春日花开，智勇得志', '吉|宝马金鞍，侥幸多能',
    '吉|旭日升天，家门隆昌', '凶|破家之数，见识短小', '吉|温和之数，优雅发展', '凶|波澜之数，侠义仗气',
    '吉|猛虎出林，权威显达', '半吉|磨铁成针，意志薄弱', '吉|富贵之数，德泽四方', '凶|退安之数，智谋胆力',
    '吉|有德之数，德高望重', '凶|寒蝉在柳，博识多能', '半吉|散财之数，外祥内苦', '凶|烦闷之数，事难遂愿',
    '吉|顺风之数，新生泰和', '凶|浪里淘金，载宝沉舟', '吉|点石成金，开花结果', '吉|古松立鹤，德智兼备',
    '凶|转变之数，吉凶难分', '半吉|小舟入海，吉凶参半', '半吉|沉浮之数，盛衰交加', '吉|达眼之数，先见之明',
    '凶|曲卷之数，外祥内患', '凶|石上栽花，多难非运', '半吉|善恶之数，外美内苦', '凶|浪里行舟，事与愿违',
    '吉|日照春松，寒雪青松', '半吉|晚行遇月，先苦后甘', '凶|寒蝉悲风，意志薄弱', '凶|无谋之数，争名夺利',
    '吉|牡丹芙蓉，名利双收', '凶|衰败之数，内外不和', '吉|舟归平海，富贵繁荣', '凶|非命之数，骨肉分离',
    '吉|巨流归海，天长地久', '凶|岩头步马，进退维谷', '吉|通达之数，独立自立', '吉|顺风吹帆，智虑周密',
    '凶|非业之数，坐立不安', '凶|残菊逢霜，惨淡忧愁', '半吉|石上金花，内心劳苦', '凶|劳苦之数，先甘后苦',
    '吉|志高力微，安乐自来', '凶|残菊经霜，秋叶落寞', '半吉|退守之数，守则可安', '凶|离散之数，倾覆离散',
    '半吉|家庭之数，半吉半凶', '半吉|晚苦之数，前半安乐', '凶|云头望月，身疲力尽', '凶|遁吉之数，辛苦不绝',
    '吉|万物回春，还本归元'];

  // 河图数配五行：一二木、三四火、五六土、七八金、九十水（尾数）
  const TAIL_WX = { 1: '木', 2: '木', 3: '火', 4: '火', 5: '土', 6: '土', 7: '金', 8: '金', 9: '水', 0: '水' };

  /**
   * 号码吉凶。做法是民间最通行的：全部数字求和 → 归到 1–81 → 查数理表；
   * 尾数再看一个五行。车牌里常见的字母按 A=1…Z=26 折算成数（这是车牌玩具的通行做法，
   * 换个算法结论就变）。**81 数理原本是给姓名笔画用的**，套到号码上属近代玩法，
   * 没有传统依据可考，当个乐子。
   */
  function numberLuck(s) {
    const raw = String(s || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    if (!raw) return null;
    let sum = 0;
    for (const ch of raw) sum += /[0-9]/.test(ch) ? +ch : (ch.charCodeAt(0) - 64);
    const n = ((sum - 1) % 81 + 81) % 81 + 1;
    const [luck, text] = S81[n].split('|');
    const lastDigit = raw.replace(/\D/g, '').slice(-1) || '0';
    return {
      raw, sum, n, luck, text,
      tail: lastDigit, tailWx: TAIL_WX[+lastDigit],
      hasLetter: /[A-Z]/.test(raw),
      groups: { 吉: S81.slice(1).filter(x => x.startsWith('吉')).length,
                半吉: S81.slice(1).filter(x => x.startsWith('半吉')).length,
                凶: S81.slice(1).filter(x => x.startsWith('凶')).length }
    };
  }

  // ── 择时 ────────────────────────────────────────────────────────────────
  // lunar-javascript 的 getTimes() 返回 13 条：子时按早（00–01）晚（23–24）拆成两段，
  // 两段的干支不同（如庚子／壬子），评分也可能不一样，所以这里不合并，照实列 13 条。
  const ZHI_T = { 丑: '1–3', 寅: '3–5', 卯: '5–7', 辰: '7–9', 巳: '9–11', 午: '11–13',
                  未: '13–15', 申: '15–17', 酉: '17–19', 戌: '19–21', 亥: '21–23' };

  /**
   * 给某一天 + 某命主挑时辰。
   * 评分 = 当天吉时（各书一致的黄黑道）+ 该时辰地支与命主年支/日支的关系
   *      + 时干对命主日干的十神 + 天乙/禄神/羊刃。
   * 前一项是通行口径，后面几项是这里按择日那套权重加的，可自行调。
   * @returns [{ zhi, range, gz, ji, score, notes:[], hard }] 按分数倒序
   */
  function hours(p, isoDate) {
    const [y, m, d] = String(isoDate).split('-').map(Number);
    const l = root.Solar.fromYmd(y, m, d).getLunar();
    const jiZhi = {};
    l.getTimes().forEach(t => { if (t.getTianShenLuck() === '吉') jiZhi[t.getGanZhi()[1]] = 1; });

    const rows = l.getTimes().map((t, i) => {
      const gz = t.getGanZhi(), gan = gz[0], zhi = gz[1];
      const label = i === 0 ? '早子时' : i === 12 ? '晚子时' : '';
      const range = i === 0 ? '0–1' : i === 12 ? '23–24' : (ZHI_T[zhi] || '');
      let score = 0;
      const notes = [];
      if (jiZhi[zhi]) { score += 20; notes.push('当天吉时（黄道）'); }
      if (p) {
        for (const [pz, lbl] of [[p.yearZhi, '年命'], [p.dayZhi, '本命']]) {
          if (!pz) continue;
          if (zhi === ML.CHONG[pz]) { score -= 60; notes.push(zhi + '冲' + lbl + pz); }
          else if (zhi === ML.HE[pz]) { score += 12; notes.push(zhi + '合' + lbl + pz); }
          else if (ML.sanHe(zhi, pz)) { score += 15; notes.push(zhi + '与' + lbl + pz + '三合'); }
        }
        const ss = ML.shiShen(p.dayGan, gan);
        if (ss) {
          const nat = ML.ssNature(ss);
          if (nat === '吉') { score += 10; notes.push('时干' + gan + '为' + ss + '（吉神）'); }
          else if (nat === '凶') { score -= 8; notes.push('时干' + gan + '为' + ss + '（凶神）'); }
        }
        if ((ML.TABLE.tianYi[p.dayGan] || '').indexOf(zhi) >= 0) { score += 14; notes.push('天乙贵人时'); }
        if (ML.TABLE.luShen[p.dayGan] === zhi) { score += 10; notes.push('禄神时'); }
        if (ML.TABLE.yangRen[p.dayGan] === zhi) { score -= 16; notes.push('羊刃时，宜静不宜动'); }
      }
      const hard = !!p && notes.some(x => x.indexOf('冲年命') >= 0 || x.indexOf('冲本命') >= 0);
      return { zhi, label, range, gz, ji: !!jiZhi[zhi], score, notes, hard };
    });
    return rows.sort((a, b) => b.score - a.score);
  }

  // ── 提醒 ────────────────────────────────────────────────────────────────
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
    + '-' + String(d.getDate()).padStart(2, '0');

  /**
   * 往后 horizon 天里要记的事：公历生日、农历生日、自己标记的日子。
   *
   * 农历生日按「把出生那天的农历月日搬到今年」算，闰月生的人如果今年没有闰那个月，
   * 就退回到同名的正常月——这一点各家历书说法不一，这里取了最通行的做法。
   * 公历 2 月 29 日出生的人，在平年按 3 月 1 日提醒。
   */
  function reminders(profs, favs, todayIso, horizon) {
    horizon = horizon || 90;
    const t0 = Date.parse(todayIso + 'T00:00:00');
    const diff = s => Math.round((Date.parse(s + 'T00:00:00') - t0) / 86400000);
    const out = [], seen = {};
    const push = (kind, title, when, note, extra) => {
      const k = kind + '|' + title + '|' + when;
      if (seen[k]) return;
      const days = diff(when);
      if (days < 0 || days > horizon) return;
      seen[k] = 1;
      out.push(Object.assign({ kind, title, when, note, days }, extra || {}));
    };

    for (const p of profs || []) {
      if (!p || !p.date) continue;
      const [y, m, d] = p.date.split('-').map(Number);
      if (!y || !m || !d) continue;
      const baseYear = new Date(t0).getFullYear();

      // 公历生日：今年的过了就明年
      const gCand = [];
      for (let k = 0; k <= 2; k++) {
        const yy = baseYear + k;
        gCand.push({ when: ymd(new Date(yy, m - 1, d)), age: yy - y,
                     note: (m === 2 && d === 29 ? '<span style="color:#8b8272">（2 月 29 日出生，平年按 3 月 1 日提醒）</span>' : '') });
      }
      const g = gCand.filter(x => diff(x.when) >= 0).sort((a, b) => diff(a.when) - diff(b.when))[0];
      if (g) {
        push('birth', p.name + '的公历生日', g.when,
          g.note + (g.age > 0 ? '满 <b>' + g.age + '</b> 周岁' : '')
          + '　' + p.solar + ' ' + p.dayGan + ML.GAN_WX[p.dayGan] + '日主');
      }

      // 农历生日
      let lm = null, ld = null, lmCn = '', ldCn = '';
      try {
        const l = root.Solar.fromYmdHms(y, m, d, 12, 0, 0).getLunar();
        lm = l.getMonth(); ld = l.getDay();
        lmCn = l.getMonthInChinese(); ldCn = l.getDayInChinese();
      } catch (e) { lm = null; }
      if (lm && ld) {
        // 农历年跨公历年：1 月里「今年的腊月生日」其实属上一个农历年，
        // 所以要从 baseYear-1 那个农历年找起，否则春节前会整整漏掉一年。
        const lCand = [];
        for (let yy = baseYear - 1; yy <= baseYear + 2; yy++) {
          // 闰月生：先试这一年的闰月，没有就退回同名正常月；日期对不上（如腊月三十）就退一天
          for (const [mm, dd] of [[lm, ld], [Math.abs(lm), ld], [lm, ld - 1], [Math.abs(lm), ld - 1]]) {
            if (!dd) continue;
            let when = null;
            try { when = root.Lunar.fromYmd(yy, mm, dd).getSolar().toYmd(); } catch (e) { when = null; }
            if (when) { lCand.push({ when, leap: mm < 0, ly: yy }); break; }
          }
        }
        const l2 = lCand.filter(x => diff(x.when) >= 0).sort((a, b) => diff(a.when) - diff(b.when))[0];
        if (l2) {
          push('lunar', p.name + '的农历生日', l2.when,
            '农历' + (l2.leap ? '闰' : '') + lmCn + '月' + ldCn
            + (lm < 0
                ? '<span style="color:#8b8272">（闰月生，' + (l2.leap ? '今年正好有闰' + lmCn + '月' : l2.ly + ' 年没有闰' + lmCn + '月，按正常月算') + '）</span>'
                : '')
            + '　' + p.lunarCn);
        }
      }
    }

    for (const f of favs || []) {
      if (typeof f !== 'string') continue;
      const days = diff(f);
      if (days < 0 || days > horizon) continue;
      let note = '';
      try {
        const r = root.Solar.fromYmd(+f.slice(0, 4), +f.slice(5, 7), +f.slice(8, 10)).getLunar();
        note = r.getMonthInChinese() + '月' + r.getDayInChinese() + '　' + r.getDayInGanZhi() + '日';
      } catch (e) {}
      push('fav', '你标记的日子', f, note);
    }

    return out.sort((a, b) => a.days - b.days);
  }

  // ── 导出日历（.ics） ────────────────────────────────────────────────────
  /** RFC 5545 的 TEXT 转义：先摘掉提醒正文里的 <b>/<span>，再转义反斜杠与分隔符 */
  const escIcs = s => String(s == null ? '' : s)
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
    .replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

  /** 一个字符在 UTF-8 下占几个八位组（代理对算 4 字节） */
  function utf8Len(s) {
    let n = 0;
    for (let i = 0; i < s.length; i++) {
      const c = s.codePointAt(i);
      if (c > 0xFFFF) i++;
      n += c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4;
    }
    return n;
  }

  /**
   * RFC 5545 折行：一行不超过 75 个八位组，超了在 CRLF + 一个空格处折。
   * 数的是**字节**不是字符 —— 一个汉字 3 字节，按 slice 折会把字劈成两半，
   * 各家日历读进去就是一堆乱码方块。续行前面那个空格也算进 75 里。
   */
  function foldLine(line) {
    const out = [];
    let cur = '', bytes = 0;
    for (const ch of String(line)) {
      const n = utf8Len(ch);
      if (bytes + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; bytes = 0; }
      cur += ch; bytes += n;
    }
    out.push(cur);
    return out.map((s, i) => i ? ' ' + s : s);
  }

  /** FNV-1a，用来给 UID 里的标题配个稳定的短哈希 */
  function fnv(s) {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return h.toString(36);
  }

  /**
   * 导出 .ics。
   *
   * 【为什么不用 RRULE】生日看着该用 `RRULE:FREQ=YEARLY`，但农历生日每年的公历
   * 日期都不一样（2026 是 2/17，2027 是 2/6），RRULE 表达不了。公历生日单独走
   * RRULE、农历展开成具体日期，两套逻辑还会打架（2 月 29 日生的人就是个例子）。
   * 所以**全部展开成单次事件**，默认覆盖未来 10 年，到期再导一次。
   *
   * 直接复用 reminders()：那套闰月/除夕/2 月 29 日的边界处理已经验证过，
   * 复用它才能保证「导进日历的」和「页面上列出来的」是同一件事。
   *
   * 【为什么要滚动着扫】reminders() 只给每件事**下一次**的日子（它是「近 90 天要
   * 记的事」那个列表）。想拿到未来 10 年，就得把「今天」往后挪着反复问。挪的步长
   * 有讲究：同一件事两次之间最长隔 384 天（农历年比公历年长），所以步长 150 天、
   * 每次看 400 天，任何一次都不会被两个窗口之间的缝漏掉。
   * 别改成「按日历年切」——农历生日偶尔会在同一个公历年里落两次（第一次在 1 月初），
   * 按年切会漏掉后一次。
   *
   * @param {number} opt.years  展开多少年，默认 10
   * @param {string} opt.stamp  DTSTAMP，测试用；不给就取当前时间
   * @returns {string|null}     CRLF 分隔的 ics 文本；没有可导出的事就返回 null
   */
  function ics(profs, favs, todayIso, opt) {
    opt = opt || {};
    const years = opt.years || 10;
    const STEP = 150, WIN = 400;          // 两次之间最长 384 天，150+400 稳稳盖住

    const t0 = Date.parse(todayIso + 'T00:00:00');
    const per = {}, seen = {}, keep = [];
    // 扫到 years*390 天：第 years 次农历生日最晚不会超过 384*years 天
    for (let t = t0; t <= t0 + years * 390 * 86400000; t += STEP * 86400000) {
      for (const x of reminders(profs, favs, ymd(new Date(t)), WIN)) {
        const id = x.kind + '|' + x.title + '|' + x.when;
        if (seen[id]) continue;           // 相邻两个窗口有重叠，会重复问到同一件事
        seen[id] = 1;
        // 分「串」用：生日是一串（每年一次，封顶 years 次），
        // 标记的日子每条各算一串 —— 它们的标题都一样，按标题分组会互相顶掉
        const k = x.kind === 'fav' ? id : x.kind + '|' + x.title;
        per[k] = (per[k] || 0) + 1;
        if (per[k] <= years) keep.push(x);
      }
    }
    if (!keep.length) return null;

    const stamp = (opt.stamp ? new Date(opt.stamp) : new Date())
      .toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const compact = s => s.replace(/-/g, '');
    const dayAfter = s => {
      const [y, m, d] = s.split('-').map(Number);
      const n = new Date(y, m - 1, d + 1);
      return String(n.getFullYear()) + String(n.getMonth() + 1).padStart(2, '0')
        + String(n.getDate()).padStart(2, '0');
    };
    const CAL = '择吉万年历 · 生日与标记';

    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
      'PRODID:-//almanac//zeji wannianli//CN',
      'NAME:' + escIcs(CAL), 'X-WR-CALNAME:' + escIcs(CAL)
    ];
    for (const x of keep) {
      const who = x.title.replace(/的(公历|农历)生日$/, '');
      const sum = x.kind === 'fav' ? '★ 标记的日子'
        : x.kind === 'lunar' ? '🎂 ' + who + ' 农历生日'
          : '🎂 ' + who + ' 生日';
      lines.push(
        'BEGIN:VEVENT',
        'UID:' + x.kind + '-' + compact(x.when) + '-' + fnv(x.title) + '@almanac.local',
        'DTSTAMP:' + stamp,
        // 整天事件：DTEND 是「不含」的，所以要写到第二天
        'DTSTART;VALUE=DATE:' + compact(x.when),
        'DTEND;VALUE=DATE:' + dayAfter(x.when),
        'SUMMARY:' + escIcs(sum),
        'DESCRIPTION:' + escIcs(x.note),
        'TRANSP:TRANSPARENT',            // 生日不该把人整天的日程占成「忙碌」
        'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY',
        'DESCRIPTION:' + escIcs(sum), 'END:VALARM',
        'END:VEVENT'
      );
    }
    lines.push('END:VCALENDAR');
    // 折行放到最后统一做，拼的时候不用管长度
    return lines.map(foldLine).join('\r\n') + '\r\n';
  }

  root.RD = {
    read, ssCount, groupCount, branchPairs,
    marriage, names, numberLuck, hours, reminders, ics,
    WX_DESC, SS_DESC, SHA_DESC, GROUP_DESC, SS_GROUP, ZHI_T, S81, NAME_CHARS, TAIL_WX
  };
})(typeof globalThis !== 'undefined' ? globalThis
   : typeof window !== 'undefined' ? window : this);
