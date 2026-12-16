// Grade 1–4 first-semester arithmetic and word questions, following the
// unit order of the xiaoxue-math curriculum. Pure calculations keep the
// {a, b, op} shape for the counting visuals; other units use a prompt with
// string choices.
export const operators = ['+', '-', '×', '÷']

const maxValue = 100000000
const round = n => Math.round(n * 100) / 100

function calc(a, op, b) {
  if (op === '+') return round(a + b)
  if (op === '-') return round(a - b)
  if (op === '×') return round(a * b)
  if (op === '÷') return b ? round(a / b) : NaN
  return NaN
}

export function valueOf(q) {
  if (!q) return NaN
  if (q.prompt !== undefined) return q.answer
  if (q.c === undefined) return calc(q.a, q.op, q.b)
  if (q.op2 === '×' || q.op2 === '÷') return calc(q.a, q.op, calc(q.b, q.op2, q.c))
  return calc(calc(q.a, q.op, q.b), q.op2, q.c)
}

const digits = '零一二三四五六七八九'
const units = ['', '十', '百', '千']

function fourDigits(n) {
  const text = String(n)
  let out = '', zero = false
  for (let i = 0; i < text.length; i++) {
    const d = Number(text[i])
    if (!d) {
      zero = true
      continue
    }
    if (zero && out) out += '零'
    zero = false
    out += digits[d] + units[text.length - 1 - i]
  }
  return out
}

function spokenInteger(n) {
  if (n === 0) return '零'
  if (n < 10000) {
    const text = fourDigits(n)
    return text.startsWith('一十') ? text.slice(1) : text
  }
  const high = Math.floor(n / 10000), rest = n % 10000
  return spokenInteger(high) + '万' + (rest ? (rest < 1000 ? '零' : '') + fourDigits(rest) : '')
}

function spoken(n) {
  if (n !== Math.floor(n)) {
    const [whole, part] = String(round(n)).split('.')
    return spokenInteger(Number(whole)) + '点' + [...part].map(d => digits[Number(d)]).join('')
  }
  return spokenInteger(n)
}

const opWords = {'+': '加上', '-': '减去', '×': '乘以', '÷': '除以'}

export function isText(q) {
  return q?.prompt !== undefined
}

function arithmeticSpeech({a, b, c, op, op2}) {
  let text = spoken(a) + opWords[op] + spoken(b)
  if (c !== undefined) text += opWords[op2] + spoken(c)
  return text + '，等于几？'
}

export function readQuestion(q) {
  return isText(q) ? q.prompt : arithmeticSpeech(q)
}

export function expressionTokens({a, b, c, op, op2}) {
  const tokens = [String(a), op, String(b)]
  if (c !== undefined) tokens.push(op2, String(c))
  return tokens
}

export function expressionText(q) {
  return expressionTokens(q).map(t => t === '-' ? '−' : t).join(' ')
}

export function questionText(q) {
  return isText(q) ? q.prompt : expressionText(q)
}

function shuffle(list, pick) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = pick(0, i), held = list[i]
    list[i] = list[j]
    list[j] = held
  }
  return list
}

function numberChoices(answer, steps, pick) {
  const options = [answer]
  for (const step of steps) {
    if (options.length >= 3) break
    const n = round(answer + step)
    if (n >= 0 && n <= maxValue && !options.includes(n)) options.push(n)
  }
  for (let n = 1; options.length < 3; n++) {
    const extra = round(answer + n)
    if (!options.includes(extra)) options.push(extra)
  }
  return shuffle(options, pick)
}

function arith(parts, pick) {
  const q = {...parts}
  q.answer = valueOf(q)
  const steps = !Number.isInteger(q.answer) ? [0.01, -0.01, 0.1, -0.1, 1, -1]
    : q.op === '×' || q.op === '÷' ? [1, -1, 10, -10, 100, -100, q.b]
      : [1, -1, 10, -10, 100, -100]
  q.options = numberChoices(q.answer, steps, pick)
  return q
}

const fallbackChoices = ['无法确定', '以上都不对']

