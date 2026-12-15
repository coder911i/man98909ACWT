const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const engine = require('../src/services/mobileNumerology/engine');
const { defaultRules, TYPES } = require('../src/services/mobileNumerology/rules.defaults');

const book = engine.buildRuleBook(defaultRules);

const userToken = (role = 'USER') => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};

describe('numerology engine - birth numbers (worked examples from the PDF)', () => {
  // [dob, BN, DN]
  const cases = [
    ['05-08-1988', 5, 3],
    ['17-7-1981', 8, 7],
    ['9-7-1974', 9, 1],
    ['31-12-1972', 4, 8],
    ['26/06/1974', 8, 8],
    ['7/5/1974', 7, 6],
    ['20-07-1970', 2, 8],
    ['25-6-1978', 7, 2],
    ['17-4-1990', 8, 4],
    ['6-10-1973', 6, 9],
    ['11-8-1987', 2, 8],
    ['27-8-1996', 9, 6],
    ['19-1-1986', 1, 8],
    ['27-11-1974', 9, 5],
    ['29-9-1980', 2, 2],
    ['5-8-1969', 5, 2],
    ['21.10.1979', 3, 3],
    ['19-10-1970', 1, 1],
    ['25-12-1965', 7, 4]
  ];
  it.each(cases)('%s -> BN %i, DN %i', (dob, bn, dn) => {
    const r = engine.birthNumbers(engine.parseDob(dob));
    expect([r.bn, r.dn]).toEqual([bn, dn]);
  });

  it('reads a two-digit year as 20YY, or 19YY when that would be in the future', () => {
    const now = new Date('2026-10-05T00:00:00Z');
    expect(engine.parseDob('26/01/02', now).iso).toBe('2002-01-26');
    expect(engine.parseDob('05/08/88', now).iso).toBe('1988-08-05');
    expect(engine.parseDob('01-01-26', now).iso).toBe('2026-01-01');
    expect(engine.parseDob('01-12-26', now).iso).toBe('1926-12-01'); // 2026-12-01 is still ahead
    expect(engine.parseDob('26/01/2002', now).iso).toBe('2002-01-26');
    // same birth numbers either way
    const a = engine.birthNumbers(engine.parseDob('26/01/02', now));
    const b = engine.birthNumbers(engine.parseDob('26/01/2002', now));
    expect(a).toEqual(b);
  });

  it('accepts ISO dates and rejects impossible ones', () => {
    expect(engine.parseDob('1988-08-05').iso).toBe('1988-08-05');
    expect(() => engine.parseDob('31-02-1990')).toThrow(/real calendar date/);
    expect(() => engine.parseDob('1850-01-01')).toThrow(/1900/);
    expect(() => engine.parseDob('nonsense')).toThrow(/DD\/MM\/YY/);
    expect(engine.parseDob('')).toBeNull();
  });
});

