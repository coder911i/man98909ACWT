/**
 * Mobile-number numerology engine. Pure and deterministic: no DB, no clock
 * (apart from validating a birth year), no randomness. All rule data comes in
 * through a rule book built from `mobile_numerology_rules` rows (or the
 * defaults), so the same input always gives the same output.
 *
 * Method (from "Advanced Mobile Numerology"):
 *  1. Total = digit-sum of the ORIGINAL number, reduced to one digit.
 *  2. BN (day of birth) and DN (all digits of the date) reduced to one digit.
 *  3. Total must be lucky for BN and DN; 4/7/8 never, 2/9 avoid.
 *  4. Pairs / repeats / grid are read from the number as it is now.
 *  5. 4 and 8 must not appear; 2 and 7 at most once (never if in the DOB);
 *     1,3,5,6,9 up to 3 times; zero is fine 2-3 times but not in the last two
 *     digits; the last 6 digits matter more than the first 4.
 */

const { TYPES } = require('./rules.defaults');

class NumerologyInputError extends Error {
  constructor(message) {
    super(message);
    this.name = 'NumerologyInputError';
    this.statusCode = 400;
  }
}

const DISCLAIMER =
  'Numerology reflects traditional beliefs and practices. It is not a prediction, a guarantee of any result, or medical, legal or financial advice.';

const LAST_SIX_WEIGHT = 1.5;

// ------------------------------------------------------------------ helpers
const digitsOf = (s) => String(s).split('').map(Number);
const sum = (arr) => arr.reduce((a, b) => a + b, 0);
const reduceToDigit = (n) => {
  let v = Math.abs(Math.trunc(n));
  while (v > 9) v = sum(digitsOf(v));
  return v;
};
const uniq = (arr) => [...new Set(arr)];
const asc = (a, b) => a - b;

const normalizeMobile = (raw, label = 'Mobile number') => {
  let d = String(raw ?? '').replace(/[\s\-().]/g, '');
  if (d.startsWith('+')) d = d.slice(1);
  if (!/^\d+$/.test(d)) throw new NumerologyInputError(`${label} must contain digits only`);
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length !== 10) throw new NumerologyInputError(`${label} must be a 10-digit number`);
  if (!/^[6-9]/.test(d)) throw new NumerologyInputError(`${label} must start with 6, 7, 8 or 9`);
  return d;
};

/**
 * Accepts YYYY-MM-DD and DD-MM-YYYY / DD/MM/YYYY / DD.MM.YYYY, plus a two-digit
 * year (DD/MM/YY). A two-digit year is read as 20YY unless that would be in
 * the future, in which case it is 19YY (so 02 -> 2002, 88 -> 1988).
 */
const parseDob = (raw, now = new Date()) => {
  if (raw === undefined || raw === null || raw === '') return null;
  const text = String(raw).trim();
  let day;
  let month;
  let year;
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(text);
  if (m) {
    [year, month, day] = [m[1], m[2], m[3]].map(Number);
  } else {
    m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/.exec(text);
    if (!m) throw new NumerologyInputError('Date of birth must look like DD/MM/YY or DD/MM/YYYY');
    [day, month, year] = [m[1], m[2], m[3]].map(Number);
    if (m[3].length === 2) {
      const century = Math.floor(now.getFullYear() / 100) * 100;
      year += century;
      if (new Date(Date.UTC(year, month - 1, day)).getTime() > now.getTime()) year -= 100;
    }
  }
  const probe = new Date(Date.UTC(year, month - 1, day));
  const real =
    probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
  if (!real) throw new NumerologyInputError('Date of birth is not a real calendar date');
  if (year < 1900 || probe.getTime() > now.getTime()) {
    throw new NumerologyInputError('Date of birth must be between 1900 and today');
  }
  return { day, month, year, iso: `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` };
};

/** BN = day reduced; DN = every digit of day+month+year reduced (zeros add nothing). */
const birthNumbers = (dob) => {
  const all = `${dob.day}${dob.month}${dob.year}`;
  return { bn: reduceToDigit(dob.day), dn: reduceToDigit(sum(digitsOf(all))), digits: uniq(digitsOf(all).filter((d) => d > 0)).sort(asc) };
};