function text(prompt, answer, wrong, pick) {
  const correct = String(answer)
  const pool = [...new Set(wrong.map(String))].filter(v => v !== correct && v !== '')
  while (pool.length < 2) {
    const extra = fallbackChoices.find(v => v !== correct && !pool.includes(v))
    if (!extra) break
    pool.push(extra)
  }
  const options = [correct]
  while (options.length < 3 && pool.length) {
    const i = pick(0, pool.length - 1)
    options.push(pool.splice(i, 1)[0])
  }
  return {prompt, answer: correct, options: shuffle(options, pick)}
}

// 一年级上册：数一数、位置、1~5、图形、6~10、11~20、钟表、20以内进位加
const g1a = [
  pick => { const a = pick(1, 5), b = pick(1, 5); return arith({a, b, op: '+'}, pick) },
  pick => { const a = pick(2, 10), b = pick(1, a); return arith({a, b, op: '-'}, pick) },
  pick => {
    const a = pick(5, 10), b = pick(1, a - 1)
    return text(`${a} 比 ${b} 多多少？`, a - b, [a, a + b, a - b + 1], pick)
  },
  pick => text('小明在小红的左边，小红在小明的哪一边？', '右边', ['左边', '上边', '下边'], pick),
  pick => {
    const pairs = [['魔方', '正方体'], ['数学课本', '长方体'], ['易拉罐', '圆柱'], ['足球', '球']]
    const [thing, shape] = pairs[pick(0, 3)]
    return text(`${thing}的形状是什么？`, shape, ['正方体', '长方体', '圆柱', '球'].filter(x => x !== shape), pick)
  },
  pick => { const a = pick(6, 10), b = pick(1, 4); return a - b >= 0 ? arith({a, b, op: '-'}, pick) : null },
  pick => { const a = pick(5, 9), b = pick(2, 9); return a + b <= 10 ? null : arith({a, b, op: '+'}, pick) },
  pick => {
    const ones = pick(1, 9)
    return text(`1 个十和 ${ones} 个一组成的数是多少？`, 10 + ones, [ones, 20 + ones, 10 + ones - 1], pick)
  },
  pick => {
    const h = pick(1, 12)
    return text(`钟面上分针指向 12、时针指向 ${h}，现在是几时？`, `${h} 时`, [`${h + 1} 时`, `${Math.max(1, h - 1)} 时`, '12 时'], pick)
  },
  pick => {
    const h = pick(1, 9), k = pick(1, 2)
    return text(`现在 ${h} 时，再过 ${k} 时是几时？`, `${h + k} 时`, [`${h + k + 1} 时`, `${Math.max(1, h + k - 1)} 时`, `${h} 时`], pick)
  }
]

// 一年级下册：平面图形、20以内退位减、分类、100以内数、人民币、100以内加减、找规律
const g1b = [
  pick => text('下面哪个图形是三角形？', '三角形', ['正方形', '圆', '长方形'], pick),
  pick => { const a = pick(11, 18), b = pick(2, 9); return a - b <= 9 ? arith({a, b, op: '-'}, pick) : null },
  pick => text('把苹果、香蕉、橘子放在一起，是按什么分类？', '水果', ['蔬菜', '颜色', '形状'], pick),
  pick => {
    const tens = pick(2, 9), ones = pick(1, 9)
    return text(`由 ${tens} 个十和 ${ones} 个一组成的数是多少？`, tens * 10 + ones,
      [tens * 10, tens + ones, tens * 10 + ones + 10], pick)
  },
  pick => text('1 元等于多少角？', 10, [100, 5, 1], pick),
  pick => {
    const p = pick(2, 9)
    if (p === 5) return null
    return text(`用 1 元买一支 ${p} 角的铅笔，应找回多少角？`, 10 - p, [p, 11 - p, 9 - p], pick)
  },
  pick => { const a = pick(23, 79), b = pick(11, 100 - a); return arith({a, b, op: '+'}, pick) },
  pick => { const a = pick(50, 99), b = pick(11, a - 10); return arith({a, b, op: '-'}, pick) },
  pick => {
    const step = [2, 5, 10][pick(0, 2)], start = pick(1, 9), next = start + 4 * step
    return text(`找规律：${start}、${start + step}、${start + 2 * step}、${start + 3 * step}，接下来是多少？`,
      next, [next + step, next - step, next + 1], pick)
  }
]