describe('numerology engine - total, pairs, lucky sets', () => {
  it('totals the original number and reduces it (95995 56642 -> 60 -> 6)', () => {
    const r = engine.analyzeMobile({ mobile: '9599556642' }, book);
    expect(r.total.compound).toBe(60);
    expect(r.total.total).toBe(6);
  });

  it('makes overlapping adjacent pairs exactly like the PDF', () => {
    const pairs = (m) => engine.analyzeMobile({ mobile: m }, book).pairs.map((p) => p.pair);
    expect(pairs('8896688883')).toEqual(['88', '89', '96', '66', '68', '88', '88', '88', '83']);
    expect(pairs('9866847273')).toEqual(['98', '86', '66', '68', '84', '47', '72', '27', '73']);
    expect(pairs('9921329933')).toEqual(['99', '92', '21', '13', '32', '29', '99', '93', '33']);
    expect(pairs('9533366636')).toEqual(['95', '53', '33', '33', '36', '66', '66', '63', '36']);
  });

  it('intersects the BN and DN lucky totals', () => {
    const lucky = (dob) => engine.analyzeMobile({ mobile: '9313513313', dob }, book).total.luckyTotals;
    expect(lucky('11-8-1987')).toEqual([3, 5, 6]); // BN 2, DN 8
    expect(lucky('27-8-1996')).toEqual([1, 5, 6]); // BN 9, DN 6
    expect(lucky('25-6-1978')).toEqual([1, 3, 5, 6]); // BN 7, DN 2
    expect(lucky('17-4-1990')).toEqual([3, 5, 6]); // BN 8, DN 4
  });

  it('rejects a total that is unfriendly to BN/DN (6 for BN 3, 1 for DN 8)', () => {
    // 9599556642 totals 6; DOB 05-08-1988 gives DN 3, so 6 is not lucky
    const r = engine.analyzeMobile({ mobile: '9599556642', dob: '05-08-1988' }, book);
    expect(r.findings.some((f) => f.code === 'TOTAL_UNLUCKY')).toBe(true);
    expect(r.verdict).toBe('NOT_RECOMMENDED');
  });

  it('never accepts totals 4, 7, 8 and avoids 2, 9', () => {
    // 9355115950 sums to 43 -> 7
    const r = engine.analyzeMobile({ mobile: '9355115950', dob: '04-03-1991' }, book);
    expect(r.total.total).toBe(7);
    expect(r.findings.some((f) => f.code === 'TOTAL_NEVER')).toBe(true);
  });

  it('flags favourable and unfavourable compounds', () => {
    // 9999999955 sums to 82 -> 1 (not in the list); craft totals with known compounds
    const good = engine.analyzeMobile({ mobile: '9610000091' }, book); // 9+6+1+9+1 = 26 -> 8 (never)
    expect(good.total.total).toBe(8);
    const c55 = engine.analyzeMobile({ mobile: '9351300000' }, book); // 9+3+5+1+3 = 21 -> 3
    expect(c55.total.compound).toBe(21);
    expect(c55.findings.some((f) => f.code === 'COMPOUND_GOOD')).toBe(true);
  });

  it('uses the ORIGINAL number for the total and the current one for pairs', () => {
    const r = engine.analyzeMobile({ mobile: '9891231652', originalMobile: '9988500601' }, book);
    expect(r.total.compound).toBe(9 + 9 + 8 + 8 + 5 + 0 + 0 + 6 + 0 + 1);
    expect(r.pairs.map((p) => p.pair)).toEqual(['98', '89', '91', '12', '23', '31', '16', '65', '52']);
  });
});