// ---------------------------------------------------------------- rule book
const buildRuleBook = (rows) => {
  // Sorted so the output never depends on the order the DB returns rows in.
  const active = rows
    .filter((r) => r.isActive !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0) || a.type.localeCompare(b.type) || a.key.localeCompare(b.key));
  const by = (type) => active.filter((r) => r.type === type);
  const view = (r) => ({ key: r.key, title: r.title, rating: r.rating, summary: r.summary });

  const book = {
    lucky: new Map(),
    compounds: new Map(),
    pairs: new Map(),
    doubles: new Map(),
    zeroPairs: new Map(),
    repeats: new Map(),
    totals: new Map(),
    directions: new Map(),
    pinEnemy: new Map(),
    professions: new Map(),
    grid: {}
  };
  by(TYPES.LUCKY_MATRIX).forEach((r) => book.lucky.set(Number(r.key), r.data));
  by(TYPES.COMPOUND).forEach((r) => book.compounds.set(Number(r.key), { ...view(r), ...r.data }));
  by(TYPES.PAIR).forEach((r) => (r.data.pairs || []).forEach((p) => book.pairs.set(p, { ...view(r), data: r.data })));
  by(TYPES.ZERO_PAIR).forEach((r) => book.zeroPairs.set(r.key, view(r)));
  by(TYPES.DOUBLE).forEach((r) => book.doubles.set(r.key, view(r)));
  by(TYPES.DIGIT_REPEAT).forEach((r) => book.repeats.set(Number(r.key), view(r)));
  by(TYPES.TOTAL_MEANING).forEach((r) => book.totals.set(Number(r.key), r.summary));
  by(TYPES.DIRECTION).forEach((r) => book.directions.set(Number(r.key), r.data.direction));
  by(TYPES.PIN_ENEMY).forEach((r) => book.pinEnemy.set(Number(r.key), r.data.enemy || []));
  by(TYPES.PROFESSION).forEach((r) => book.professions.set(r.key, { ...view(r), tokens: r.data.tokens || [] }));
  [
    ['conjunctions', TYPES.GRID_CONJUNCTION, 'Conjunction'],
    ['triangles', TYPES.GRID_TRIANGLE, 'Triangle'],
    ['planes', TYPES.GRID_PLANE, 'Plane'],
    ['diagonals', TYPES.GRID_DIAGONAL, 'Diagonal'],
    ['lShapes', TYPES.GRID_LSHAPE, 'L-shape']
  ].forEach(([name, type, label]) => {
    book.grid[name] = by(type).map((r) => ({ ...view(r), cells: r.data.cells, label }));
  });
  return book;
};

// ------------------------------------------------------------ shared pieces
const luckyFor = (book, bn, dn) => {
  const sets = [bn, dn].filter((x) => x != null).map((n) => book.lucky.get(n)?.lucky || [1, 3, 5, 6]);
  if (!sets.length) return [1, 3, 5, 6];
  return sets.reduce((acc, s) => acc.filter((x) => s.includes(x))).sort(asc);
};

const finding = (severity, code, title, detail, extra = {}) => ({ severity, code, title, detail, ...extra });

/** Evaluate the mobile total against the lucky set and the never/avoid rules. */
const evaluateTotal = (book, { compound, total }, bn, dn, hasDob) => {
  const findings = [];
  const lucky = luckyFor(book, bn, dn);

  if ([4, 7, 8].includes(total)) {
    findings.push(finding('critical', 'TOTAL_NEVER', `Total ${total} is never taken`, 'A mobile total of 4, 7 or 8 is traditionally never chosen. Totals 1, 3, 5 and 6 are the lucky ones.'));
  } else if ([2, 9].includes(total)) {
    findings.push(finding('critical', 'TOTAL_AVOID', `Total ${total} should be avoided`, 'A mobile total of 2 or 9 is traditionally avoided. Totals 1, 3, 5 and 6 are the lucky ones.'));
  } else if (hasDob && !lucky.includes(total)) {
    findings.push(
      finding('critical', 'TOTAL_UNLUCKY', `Total ${total} is not friendly to your birth numbers`, `For birth number ${bn} and destiny number ${dn}, the lucky totals are ${lucky.join(', ') || 'none'}.`)
    );
  } else {
    const meaning = book.totals.get(total);
    findings.push(finding('positive', 'TOTAL_OK', `Total ${total} is lucky${hasDob ? ' for you' : ''}`, meaning || 'This total is traditionally considered favourable.'));
  }

  if (!hasDob && total !== 5 && [1, 3, 5, 6].includes(total)) {
    findings.push(finding('info', 'TOTAL_NO_DOB', 'Date of birth not given', 'When the date of birth is unknown, a total of 5 is the safest choice. Add a date of birth for a personal result.'));
  }

  const comp = compound >= 10 ? book.compounds.get(compound) : null;
  if (comp && comp.total === total) {
    findings.push(
      comp.verdict === 'good'
        ? finding('positive', 'COMPOUND_GOOD', `Compound ${compound} is favourable`, comp.summary)
        : finding('critical', 'COMPOUND_BAD', `Compound ${compound} is unfavourable`, comp.summary)
    );
  } else if (compound >= 10) {
    findings.push(finding('info', 'COMPOUND_NEUTRAL', `Compound ${compound}`, 'This compound is not listed as specially favourable or unfavourable.'));
  }

  return { lucky, findings };
};

