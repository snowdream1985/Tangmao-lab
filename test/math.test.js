import test from 'node:test'
import assert from 'node:assert/strict'
import { nextQuestion, readQuestion, expressionText, valueOf } from '../src/math.js'

function seeded(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}

const levels = ['big', 'mul', 'div', 'decimal', 'mixed']

function cents(n) {
  return Math.abs(n * 100 - Math.round(n * 100))
}

function check(q, prev, level) {
  assert.ok(['+', '-', '×', '÷'].includes(q.op))
  assert.equal(q.answer, valueOf(q))
  assert.equal(q.options.length, 3)
  assert.equal(new Set(q.options).size, 3)
  assert.ok(q.options.includes(q.answer))
  for (const n of [q.a, q.b, ...(q.c === undefined ? [] : [q.c]), ...q.options]) {
    assert.ok(Number.isFinite(n) && n >= 0 && n <= 1000000)
    assert.ok(cents(n) < 1e-6, n + ' has too many decimals')
  }
  if (level === 'big') {
    assert.ok(q.op === '+' || q.op === '-')
    assert.equal(q.c, undefined)
    assert.ok(q.a <= 10000 && q.b <= 10000 && q.answer <= 10000)
    assert.ok(Number.isInteger(q.a) && Number.isInteger(q.b))
  } else if (level === 'mul') {
    assert.equal(q.op, '×')
    assert.equal(q.c, undefined)
    assert.ok(q.a >= 100 && q.a <= 999 && q.b >= 11 && q.b <= 99)
    assert.equal(q.answer, q.a * q.b)
  } else if (level === 'div') {
    assert.equal(q.op, '÷')
    assert.equal(q.c, undefined)
    assert.ok(q.b >= 11 && q.b <= 99)
    assert.ok(Number.isInteger(q.answer))
    assert.equal(q.a, q.b * q.answer)
    assert.ok(q.a <= 9999)
  } else if (level === 'decimal') {
    assert.ok(q.op === '+' || q.op === '-')
    assert.equal(q.c, undefined)
    assert.ok(q.a <= 100 && q.b <= 100 && q.answer <= 100)
  } else {
    assert.ok(q.c !== undefined)
    assert.ok(['+', '-', '×', '÷'].includes(q.op2))
    assert.ok(Number.isInteger(q.a) && Number.isInteger(q.b) && Number.isInteger(q.c))
  }
  const sameShape = prev && prev.op === q.op && (prev.c ?? null) === (q.c ?? null) && (prev.op2 ?? '') === (q.op2 ?? '')
  if (sameShape) {
    assert.ok(q.a !== prev.a || q.b !== prev.b || q.c !== prev.c)
    if (q.op === '+' && q.c === undefined) assert.ok(q.a !== prev.b || q.b !== prev.a)
  }
}

for (const level of levels) {
  test(level + ' generates valid grade-4 questions and varies answer positions', () => {
    const rng = seeded(1234)
    let prev = null
    const answerIndices = [0, 0, 0]
    for (let i = 0; i < 4000; i++) {
      const q = nextQuestion(level, prev, rng)
      check(q, prev, level)
      answerIndices[q.options.indexOf(q.answer)]++
      prev = q
    }
    assert.ok(answerIndices.every(n => n > 1100 && n < 1600), answerIndices.join(','))
  })

  test(level + ' handles constant random sources at both edges', () => {
    for (const value of [0, .25, .5, .99, 1 - Number.EPSILON]) {
      let prev = null
      for (let i = 0; i < 10; i++) {
        const q = nextQuestion(level, prev, () => value)
        check(q, prev, level)
        prev = q
      }
    }
  })
}

test('万以内加减 mixes small, three-digit and four-digit exercises', () => {
  const rng = seeded(2026)
  let plus = 0, small = 0, four = 0, carry = 0, borrow = 0
  for (let i = 0; i < 2000; i++) {
    const q = nextQuestion('big', null, rng)
    if (q.op === '+') {
      plus++
      if (q.a % 10 + q.b % 10 >= 10) carry++
    } else if (q.a % 10 < q.b % 10) borrow++
    if (Math.max(q.a, q.b) < 1000) small++
    if (Math.max(q.a, q.b) >= 1000 || q.answer >= 1000) four++
  }
  assert.ok(plus > 800 && plus < 1200)
  assert.ok(small > 100)
  assert.ok(four > 400)
  assert.ok(carry > 100 && borrow > 100)
})

test('three-digit times two-digit stays in its textbook range', () => {
  const rng = seeded(31415)
  for (let i = 0; i < 2000; i++) {
    const q = nextQuestion('mul', null, rng)
    assert.equal(q.op, '×')
    assert.ok(q.a >= 100 && q.a <= 999)
    assert.ok(q.b >= 11 && q.b <= 99)
    assert.equal(q.answer, q.a * q.b)
    assert.ok(q.answer >= 1100 && q.answer <= 98901)
  }
})