// 二年级上册：长度、100以内竖式、角、表内乘法、观察物体、时间、搭配
const g2a = [
  pick => { const m = pick(2, 5); return text(`${m} 米等于多少厘米？`, m * 100, [m * 10, m * 1000, m], pick) },
  pick => { const a = pick(17, 68), b = pick(17, 99 - a); return arith({a, b, op: '+'}, pick) },
  pick => { const a = pick(40, 90), b = pick(11, a - 5); return arith({a, b, op: '-'}, pick) },
  pick => {
    const deg = [30, 45, 60, 90, 120, 135, 150][pick(0, 6)]
    const kind = deg < 90 ? '锐角' : deg === 90 ? '直角' : '钝角'
    return text(`一个角的大小是 ${deg}°，它是什么角？`, kind, ['锐角', '直角', '钝角', '平角'].filter(x => x !== kind), pick)
  },
  pick => { const a = pick(2, 9), b = pick(2, 9); return arith({a, b, op: '×'}, pick) },
  pick => text('从正面看一个正方体，看到的是什么图形？', '正方形', ['长方形', '三角形', '圆'], pick),
  pick => { const a = pick(7, 9), b = pick(2, 9); return arith({a, b, op: '×'}, pick) },
  pick => { const h = pick(1, 3); return text(`${h} 时等于多少分？`, h * 60, [h * 100, h * 30, h], pick) },
  pick => {
    const a = pick(2, 4), b = pick(2, 5)
    return text(`${a} 件上衣和 ${b} 条裤子搭配穿，一共有多少种穿法？`, a * b, [a + b, a * b + 1, a * b + 2], pick)
  }
]

// 二年级下册：统计、表内除法、图形运动、混合运算、有余数除法、万以内数、克千克、推理
const g2b = [
  pick => {
    const groups = [['水果', '苹果', '香蕉', '橘子'], ['动物', '小狗', '小猫', '小兔'], ['节目', '唱歌', '跳舞', '画画']]
    const g = groups[pick(0, 2)], a = pick(6, 15), b = pick(6, 15), c = pick(6, 15)
    if (a === b || a === c || b === c) return null
    const most = a > b && a > c ? g[1] : b > c ? g[2] : g[3]
    return text(`调查最喜欢的${g[0]}：${g[1]} ${a} 票、${g[2]} ${b} 票、${g[3]} ${c} 票，得票最多的是什么？`, most, [g[1], g[2], g[3]].filter(x => x !== most), pick)
  },
  pick => { const a = pick(2, 9), b = pick(2, 9); return arith({a: a * b, b: a, op: '÷'}, pick) },
  pick => text('推拉窗的运动是什么现象？', '平移', ['旋转', '对称', '翻转'], pick),
  pick => { const b = pick(2, 9), q = pick(2, 9); return arith({a: b * q, b, op: '÷'}, pick) },
  pick => {
    const a = pick(5, 20), b = pick(2, 5), c = pick(2, 5)
    return arith({a, b, op: '+', c, op2: '×'}, pick)
  },
  pick => {
    const a = pick(3, 9), b = pick(3, 9), r = pick(1, a - 1)
    return text(`${a * b + r} 除以 ${a}，商和余数是多少？`, `商 ${b} 余 ${r}`,
      [`商 ${b + 1} 余 ${r}`, `商 ${b} 余 ${r + 1}`, `商 ${b - 1} 余 ${r + a}`], pick)
  },
  pick => {
    const thousands = pick(2, 9), tens = pick(1, 9)
    return text(`由 ${thousands} 个千和 ${tens} 个十组成的数是多少？`, thousands * 1000 + tens * 10,
      [thousands * 1000 + tens * 100, thousands * 1000 + tens, thousands * 100 + tens * 10], pick)
  },
  pick => { const m = pick(1, 5); return text(`${m} 千克等于多少克？`, m * 1000, [m * 100, m * 10, m], pick) },
  pick => text('甲比乙高，乙比丙高，三个人中谁最高？', '甲', ['乙', '丙', '一样高'], pick)
]