// --------------------------------------------------------------------- grid
const GRID_LAYOUT = [
  [3, 1, 9],
  [6, 7, 5],
  [2, 8, 4]
];

const analyzeGrid = (book, digitList) => {
  const counts = {};
  digitList.forEach((d) => {
    if (d > 0) counts[d] = (counts[d] || 0) + 1;
  });
  const present = new Set(Object.keys(counts).map(Number));
  const cells = GRID_LAYOUT.map((row) => row.map((d) => ({ digit: d, count: counts[d] || 0 })));
  const patterns = [];
  Object.values(book.grid).forEach((list) =>
    list.forEach((rule) => {
      if (rule.cells.every((c) => present.has(c))) {
        patterns.push({ kind: rule.label, cells: rule.cells, title: rule.title, rating: rule.rating, summary: rule.summary });
      }
    })
  );
  return { layout: cells, missing: [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !present.has(d)), patterns };
};

// ------------------------------------------------------------- professions
const tokenMatches = (token, digits, pairSet) => {
  if (/^\d$/.test(token)) return digits.has(Number(token));
  if (token[0] === 'p') return pairSet.has(token.slice(1)) || pairSet.has([...token.slice(1)].reverse().join(''));
  if (token[0] === 's') return [...token.slice(1)].every((d) => digits.has(Number(d)));
  return false;
};

// ----------------------------------------------------------- main: mobile
const BAND_EXCELLENT = 90; // 90-100 dark green
const BAND_GOOD = 70; // 70-89 light green, below 70 red
const MAX_COUNT = { 1: 3, 3: 3, 5: 3, 6: 3, 9: 3 }; // each may appear at most 3 times
const COMBINED_LIMIT = { 2: 1, 7: 2 }; // across mobile + DOB + BN + DN

const bandOf = (score) => (score >= BAND_EXCELLENT ? 'EXCELLENT' : score >= BAND_GOOD ? 'GOOD' : 'NOT_RECOMMENDED');

/** green / yellow / red class used by the UI for a pair rating. */
const colourOf = (rating) => (rating === 'excellent' || rating === 'good' ? 'green' : rating === 'mixed' ? 'yellow' : 'red');

/**
 * Pair rating for the pair at seq[i], seq[i+1]. Pairs flagged `goodOnlyInTriples`
 * (36 / 63) are green only inside 369 / 963, otherwise they take `otherwise`.
 */
const ratePair = (rule, seq, i) => {
  const only = rule.data && rule.data.goodOnlyInTriples;
  if (!only) return rule.rating;
  const at = (from) => seq.slice(from, from + 3).join('');
  const inTriple = only.some((t) => at(i) === t || at(i - 1) === t);
  return inTriple ? rule.rating : rule.data.otherwise || 'mixed';
};