test('two-digit division always divides exactly with a whole quotient', () => {
  const rng = seeded(2718)
  let oneDigit = 0, twoDigit = 0
  for (let i = 0; i < 2000; i++) {
    const q = nextQuestion('div', null, rng)
    assert.equal(q.op, '÷')
    assert.ok(q.b >= 11 && q.b <= 99)
    assert.equal(q.a % q.b, 0)
    assert.equal(q.answer, q.a / q.b)
    assert.ok(q.answer >= 4 && q.answer <= 99)
    if (q.answer < 10) oneDigit++
    else if (q.answer >= 10) twoDigit++
  }
  assert.ok(oneDigit > 50 && twoDigit > 400)
})

test('decimal questions use tenths and hundredths without floating-point noise', () => {
  const rng = seeded(1618)
  let plus = 0, decimals = 0
  for (let i = 0; i < 2000; i++) {
    const q = nextQuestion('decimal', null, rng)
    if (q.op === '+') plus++
    if (!Number.isInteger(q.a) || !Number.isInteger(q.b) || !Number.isInteger(q.answer)) decimals++
    assert.ok(cents(q.a) < 1e-6 && cents(q.b) < 1e-6 && cents(q.answer) < 1e-6)
    assert.ok(q.answer >= 0)
    if (q.op === '+') assert.equal(q.answer, Math.round((q.a + q.b) * 100) / 100)
    else assert.equal(q.answer, Math.round((q.a - q.b) * 100) / 100)
  }
  assert.ok(plus > 800 && plus < 1200)
  assert.ok(decimals > 1800)
})

test('two-step questions follow multiplication and division first', () => {
  const rng = seeded(57721)
  const forms = new Set()
  for (let i = 0; i < 2000; i++) {
    const q = nextQuestion('mixed', null, rng)
    assert.ok(q.c !== undefined)
    forms.add(q.op + q.op2)
    assert.ok(Number.isInteger(q.a) && Number.isInteger(q.b) && Number.isInteger(q.c))
    if (q.op2 === '×') assert.equal(q.answer, q.a + q.b * q.c)
    else if (q.op2 === '÷') assert.equal(q.answer, q.a - q.b / q.c)
    else if (q.op === '×') assert.equal(q.answer, q.a * q.b + q.c)
    else assert.equal(q.answer, q.a / q.b - q.c)
    assert.ok(q.answer >= 0)
  }
  assert.deepEqual([...forms].sort(), ['+×', '-÷', '×+', '÷-'])
})

test('speech uses natural Chinese numbers from zero through one hundred', () => {
  assert.equal(readQuestion({a:0, op:'+', b:7}), '零加上七，等于几？')
  assert.equal(readQuestion({a:10, op:'-', b:9}), '十减去九，等于几？')
  assert.equal(readQuestion({a:17, op:'+', b:3}), '十七加上三，等于几？')
  assert.equal(readQuestion({a:50, op:'-', b:26}), '五十减去二十六，等于几？')
  assert.equal(readQuestion({a:100, op:'-', b:28}), '一百减去二十八，等于几？')
  assert.equal(readQuestion({a:90, op:'-', b:20}), '九十减去二十，等于几？')
})

test('speech covers thousands, ten-thousands, decimals and all four operations', () => {
  assert.equal(readQuestion({a:1005, op:'+', b:0}), '一千零五加上零，等于几？')
  assert.equal(readQuestion({a:10000, op:'-', b:1}), '一万减去一，等于几？')
  assert.equal(readQuestion({a:10001, op:'+', b:0}), '一万零一加上零，等于几？')
  assert.equal(readQuestion({a:10500, op:'+', b:0}), '一万零五百加上零，等于几？')
  assert.equal(readQuestion({a:98901, op:'-', b:1}), '九万八千九百零一减去一，等于几？')
  assert.equal(readQuestion({a:236, op:'×', b:47}), '二百三十六乘以四十七，等于几？')
  assert.equal(readQuestion({a:768, op:'÷', b:24}), '七百六十八除以二十四，等于几？')
  assert.equal(readQuestion({a:3.7, op:'+', b:2.45}), '三点七加上二点四五，等于几？')
  assert.equal(readQuestion({a:0.5, op:'-', b:0.05}), '零点五减去零点零五，等于几？')
  assert.equal(readQuestion({a:25, op:'+', b:15, op2:'×', c:4}), '二十五加上十五乘以四，等于几？')
  assert.equal(expressionText({a:25, op:'+', b:15, op2:'×', c:4}), '25 + 15 × 4')
  assert.equal(expressionText({a:50, op:'-', b:26}), '50 − 26')
})