describe('numerology engine - digit rules (numerologist rules of 6 Oct 2026)', () => {
  const codes = (input) => engine.analyzeMobile(input, book).findings.map((f) => f.code);
  const finding = (input, code) => engine.analyzeMobile(input, book).findings.find((f) => f.code === code);

  it('4 and 8 are never allowed', () => {
    expect(codes({ mobile: '7499888400' })).toContain('DIGIT_NEVER');
    expect(codes({ mobile: '9313513519' })).not.toContain('DIGIT_NEVER');
  });

  it('2 once, 7 at most twice - without a date of birth', () => {
    expect(codes({ mobile: '9312135313' })).not.toContain('DIGIT_LIMIT'); // one 2
    expect(codes({ mobile: '9312135213' })).toContain('DIGIT_LIMIT'); // two 2s
    expect(codes({ mobile: '9317135713' })).not.toContain('DIGIT_LIMIT'); // two 7s are fine
    expect(codes({ mobile: '9717135713' })).toContain('DIGIT_LIMIT'); // three 7s
  });

  it('2 and 7 are counted together with the DOB, birth number and destiny number', () => {
    // 27-11-1974: DOB has one 2 and two 7s -> mobile can take neither
    expect(codes({ mobile: '9315135132', dob: '27-11-1974' })).toContain('DIGIT_LIMIT');
    expect(codes({ mobile: '9315135137', dob: '27-11-1974' })).toContain('DIGIT_LIMIT');
    // 19-10-1970: one 7 only (BN 1, DN 1) -> one 7 allowed, two are not; 2 still allowed once
    expect(codes({ mobile: '9315135132', dob: '19-10-1970' })).not.toContain('DIGIT_LIMIT');
    expect(codes({ mobile: '9315137137', dob: '19-10-1970' })).toContain('DIGIT_LIMIT');
    expect(codes({ mobile: '9315135137', dob: '19-10-1970' })).not.toContain('DIGIT_LIMIT');
  });

  it('birth and destiny numbers use up a 2 as well (BN 2 => no 2 in the mobile)', () => {
    // 11-08-1987: BN 2, DN 8, no 2 in the date itself
    const r = finding({ mobile: '9315135132', dob: '11-08-1987' }, 'DIGIT_LIMIT');
    expect(r).toBeTruthy();
    expect(r.detail).toMatch(/already contain 2/);
  });

  it('1,3,5,6,9 may appear at most 3 times', () => {
    expect(codes({ mobile: '9313513519' })).not.toContain('REPEAT_HEAVY'); // 3 x3, 1 x3, 5 x2
    expect(codes({ mobile: '9333136919' })).toContain('REPEAT_HEAVY'); // four 3s
    expect(codes({ mobile: '9333136919', dob: '27-08-1996' })).toContain('REPEAT_HEAVY'); // no DOB exception any more
  });

  it('shows the 4+ repeat meaning from the PDF', () => {
    const f = finding({ mobile: '9333136919' }, 'REPEAT_HEAVY');
    expect(f.detail).toMatch(/weight gain/i);
    const eight = finding({ mobile: '9888813513' }, 'DIGIT_NEVER');
    expect(eight.detail).toMatch(/property loss/i);
  });

  it('zero is allowed in the first 4 digits only', () => {
    expect(codes({ mobile: '9035135135' })).not.toContain('ZERO_LAST_SIX'); // position 2
    expect(codes({ mobile: '9351351350' })).toContain('ZERO_LAST_SIX');
    expect(codes({ mobile: '9351301351' })).toContain('ZERO_LAST_SIX'); // position 6
  });

  it('zero in the first 4 digits is judged by the digit before it (10,30,50,60,90 good; 20,40,70,80 bad)', () => {
    expect(codes({ mobile: '9305135135' })).not.toContain('ZERO_PLACEMENT'); // 30
    expect(codes({ mobile: '9105135135' })).not.toContain('ZERO_PLACEMENT'); // 10
    expect(codes({ mobile: '9705135135' })).toContain('ZERO_PLACEMENT'); // 70
    expect(codes({ mobile: '9205135135' })).toContain('ZERO_PLACEMENT'); // 20
  });

  it('zeros are skipped when making pairs', () => {
    const pairs = (m) => engine.analyzeMobile({ mobile: m }, book).pairs.map((p) => p.pair);
    expect(pairs('9690115533')).toEqual(['96', '69', '91', '11', '15', '55', '53', '33']);
    expect(pairs('9300135135')).toEqual(['93', '31', '13', '35', '51', '13', '35']);
  });

  it('treats same-digit pairs with the double rules', () => {
    const r = engine.analyzeMobile({ mobile: '9311331551' }, book);
    expect(r.findings.filter((f) => f.code === 'DOUBLE_GOOD').length).toBeGreaterThan(0);
    const bad = engine.analyzeMobile({ mobile: '9344135135' }, book);
    expect(bad.findings.some((f) => f.code === 'DOUBLE_AVOID')).toBe(true);
  });
});

