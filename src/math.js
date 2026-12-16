// Grade-4 arithmetic. Two-operand questions use {a, b, op}; two-step
// questions add {c, op2} and follow the usual multiply/divide-first order.
export const operators = ['+', '-', '×', '÷']

const maxValue = 1000000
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
  if (q.c === undefined) return calc(q.a, q.op, q.b)
  // A second × or ÷ binds tighter than the first operation.
  if (q.op2 === '×' || q.op2 === '÷') return calc(q.a, q.op, calc(q.b, q.op2, q.c))
  return calc(calc(q.a, q.op, q.b), q.op2, q.c)
}

// Keep number words identical to the earlier game for values through 100.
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

export function readQuestion({a, b, c, op, op2}) {
  let text = spoken(a) + opWords[op] + spoken(b)
  if (c !== undefined) text += opWords[op2] + spoken(c)
  return text + '，等于几？'
}

export function expressionTokens({a, b, c, op, op2}) {
  const tokens = [String(a), op, String(b)]
  if (c !== undefined) tokens.push(op2, String(c))
  return tokens
}

export function expressionText(q) {
  return expressionTokens(q).map(t => t === '-' ? '−' : t).join(' ')
}

function bigParts(pick) {
  const op = pick(0, 1) ? '+' : '-'
  let a, b
  const roll = pick(1, 10)
  if (roll <= 2) {
    // Whole hundreds make the place value easy to see.
    a = 100 * pick(3, 90)
    b = 100 * pick(1, 9)
  } else if (roll <= 6) {
    a = pick(120, 980)
    b = pick(110, 880)
  } else {
    a = pick(1200, 9800)
    b = pick(120, 8800)
  }
  if (op === '-' && a < b) [a, b] = [b, a]
  if (op === '+' && a + b > 10000) b = 10000 - a
  return {a, b, op}
}

function mulParts(pick) {
  const a = pick(102, 998)
  const b = pick(1, 10) <= 2 ? 10 * pick(2, 9) : pick(12, 98)
  return {a, b, op: '×'}
}

function divParts(pick) {
  const b = pick(1, 10) <= 2 ? 10 * pick(2, 9) : pick(12, 98)
  const most = Math.min(99, Math.floor(9999 / b))
  const quotient = pick(4, most)
  return {a: b * quotient, b, op: '÷'}
}

function decimalParts(pick) {
  // Work in hundredths so 0.1 + 0.2 never becomes 0.30000000000000004.
  let a = pick(10, 9950), b = pick(10, 9950)
  if (pick(0, 1)) a = Math.round(a / 10) * 10
  if (pick(0, 1)) b = Math.round(b / 10) * 10
  const op = pick(0, 1) ? '+' : '-'
  if (op === '+') {
    if (a + b > 10000) b = 10000 - a
  } else {
    if (a < b) [a, b] = [b, a]
    if (a === b) b -= 10
  }
  return {a: a / 100, b: b / 100, op}
}

function mixedParts(pick) {
  switch (pick(0, 3)) {
    case 0: {
      // a + b × c
      return {a: pick(10, 999), op: '+', b: pick(11, 99), op2: '×', c: pick(2, 9)}
    }
    case 1: {
      // a − b ÷ c
      const c = pick(2, 9), quotient = pick(4, 99)
      return {a: pick(quotient, 9999), op: '-', b: c * quotient, op2: '÷', c}
    }
    case 2: {
      // a × b + c
      return {a: pick(11, 99), op: '×', b: pick(2, 9), op2: '+', c: pick(10, 999)}
    }
    default: {
      // a ÷ b − c
      const b = pick(2, 9), quotient = pick(10, 99)
      return {a: b * quotient, op: '÷', b, op2: '-', c: pick(1, quotient - 1)}
    }
  }
}

const makers = {big: bigParts, mul: mulParts, div: divParts, decimal: decimalParts, mixed: mixedParts}

function signature(q) {
  return [q.a, q.op, q.b, q.c ?? '', q.op2 ?? ''].join('|')
}

// With a fixed random source two draws can be identical. Nudge one safe
// operand instead of retrying forever.
function nudge(q, level) {
  if (level === 'div') {
    const quotient = q.a / q.b
    q.a = q.b * (quotient >= 99 ? quotient - 1 : quotient + 1)
  } else if (level === 'decimal') {
    const up = round(q.a + 0.01)
    q.a = q.op === '+' ? (round(up + q.b) <= 100 ? up : round(q.a - 0.01))
      : (up <= 99.99 ? up : round(q.a - 0.01))
  } else if (level === 'mixed') {
    if (q.op === '÷') q.c = q.c > 1 ? q.c - 1 : q.c + 1
    else q.a += 1
  } else if (level === 'mul') {
    q.b = q.b >= 99 ? q.b - 1 : q.b + 1
  } else if (q.op === '+' && q.a + 1 + q.b > 10000) {
    q.a -= 1
  } else {
    q.a += 1
  }
  return q
}

function choices(answer, steps, pick) {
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
  for (let i = options.length - 1; i > 0; i--) {
    const j = pick(0, i), held = options[i]
    options[i] = options[j]
    options[j] = held
  }
  return options
}

export function nextQuestion(level = 'mul', previous = null, rng = Math.random) {
  const pick = (low, high) => Math.min(high, low + Math.floor(rng() * (high - low + 1)))
  const make = makers[level] ?? mulParts
  const q = make(pick)
  if (previous && signature(q) === signature(previous)) nudge(q, level)
  q.answer = valueOf(q)
  const steps = level === 'decimal' ? [0.01, -0.01, 0.1, -0.1, 1, -1]
    : level === 'mul' || level === 'div' ? [1, -1, 10, -10, 100, -100, q.b]
    : [1, -1, 10, -10, 100, -100]
  q.options = choices(q.answer, steps, pick)
  return q
}