const analyzeMobile = (input, book, now = new Date()) => {
  const mobile = normalizeMobile(input.mobile);
  const original = input.originalMobile ? normalizeMobile(input.originalMobile, 'Original mobile number') : mobile;
  const dob = parseDob(input.dob, now);
  const birth = dob ? birthNumbers(dob) : null;
  const bn = birth ? birth.bn : null;
  const dn = birth ? birth.dn : null;

  const compound = sum(digitsOf(original));
  const total = reduceToDigit(compound);
  const { lucky, findings } = evaluateTotal(book, { compound, total }, bn, dn, Boolean(birth));

  const m = digitsOf(mobile);
  const counts = {};
  m.forEach((d) => (counts[d] = (counts[d] || 0) + 1));

  // Digits already "used up" by the date of birth, birth number and destiny number.
  const baseCounts = {};
  if (dob) {
    digitsOf(`${dob.day}${dob.month}${dob.year}`).forEach((d) => (baseCounts[d] = (baseCounts[d] || 0) + 1));
    [bn, dn].forEach((d) => (baseCounts[d] = (baseCounts[d] || 0) + 1));
  }

  const repeatMeaning = (d, c) => {
    const rule = book.repeats.get(d);
    return rule && c >= 4 ? ` ${String(d).repeat(c > 5 ? 5 : c)}: ${rule.summary}` : '';
  };
  const plural = (c) => `${c} time${c > 1 ? 's' : ''}`;

  // ---- 4 / 8: never
  [4, 8].forEach((d) => {
    if (counts[d]) {
      findings.push(finding('critical', 'DIGIT_NEVER', `Digit ${d} appears ${plural(counts[d])}`, `${d} must not appear anywhere in the number.${repeatMeaning(d, counts[d])}`, { digit: d }));
    }
  });

  // ---- 2 once, 7 at most twice - counted together with DOB, BN and DN
  [2, 7].forEach((d) => {
    const c = counts[d] || 0;
    const base = baseCounts[d] || 0;
    const limit = COMBINED_LIMIT[d];
    const room = Math.max(0, limit - base);
    if (c <= room) return;
    const where = base
      ? `Your date of birth and birth/destiny numbers already contain ${d} ${plural(base)}, and ${d} may appear at most ${plural(limit)} in total, so the mobile number can take it ${room === 0 ? 'no more' : `only ${plural(room)}`}.`
      : `${d} may appear at most ${plural(limit)} in the number.`;
    findings.push(finding('critical', 'DIGIT_LIMIT', `Digit ${d} appears ${plural(c)}`, `${where}${repeatMeaning(d, c)}`, { digit: d }));
  });

  // ---- 1,3,5,6,9: at most 3 times
  Object.entries(MAX_COUNT).forEach(([digit, max]) => {
    const d = Number(digit);
    const c = counts[d] || 0;
    if (c > max) {
      findings.push(finding('critical', 'REPEAT_HEAVY', `Digit ${d} appears ${plural(c)}`, `${d} may appear at most ${plural(max)}; more brings both positive and negative results.${repeatMeaning(d, c)}`, { digit: d }));
    }
  });

  // ---- zero: only in the first 4 digits (and then judged by the digit before it)
  m.forEach((d, i) => {
    if (d !== 0) return;
    if (i >= 4) {
      findings.push(finding('critical', 'ZERO_LAST_SIX', `Zero in the last 6 digits (position ${i + 1})`, 'Zero may be used in the first 4 digits only, never in the last 6.', { index: i }));
      return;
    }
    if (i === 0 || m[i - 1] === 0) return;
    const rule = book.zeroPairs.get(`${m[i - 1]}0`);
    if (rule && colourOf(rule.rating) === 'red') {
      findings.push(finding('critical', 'ZERO_PLACEMENT', `Zero after ${m[i - 1]} (${m[i - 1]}0)`, rule.summary, { index: i }));
    }
  });

  // ---- pairs: zeros are skipped when pairing (e.g. 9 0 1 -> 91)
  const seq = [];
  const origin = [];
  m.forEach((d, i) => {
    if (d !== 0) {
      seq.push(d);
      origin.push(i);
    }
  });

  const pairs = [];
  const doubles = [];
  const pairPoints = [];
  let i = 0;
  while (i < seq.length - 1) {
    const zone = origin[i] >= 4 ? 'last6' : 'first4';
    const weight = zone === 'last6' ? LAST_SIX_WEIGHT : 1;
    if (seq[i] === seq[i + 1]) {
      // j = last index of this run of equal digits; pairs i..j-1 are all doubles.
      let j = i + 1;
      while (j < seq.length - 1 && seq[j] === seq[j + 1]) j += 1;
      const rule = book.doubles.get(`${seq[i]}${seq[i]}`);
      const rating = rule ? rule.rating : 'mixed';
      for (let k = i; k < j; k += 1) {
        const w = origin[k] >= 4 ? LAST_SIX_WEIGHT : 1;
        pairs.push({ pair: `${seq[k]}${seq[k + 1]}`, index: k, zone: origin[k] >= 4 ? 'last6' : 'first4', double: true, colour: colourOf(rating), rating, ...(rule ? { title: rule.title, summary: rule.summary } : {}) });
        pairPoints.push([rating, w]);
      }
      if (rule) doubles.push({ digit: seq[i], run: j - i + 1, index: i, zone, ...rule });
      i = j; // the boundary pair (j, j+1) is evaluated normally next
    } else {
      const pair = `${seq[i]}${seq[i + 1]}`;
      const rule = book.pairs.get(pair);
      const rating = rule ? ratePair(rule, seq, i) : 'mixed';
      pairs.push({ pair, index: i, zone, colour: colourOf(rating), rating, ...(rule ? { ruleKey: rule.key, title: rule.title, summary: rule.summary } : {}) });
      pairPoints.push([rating, weight]);
      i += 1;
    }
  }

  // One finding per pair RULE (e.g. 29 and 92 share a meaning), listing every
  // pair of the number that triggered it.
  const byRule = new Map();
  pairs
    .filter((p) => p.ruleKey)
    .forEach((p) => {
      const key = `${p.ruleKey}|${p.rating}`;
      if (!byRule.has(key)) byRule.set(key, { ...p, found: [] });
      const group = byRule.get(key);
      group.found.push(p);
      if (p.zone === 'last6') group.zone = 'last6';
    });
  const SEVERITY_BY_RATING = {
    avoid: ['critical', 'PAIR_AVOID'],
    caution: ['critical', 'PAIR_AVOID'],
    mixed: ['info', 'PAIR_MIXED']
  };
  byRule.forEach((g) => {
    const [severity, code] = SEVERITY_BY_RATING[g.rating] || ['positive', 'PAIR_GOOD'];
    const label = uniq(g.found.map((f) => f.pair)).join(', ');
    const times = g.found.length > 1 ? ` (x${g.found.length})` : '';
    const where = g.zone === 'last6' ? ' - last 6 digits, stronger effect' : '';
    findings.push(finding(severity, code, `Pair ${label}: ${g.title}${times}${where}`, g.summary, { pair: g.found[0].pair, pairs: uniq(g.found.map((f) => f.pair)) }));
  });
  doubles.forEach((d) => {
    const bad = colourOf(d.rating) === 'red';
    findings.push(finding(bad ? 'critical' : 'positive', bad ? 'DOUBLE_AVOID' : 'DOUBLE_GOOD', `${d.digit}${d.digit} - ${(d.title.split(' - ')[1] || '').trim()}`.trim(), d.summary, { pair: `${d.digit}${d.digit}` }));
  });

  // ---- Vedic grid: triangles, conjunctions, L-shapes, diagonals, planes
  const grid = analyzeGrid(book, m);
  grid.patterns.forEach((p) => {
    if (p.rating === 'avoid') findings.push(finding('warning', 'GRID_AVOID', `${p.kind} ${p.cells.join('-')}: ${p.title}`, p.summary, { cells: p.cells }));
    else if (p.rating === 'caution' || p.rating === 'mixed') findings.push(finding('info', 'GRID_MIXED', `${p.kind} ${p.cells.join('-')}: ${p.title}`, p.summary, { cells: p.cells }));
    else findings.push(finding('positive', 'GRID_GOOD', `${p.kind} ${p.cells.join('-')}: ${p.title}`, p.summary, { cells: p.cells }));
  });

  // ---- optional profession fit
  let professionFit = null;
  if (input.profession) {
    const prof = book.professions.get(String(input.profession));
    if (!prof) throw new NumerologyInputError('Unknown profession');
    const digitSet = new Set(m);
    const pairSet = new Set(pairs.map((p) => p.pair));
    const matched = prof.tokens.filter((t) => tokenMatches(t, digitSet, pairSet));
    professionFit = { key: prof.key, title: prof.title, luckyTokens: prof.tokens, matched, fits: matched.length > 0 };
  }

  const critical = findings.filter((f) => f.severity === 'critical').length;
  const warnings = findings.filter((f) => f.severity === 'warning').length;

  // Score 0-100: mostly the pairs (green 1, yellow 0.4, red 0; last 6 digits count
  // more), a little from the grid, minus a penalty per "must avoid". Any
  // "must avoid" caps the score below 70 so it can never look green.
  const POINTS = { excellent: 1, good: 1, mixed: 0.4, caution: 0.1, avoid: 0 };
  const weightSum = sum(pairPoints.map(([, w]) => w));
  const pairScore = weightSum ? sum(pairPoints.map(([r, w]) => (POINTS[r] === undefined ? 0.4 : POINTS[r]) * w)) / weightSum : 0.5;
  const gridGood = grid.patterns.filter((p) => ['excellent', 'good'].includes(p.rating)).length;
  const gridScore = grid.patterns.length ? gridGood / grid.patterns.length : 0.5;
  let score = Math.round(100 * (0.85 * pairScore + 0.15 * gridScore) - 8 * critical - 2 * warnings);
  if (critical > 0) score = Math.min(score, BAND_GOOD - 1);
  score = Math.max(0, Math.min(100, score));
  const verdict = bandOf(score);

  const order = { critical: 0, warning: 1, info: 2, positive: 3 };
  findings.sort((a, b) => order[a.severity] - order[b.severity]);

  return {
    input: { mobile, originalMobile: original, dob: dob ? dob.iso : null, profession: input.profession || null },
    profile: birth ? { birthNumber: bn, destinyNumber: dn, dobDigits: birth.digits, chargingDirection: book.directions.get(bn) || null } : null,
    total: { compound, total, luckyTotals: lucky },
    digitCounts: counts,
    pairs,
    grid,
    professionFit,
    findings,
    verdict,
    score,
    counts: { critical, warnings },
    disclaimer: DISCLAIMER
  };
};