describe('numerology engine - green / yellow / red pairs (numerologist lists)', () => {
  const GREEN = '11 12 13 15 17 19 25 29 31 33 35 37 38 39 47 51 52 53 55 57 66 69 71 73 74 75 78 83 87 91 92 93 96 99'.split(' ');
  const RED = '14 16 18 21 22 23 24 26 27 28 32 34 41 42 43 44 45 46 48 49 54 56 58 61 62 64 65 67 68 72 76 77 79 81 82 84 85 86 88 89 94 97 98'.split(' ');
  const colourOfPair = (pair) => {
    const rule = book.pairs.get(pair);
    if (rule) return rule.data.goodOnlyInTriples ? 'conditional' : ({ excellent: 'green', good: 'green', mixed: 'yellow' }[rule.rating] || 'red');
    const dbl = book.doubles.get(pair);
    return dbl && ['excellent', 'good'].includes(dbl.rating) ? 'green' : 'red';
  };

  it('every listed pair has the colour the numerologist gave it', () => {
    GREEN.forEach((p) => expect({ p, c: colourOfPair(p) }).toEqual({ p, c: 'green' }));
    RED.forEach((p) => expect({ p, c: colourOfPair(p) }).toEqual({ p, c: 'red' }));
    ['59', '95'].forEach((p) => expect({ p, c: colourOfPair(p) }).toEqual({ p, c: 'yellow' }));
    ['36', '63'].forEach((p) => expect({ p, c: colourOfPair(p) }).toEqual({ p, c: 'conditional' }));
  });

  it('every two-digit pair of digits 1-9 is classified', () => {
    for (let a = 1; a <= 9; a += 1) {
      for (let b = 1; b <= 9; b += 1) {
        const p = `${a}${b}`;
        expect(GREEN.includes(p) || RED.includes(p) || ['59', '95', '36', '63'].includes(p)).toBe(true);
      }
    }
  });

  const colours = (mobile) => engine.analyzeMobile({ mobile }, book).pairs.map((p) => `${p.pair}:${p.colour}`);

  it('36 / 63 are green only inside 369 / 963, otherwise yellow', () => {
    expect(colours('9136935135')).toContain('36:green'); // ...1 3 6 9... contains 369
    expect(colours('9136935135')).toContain('69:green');
    expect(colours('9363135135')).toContain('36:yellow');
    expect(colours('9363135135')).toContain('63:yellow');
    expect(colours('9196351351')).toContain('63:green'); // 9 6 3 -> 963
  });

  it('95 and 59 are yellow (neutral) and no longer talk about damaging relations', () => {
    expect(colours('9515135135')).toContain('95:yellow');
    const rule = book.pairs.get('95');
    expect(rule.rating).toBe('mixed');
    expect(rule.summary).not.toMatch(/damag/i);
  });

  it('a red pair is a "must avoid" finding, yellow is informational, green is favourable', () => {
    const f = engine.analyzeMobile({ mobile: '9515135135' }, book).findings;
    expect(f.some((x) => x.code === 'PAIR_MIXED')).toBe(true);
    const red = engine.analyzeMobile({ mobile: '9315613513' }, book).findings; // contains 56
    expect(red.some((x) => x.code === 'PAIR_AVOID' && x.pairs.includes('56'))).toBe(true);
  });
});

describe('numerology engine - score bands', () => {
  it('90+ is excellent, 70-89 good, below 70 not recommended', () => {
    const best = engine.analyzeMobile({ mobile: '9690115533', dob: '13-04-1995' }, book);
    expect(best.counts.critical).toBe(0);
    expect(best.score).toBeGreaterThanOrEqual(90);
    expect(best.verdict).toBe('EXCELLENT');

    const bad = engine.analyzeMobile({ mobile: '9876543210', dob: '26-01-2002' }, book);
    expect(bad.score).toBeLessThan(70);
    expect(bad.verdict).toBe('NOT_RECOMMENDED');
  });

  it('any "must avoid" keeps the score below 70', () => {
    const r = engine.analyzeMobile({ mobile: '9313513313' }, book); // four 3s... five 3s
    expect(r.counts.critical).toBeGreaterThan(0);
    expect(r.score).toBeLessThan(70);
    expect(r.verdict).toBe('NOT_RECOMMENDED');
  });
});