// 三年级上册：时分秒、万以内加减、测量、倍、多位数乘一位数、周长、分数、集合
const g3a = [
  pick => text('1 分等于多少秒？', 60, [100, 30, 10], pick),
  pick => { const a = pick(12, 99) * 10, b = pick(10, 90) * 10; return arith({a, b, op: '+'}, pick) },
  pick => { const a = pick(1, 9); return text(`${a} 吨等于多少千克？`, a * 1000, [a * 100, a * 10, a], pick) },
  pick => { const a = pick(1035, 4899), b = pick(1035, 4899); return arith({a, b, op: '+'}, pick) },
  pick => { const a = pick(50, 99), b = pick(20, a - 10); return arith({a, b, op: '-'}, pick) },
  pick => {
    const b = pick(2, 6), c = pick(3, 9)
    return text(`哥哥有 ${b * c} 颗糖，正好是弟弟的 ${b} 倍，弟弟有多少颗？`, c, [b, c + 1, c - 1], pick)
  },
  pick => { const a = pick(103, 899), b = pick(3, 9); return arith({a, b, op: '×'}, pick) },
  pick => {
    const a = pick(4, 15), b = pick(3, 12)
    return text(`长方形长 ${a} 厘米、宽 ${b} 厘米，周长是多少厘米？`, 2 * (a + b), [a + b, a * b, 2 * (a + b) + 2], pick)
  },
  pick => { const n = pick(5, 9); return text(`把一个蛋糕平均分成 ${n} 份，每份是它的几分之几？`, `1/${n}`, [`1/${n + 3}`, `1/${n - 3}`, `${n}/${n}`], pick) },
  pick => {
    const d = pick(4, 9), n1 = pick(1, d - 2), n2 = pick(1, d - 1 - n1)
    return text(`${n1}/${d} 加 ${n2}/${d} 等于多少？`, `${n1 + n2}/${d}`,
      [`${n1 + n2}/${2 * d}`, `${n1 * n2}/${d}`, `${n1 + n2}/${d + 1}`], pick)
  },
  pick => {
    const a = pick(6, 12), b = pick(5, 10), c = pick(1, Math.min(a, b) - 1)
    return text(`参加跳绳的有 ${a} 人，参加踢毽的有 ${b} 人，两项都参加的有 ${c} 人，一共有多少人？`,
      a + b - c, [a + b, a + b + c, a + b - c + 1], pick)
  }
]

// 三年级下册：位置方向、除数是一位数、复式统计、两位数乘两位数、面积、年月日、小数、搭配
const g3b = [
  pick => text('早晨面向太阳，你的后面是哪个方向？', '西', ['东', '南', '北'], pick),
  pick => { const b = pick(3, 9), q = pick(12, 99); return arith({a: b * q, b, op: '÷'}, pick) },
  pick => {
    const a = pick(8, 15), b = pick(5, 12), c = pick(5, 12)
    if (b === c) return null
    return text(`复式统计表：三(1)班故事书 ${a} 本、连环画 ${b} 本，三(2)班故事书 ${c} 本。两个班故事书一共多少本？`,
      a + c, [a + b, a + c + 10, a + c - 10], pick)
  },
  pick => { const a = pick(12, 49), b = pick(12, 49); return arith({a, b, op: '×'}, pick) },
  pick => {
    const a = pick(4, 15), b = pick(3, 12)
    return text(`长方形长 ${a} 厘米、宽 ${b} 厘米，面积是多少平方厘米？`, a * b, [2 * (a + b), a + b, a * b + 2], pick)
  },
  pick => {
    const item = [['平年 2 月有多少天？', 28], ['闰年 2 月有多少天？', 29], ['大月（如 7 月）有多少天？', 31], ['小月（如 4 月）有多少天？', 30]][pick(0, 3)]
    return text(item[0], item[1], ['28', '29', '30', '31'].filter(x => x !== String(item[1])), pick)
  },
  pick => { const a = pick(1, 9); return text(`${a} 角等于多少元？`, `0.${a}`, [`${a}`, `0.0${a}`, `${a}.0`], pick) },
  pick => {
    const a = pick(2, 4), b = pick(2, 5)
    return text(`${a} 件上衣和 ${b} 条裤子搭配穿，一共有多少种穿法？`, a * b, [a + b, a * b + 1, a * b + 2], pick)
  }
]