// ------------------------------------------------------------- main: PIN
const analyzePin = (input, book, now = new Date()) => {
  const pin = String(input.pin ?? '').trim();
  if (!/^\d{4}$|^\d{6}$/.test(pin)) throw new NumerologyInputError('PIN must be 4 or 6 digits');
  const dob = parseDob(input.dob, now);
  if (!dob) throw new NumerologyInputError('Date of birth is required for PIN analysis');
  const { bn, dn, digits: dobDigits } = birthNumbers(dob);

  const total = reduceToDigit(sum(digitsOf(pin)));
  const lucky = luckyFor(book, bn, dn);
  const enemy = uniq([...(book.pinEnemy.get(bn) || []), ...(book.pinEnemy.get(dn) || [])]).sort(asc);
  const missing = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !dobDigits.includes(d));
  const usesMissing = uniq(digitsOf(pin).filter((d) => missing.includes(d))).sort(asc);

  const findings = [];
  if (enemy.includes(total)) findings.push(finding('critical', 'PIN_ENEMY', `PIN total ${total} is unfriendly`, `For birth number ${bn} and destiny number ${dn}, avoid PIN totals ${enemy.join(', ')}.`));
  else if (!lucky.includes(total)) findings.push(finding('critical', 'PIN_UNLUCKY', `PIN total ${total} is not lucky for you`, `Your lucky totals are ${lucky.join(', ') || 'none'}.`));
  else findings.push(finding('positive', 'PIN_OK', `PIN total ${total} is friendly`, `Your lucky totals are ${lucky.join(', ')}.`));

  if (usesMissing.length) findings.push(finding('positive', 'PIN_MISSING_USED', 'Uses digits missing from your date of birth', `Digits ${usesMissing.join(', ')} are absent from your date of birth, which is preferred for a PIN.`));
  else findings.push(finding('info', 'PIN_MISSING_UNUSED', 'No missing digits used', `Preferably use digits missing from your date of birth: ${missing.join(', ') || 'none'}.`));

  const critical = findings.filter((f) => f.severity === 'critical').length;
  const verdict = critical ? 'NOT_RECOMMENDED' : usesMissing.length ? 'RECOMMENDED' : 'ACCEPTABLE';

  return {
    input: { dob: dob.iso, pinLength: pin.length },
    profile: { birthNumber: bn, destinyNumber: dn, missingDobDigits: missing },
    total: { total, luckyTotals: lucky, enemyTotals: enemy },
    findings,
    verdict,
    disclaimer: DISCLAIMER
  };
};

module.exports = {
  NumerologyInputError,
  DISCLAIMER,
  reduceToDigit,
  normalizeMobile,
  parseDob,
  birthNumbers,
  buildRuleBook,
  analyzeMobile,
  analyzePin
};