describe('numerology engine - Vedic grid', () => {
  it('detects conjunctions and planes from the digits present', () => {
    // digits 3,1,9 -> plane 3-1-9 and conjunctions 3-1, 1-9
    const r = engine.analyzeMobile({ mobile: '9313913139' }, book);
    const kinds = r.grid.patterns.map((p) => `${p.kind}:${p.cells.join('-')}`);
    expect(kinds).toEqual(expect.arrayContaining(['Plane:3-1-9', 'Conjunction:3-1', 'Conjunction:1-9']));
    expect(r.grid.layout[0].map((c) => c.digit)).toEqual([3, 1, 9]);
  });

  it('lists the digits missing from the grid', () => {
    const r = engine.analyzeMobile({ mobile: '9313913139' }, book);
    expect(r.grid.missing).toEqual([2, 4, 5, 6, 7, 8]);
  });

  it('seed data has the five grid readings that remain', () => {
    const count = (t) => defaultRules.filter((r) => r.type === t).length;
    expect(count(TYPES.GRID_CONJUNCTION)).toBe(12);
    expect(count(TYPES.GRID_PLANE)).toBe(6);
    expect(count(TYPES.GRID_TRIANGLE)).toBe(4);
    expect(count(TYPES.GRID_DIAGONAL)).toBe(2);
    expect(count(TYPES.GRID_LSHAPE)).toBe(16);
  });

  it('hostile pairs and 4th aspects were removed from the grid reading', () => {
    expect(TYPES.GRID_HOSTILE).toBeUndefined();
    expect(TYPES.GRID_ASPECT).toBeUndefined();
    const r = engine.analyzeMobile({ mobile: '9313913139' }, book);
    expect(r.grid.patterns.map((p) => p.kind)).not.toContain('Hostile pair');
    expect(r.grid.patterns.map((p) => p.kind)).not.toContain('4th aspect');
  });

  it('every rule has valid ratings and unique type+key', () => {
    const seen = new Set();
    defaultRules.forEach((r) => {
      expect(['excellent', 'good', 'mixed', 'caution', 'avoid']).toContain(r.rating);
      const id = `${r.type}:${r.key}`;
      expect(seen.has(id)).toBe(false);
      seen.add(id);
    });
  });

  it('covers all 38 pair groups of the PDF (no pair left without a meaning)', () => {
    const covered = new Set(defaultRules.filter((r) => r.type === TYPES.PAIR).flatMap((r) => r.data.pairs));
    const missing = [];
    for (let a = 1; a <= 9; a += 1) for (let b = 1; b <= 9; b += 1) if (a !== b && !covered.has(`${a}${b}`)) missing.push(`${a}${b}`);
    expect(missing).toEqual([]);
  });
});

describe('numerology engine - profession, direction and PIN', () => {
  it('matches profession tokens', () => {
    const r = engine.analyzeMobile({ mobile: '9313513519', profession: 'teacher' }, book);
    expect(r.professionFit.matched).toEqual(expect.arrayContaining(['p31']));
    expect(() => engine.analyzeMobile({ mobile: '9313513519', profession: 'nope' }, book)).toThrow(/profession/);
  });

  it('gives the charging direction from the birth number', () => {
    expect(engine.analyzeMobile({ mobile: '9313513519', dob: '19-1-1986' }, book).profile.chargingDirection).toBe('North');
  });

  it('PIN: missing DOB digits and friendly total (example 19-1-1986)', () => {
    const r = engine.analyzePin({ pin: '1356', dob: '19-1-1986' }, book);
    expect(r.profile.missingDobDigits).toEqual([2, 3, 4, 5, 7]);
    expect(r.total.total).toBe(6);
    expect(r.verdict).toBe('RECOMMENDED');
    const bad = engine.analyzePin({ pin: '1118', dob: '19-1-1986' }, book); // total 2 -> unlucky/enemy
    expect(bad.verdict).toBe('NOT_RECOMMENDED');
    expect(() => engine.analyzePin({ pin: '12', dob: '19-1-1986' }, book)).toThrow();
    expect(() => engine.analyzePin({ pin: '1356' }, book)).toThrow(/Date of birth/);
  });
});

describe('numerology engine - input validation', () => {
  it('normalises +91 / 0 prefixes and spaces, rejects junk', () => {
    expect(engine.normalizeMobile('+91 98765-43210')).toBe('9876543210');
    expect(engine.normalizeMobile('09876543210')).toBe('9876543210');
    expect(() => engine.normalizeMobile('12345')).toThrow(/10-digit/);
    expect(() => engine.normalizeMobile('1234567890')).toThrow(/start with/);
    expect(() => engine.normalizeMobile('98765abcde')).toThrow(/digits only/);
  });

  it('is deterministic', () => {
    const a = engine.analyzeMobile({ mobile: '9313513519', dob: '19-1-1986' }, book);
    const b = engine.analyzeMobile({ mobile: '9313513519', dob: '19-1-1986' }, book);
    expect(a).toEqual(b);
  });
});