// 四年级上册：大数、公顷平方千米、角的度量、三位数乘两位数、平行四边形梯形、两位数除法、条形统计图、优化
const g4a = [
  pick => {
    const n = pick(50000, 9999999), w = Math.round(n / 10000)
    return text(`把 ${n} 四舍五入到万位，约是多少？`, `${w} 万`, [`${w + 1} 万`, `${w - 1} 万`, `${w + 10} 万`], pick)
  },
  pick => {
    const yi = pick(1, 9), wan = pick(1, 9)
    return text(`由 ${yi} 个亿和 ${wan} 个万组成的数是多少？`, String(yi * 100000000 + wan * 10000),
      [String(yi * 100000000 + wan * 1000), String(yi * 10000000 + wan * 10000), String(yi * 100000000 + wan * 100000)], pick)
  },
  pick => text('1 公顷等于多少平方米？', 10000, [1000, 100, 100000], pick),
  pick => text('1 平方千米等于多少公顷？', 100, [10, 1000, 10000], pick),
  pick => {
    const a = pick(15, 75)
    if (a === 45) return null
    return text(`一个角是 ${a}°，与它拼成平角的另一个角是多少度？`, 180 - a, [90 - a, a, 360 - a], pick)
  },
  pick => {
    const a = pick(20, 70)
    if (a === 45) return null
    return text(`一个角是 ${a}°，与它拼成直角的另一个角是多少度？`, 90 - a, [90 + a, 180 - a, a], pick)
  },
  pick => { const a = pick(102, 899), b = pick(12, 98); return arith({a, b, op: '×'}, pick) },
  pick => text('只有一组对边平行的四边形是什么图形？', '梯形', ['平行四边形', '长方形', '正方形'], pick),
  pick => text('平行四边形有几组对边分别平行？', 2, [1, 3, 4], pick),
  pick => { const b = pick(12, 49), q = pick(4, 60); return arith({a: b * q, b, op: '÷'}, pick) },
  pick => {
    const g = pick(3, 9), u = pick(3, 9)
    return text(`条形统计图中，一格表示 ${g} 人，${u} 格表示多少人？`, g * u, [g + u, g * u + g, g * u - g], pick)
  },
  pick => text('烙 3 张饼，每面 3 分钟，锅里一次最多放 2 张，最少需要多少分钟？', 9, [12, 18, 6], pick),
  pick => text('沏茶：烧水 8 分钟，洗茶杯 2 分钟，找茶叶 1 分钟，最少需要多少分钟？', 8, [11, 10, 9], pick)
]

const banks = {g1a, g1b, g2a, g2b, g3a, g3b, g4a}

function signature(q) {
  if (isText(q)) return 'text|' + q.prompt
  return [q.a, q.op, q.b, q.c ?? '', q.op2 ?? ''].join('|')
}

export function nextQuestion(level = 'g4a', previous = null, rng = Math.random) {
  const pick = (low, high) => Math.min(high, low + Math.floor(rng() * (high - low + 1)))
  const bank = banks[level] ?? g4a
  let q = null
  for (let tries = 0; tries < 40 && !q; tries++) {
    q = bank[pick(0, bank.length - 1)](pick)
  }
  if (!q) {
    for (const make of bank) {
      q = make(pick)
      if (q) break
    }
  }
  if (!q) q = arith({a: 1, b: 1, op: '+'}, pick)
  if (previous && signature(q) === signature(previous)) {
    for (let tries = 0; tries < 8; tries++) {
      const candidate = bank[pick(0, bank.length - 1)](pick)
      if (candidate && signature(candidate) !== signature(previous)) {
        q = candidate
        break
      }
    }
  }
  return q
}