describe('numerology API', () => {
  beforeEach(() => {
    mockModels.MobileNumerologyRule.findMany = jest.fn(async () => []);
    mockModels.MobileNumerologyReport.create = jest.fn(async ({ data }) => ({ id: 'r1', ...data }));
  });

  it('is closed to anonymous callers', async () => {
    await request(app).post('/api/v1/numerology/mobile/analyze').send({ mobile: '9876543210' }).expect(401);
    await request(app).post('/api/v1/numerology/pin/analyze').send({ pin: '1356' }).expect(401);
    await request(app).get('/api/v1/numerology/options').expect(401);
  });

  it('analyses a number for a signed-in user and stores the report against them', async () => {
    const res = await request(app)
      .post('/api/v1/numerology/mobile/analyze')
      .set('Authorization', `Bearer ${userToken()}`)
      .send({ mobile: '9313513519', dob: '19-01-1986' })
      .expect(200);
    expect(res.body.data.reportId).toBe('r1');
    expect(res.body.data.total.compound).toBe(9 + 3 + 1 + 3 + 5 + 1 + 3 + 5 + 1 + 9);
    const saved = mockModels.MobileNumerologyReport.create.mock.calls[0][0].data;
    expect(saved.userId).toBe('USER-1');
    expect(saved.mobile).toBe('9313513519');
    expect(saved.dob).toBe('1986-01-19');
  });

  it('still returns the result if saving the report fails', async () => {
    mockModels.MobileNumerologyReport.create = jest.fn(async () => {
      throw new Error('db down');
    });
    const res = await request(app)
      .post('/api/v1/numerology/mobile/analyze')
      .set('Authorization', `Bearer ${userToken()}`)
      .send({ mobile: '9313513519' })
      .expect(200);
    expect(res.body.data.reportId).toBeNull();
  });

  it('rejects bad input with 400', async () => {
    const auth = { Authorization: `Bearer ${userToken()}` };
    await request(app).post('/api/v1/numerology/mobile/analyze').set(auth).send({ mobile: '123' }).expect(400);
    await request(app).post('/api/v1/numerology/mobile/analyze').set(auth).send({ mobile: '9313513519', dob: '31-02-1990' }).expect(400);
    expect(mockModels.MobileNumerologyReport.create).not.toHaveBeenCalled();
  });

  it('never stores a PIN', async () => {
    const res = await request(app)
      .post('/api/v1/numerology/pin/analyze')
      .set('Authorization', `Bearer ${userToken()}`)
      .send({ pin: '1356', dob: '19-01-1986' })
      .expect(200);
    expect(res.body.data.verdict).toBe('RECOMMENDED');
    expect(JSON.stringify(res.body)).not.toContain('1356');
    expect(mockModels.MobileNumerologyReport.create).not.toHaveBeenCalled();
  });

  it('keeps the rule editor admin-only', async () => {
    await request(app).get('/api/v1/numerology/admin/rules').set('Authorization', `Bearer ${userToken('USER')}`).expect(403);
    await request(app).get('/api/v1/numerology/admin/reports').set('Authorization', `Bearer ${userToken('USER')}`).expect(403);
  });

  it('validates an admin rule before saving it', async () => {
    const auth = { Authorization: `Bearer ${userToken('ADMIN')}` };
    mockModels.MobileNumerologyRule.findUnique = jest.fn(async () => null);
    mockModels.MobileNumerologyRule.create = jest.fn(async ({ data }) => ({ id: 'x', ...data }));
    const post = (body) => request(app).post('/api/v1/numerology/admin/rules').set(auth).send(body);

    await post({ type: 'NOPE', key: '1', title: 't', rating: 'good', summary: 's' }).expect(400);
    await post({ type: 'PAIR', key: '13-31', title: 't', rating: 'great', summary: 's' }).expect(400);
    await post({ type: 'PAIR', key: '13-31', title: 't', rating: 'good', summary: 's', data: { pairs: ['11'] } }).expect(400);
    await post({ type: 'GRID_PLANE', key: '3-1', title: 't', rating: 'good', summary: 's', data: { cells: [3, 1] } }).expect(400);
    expect(mockModels.MobileNumerologyRule.create).not.toHaveBeenCalled();

    await post({ type: 'PAIR', key: '13-31', title: 'Good advisor', rating: 'excellent', summary: 's', data: { pairs: ['13', '31'] } }).expect(201);
    expect(mockModels.MobileNumerologyRule.create).toHaveBeenCalledTimes(1);
  });
});
