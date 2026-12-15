const request = require('supertest');
const app = require('../server');
const { signAccessToken } = require('../src/utils/jwt');
const mockModels = require('./helpers/mockModels');
const engine = require('../src/services/rudraksha/engine');
const moon = require('../src/services/rudraksha/moon');
const { NUMBERS, FRIENDSHIP, RASHIS, CONCERNS } = require('../src/services/rudraksha/data');
const { parseDob } = require('../src/services/mobileNumerology/engine');

const userToken = (role = 'USER') => {
  const user = { id: `${role}-1`, email: `${role}@example.com`, name: role, phone: null, role };
  mockModels.User.findUnique = async ({ where }) => (where.id === user.id ? user : null);
  return signAccessToken(user);
};

const NOW = new Date('2026-10-16T00:00:00Z');
const calc = (input) => engine.calculate(input, NOW);
const sorted = (a) => [...a].sort((x, y) => x - y);

describe('rudraksha data - matches the three charts', () => {
  it('chart 1: number -> planet -> rudraksha', () => {
    const chart = {
      1: ['SUN', [1, 12]],
      2: ['MOON', [2]],
      3: ['JUPITER', [5]],
      4: ['RAHU', [8]],
      5: ['MERCURY', [4]],
      6: ['VENUS', [6, 13]],
      7: ['KETU', [9]],
      8: ['SATURN', [7, 14]],
      9: ['MARS', [3]]
    };
    Object.entries(chart).forEach(([n, [planet, mukhi]]) => {
      expect(NUMBERS[n].planet).toBe(planet);
      expect(NUMBERS[n].mukhi).toEqual(mukhi);
    });
  });

  it('chart 2: every rashi gets its lord and the lord\'s rudraksha', () => {
    const chart = [
      ['mesh', 'MARS', [3]],
      ['vrishabh', 'VENUS', [6, 13]],
      ['mithun', 'MERCURY', [4]],
      ['kark', 'MOON', [2]],
      ['singh', 'SUN', [1, 12]],
      ['kanya', 'MERCURY', [4]],
      ['tula', 'VENUS', [6, 13]],
      ['vrishchik', 'MARS', [3]],
      ['dhanu', 'JUPITER', [5]],
      ['makar', 'SATURN', [7, 14]],
      ['kumbh', 'SATURN', [7, 14]],
      ['meen', 'JUPITER', [5]]
    ];
    expect(RASHIS).toHaveLength(12);
    chart.forEach(([key, lord, mukhi], i) => {
      const sign = engine.signView(i);
      expect([sign.key, sign.lord.key, sign.mukhi]).toEqual([key, lord, mukhi]);
    });
  });

  it('chart 3: every goal gets its rudraksha, in the chart\'s order', () => {
    const chart = {
      career: [12, 3],
      business: [7, 8],
      wealth: [7, 13],
      marriage: [2, 6],
      education: [4, 5],
      courage: [3, 9],
      peace: [5, 2],
      intuition: [14],
      obstacles: [8, 14],
      spiritual: [5, 11],
      family: [2],
      focus: [4, 5]
    };
    expect(CONCERNS).toHaveLength(12);
    CONCERNS.forEach((c) => expect(c.mukhi).toEqual(chart[c.key]));
  });

  it('every goal and rashi has an English and a Hindi name', () => {
    [...CONCERNS, ...RASHIS].forEach((x) => {
      expect(x.en).toBeTruthy();
      expect(x.hi).toBeTruthy();
    });
  });
});

describe('rudraksha friendship table', () => {
  it('each number lists every OTHER number exactly once', () => {
    for (let n = 1; n <= 9; n += 1) {
      const row = FRIENDSHIP[n];
      const all = [...row.friends, ...row.neutral, ...row.enemies];
      expect(sorted(all)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].filter((x) => x !== n));
    }
  });

  it('follows the documented planetary convention', () => {
    const planetNo = (p) => Number(Object.keys(NUMBERS).find((n) => NUMBERS[n].planet === p));
    const [SUN, MOON, JUP, RAHU, MER, VEN, KETU, SAT, MARS] = ['SUN', 'MOON', 'JUPITER', 'RAHU', 'MERCURY', 'VENUS', 'KETU', 'SATURN', 'MARS'].map(planetNo);
    // classical Parashari friendships
    expect(sorted(FRIENDSHIP[SUN].friends)).toEqual(sorted([MOON, MARS, JUP]));
    expect(FRIENDSHIP[MOON].friends).toEqual(expect.arrayContaining([SUN, MER]));
    expect(FRIENDSHIP[MARS].enemies).toContain(MER);
    expect(FRIENDSHIP[JUP].enemies).toEqual(expect.arrayContaining([MER, VEN]));
    expect(FRIENDSHIP[SAT].enemies).toEqual(expect.arrayContaining([SUN, MOON, MARS]));
    // the relation is read from each number's own side, so it is not always mutual
    expect(FRIENDSHIP[MOON].friends).toContain(MER);
    expect(FRIENDSHIP[MER].enemies).toContain(MOON);
    // Rahu / Ketu convention
    expect(FRIENDSHIP[RAHU].enemies).toEqual(expect.arrayContaining([SUN, MOON, MARS]));
    expect(FRIENDSHIP[RAHU].friends).toEqual(expect.arrayContaining([MER, VEN, SAT]));
    expect(FRIENDSHIP[KETU].friends).toEqual(expect.arrayContaining([MARS, VEN, SAT]));
    expect(FRIENDSHIP[KETU].enemies).toEqual(expect.arrayContaining([SUN, MOON]));
  });
});

describe('rudraksha engine - Mulank and Bhagyank', () => {
  // [dob, mulank, bhagyank] - the same worked examples the mobile engine is tested with
  it.each([
    ['05-08-1988', 5, 3],
    ['17-7-1981', 8, 7],
    ['31-12-1972', 4, 8],
    ['26/06/1974', 8, 8],
    ['19-10-1970', 1, 1],
    ['26/01/1990', 8, 1]
  ])('%s -> Mulank %i, Bhagyank %i', (dob, mulank, bhagyank) => {
    const r = calc({ name: 'Asha Rao', dob });
    expect([r.profile.mulank, r.profile.bhagyank]).toEqual([mulank, bhagyank]);
    expect(r.profile.mulankPlanet.key).toBe(NUMBERS[mulank].planet);
    expect(r.profile.bhagyankPlanet.key).toBe(NUMBERS[bhagyank].planet);
  });

  it('reads a day of 10/20/30 as Mulank 1/2/3 and a two-digit year like the mobile checker', () => {
    expect(calc({ name: 'Asha', dob: '10/04/1985' }).profile.mulank).toBe(1);
    expect(calc({ name: 'Asha', dob: '20/04/1985' }).profile.mulank).toBe(2);
    expect(calc({ name: 'Asha', dob: '30/04/1985' }).profile.mulank).toBe(3);
    expect(calc({ name: 'Asha', dob: '26/01/02' }).input.dob).toBe('2002-01-26');
  });
});

describe('rudraksha engine - common friendly numbers', () => {
  it('Mulank 3 + Bhagyank 3: its own number first, then the friends it shares', () => {
    const r = engine.pickNumbers(3, 3);
    expect(r).toEqual({ mode: 'common', numbers: [3, 1, 2, 9] });
  });

  it('Mulank 1 + Bhagyank 2 share only 1 and 2 (Mulank first)', () => {
    expect(engine.pickNumbers(1, 2)).toEqual({ mode: 'common', numbers: [1, 2] });
  });

  it('suggestions are the intersection of both friendly sets, and always include no enemy', () => {
    for (let m = 1; m <= 9; m += 1) {
      for (let b = 1; b <= 9; b += 1) {
        const { mode, numbers } = engine.pickNumbers(m, b);
        expect(numbers.length).toBeGreaterThan(0);
        numbers.forEach((c) => {
          expect(c).toBeGreaterThanOrEqual(1);
          expect(c).toBeLessThanOrEqual(9);
        });
        if (mode === 'common') {
          const common = engine.friendlyNumbers(m).filter((c) => engine.friendlyNumbers(b).includes(c));
          expect(sorted(numbers)).toEqual(sorted(common));
        } else {
          // widened net: nobody on the list is an enemy of either number
          numbers.forEach((c) => {
            expect(engine.relation(m, c)).not.toBe('enemy');
            expect(engine.relation(b, c)).not.toBe('enemy');
          });
        }
      }
    }
  });

  it('widens to numbers neither dislikes when the two have nothing in common (Saturn Mulank, Sun Bhagyank)', () => {
    // 26/01/1990 -> Mulank 8, Bhagyank 1: no shared friend, so Jupiter (3) and Mercury (5)
    const r = calc({ name: 'Asha Rao', dob: '26/01/1990' });
    expect(r.friendly.mode).toBe('balanced');
    expect(r.friendly.common).toEqual([]);
    expect(r.byNumber.map((n) => n.number)).toEqual([3, 5]);
    expect(r.byNumber.map((n) => n.rudraksha.map((x) => x.mukhi))).toEqual([[5], [4]]);
  });

  it('maps a number with two mukhis to both, as the chart does (1 -> 1 / 12 mukhi)', () => {
    const r = calc({ name: 'Asha Rao', dob: '19-10-1970' }); // Mulank 1, Bhagyank 1
    const one = r.byNumber.find((n) => n.number === 1);
    expect(one.rudraksha.map((x) => x.mukhi)).toEqual([1, 12]);
    expect(one.reason).toBe('Sun (1): it is your own Mulank and Bhagyank 1.');
  });

  it('explains each number from the Mulank/Bhagyank side', () => {
    const r = calc({ name: 'Asha Rao', dob: '26/01/1990' });
    expect(r.byNumber[0].reason).toBe('Jupiter (3): your Mulank 8 (Saturn) is neutral to it; your Bhagyank 1 (Sun) is friendly to it.');
  });
});

describe('rudraksha engine - goal and top picks', () => {
  it('returns the chart\'s rudraksha for the chosen goal', () => {
    const r = calc({ name: 'Asha Rao', dob: '26/01/1990', concern: 'marriage' });
    expect(r.byGoal.rudraksha.map((x) => x.mukhi)).toEqual([2, 6]);
    expect(r.byGoal.titleHi).toBe('विवाह और रिश्तों में सामंजस्य');
  });

  it('has no goal section when none is chosen', () => {
    expect(calc({ name: 'Asha Rao', dob: '26/01/1990' }).byGoal).toBeNull();
  });

  it('ranks a mukhi that the numbers and the goal agree on above one a single layer suggests', () => {
    // numbers -> 5 mukhi, 4 mukhi; goal "education" -> 4, 5
    const r = calc({ name: 'Asha Rao', dob: '26/01/1990', concern: 'education' });
    expect(r.topPicks.slice(0, 2).map((p) => [p.mukhi, p.strength])).toEqual([
      [5, 2],
      [4, 2]
    ]);
    expect(r.topPicks[0].matches.map((m) => m.layer)).toEqual(['numbers', 'goal']);
  });

  it('keeps the numbers first when the goal adds something different', () => {
    const r = calc({ name: 'Asha Rao', dob: '26/01/1990', concern: 'career' });
    expect(r.topPicks.map((p) => p.mukhi)).toEqual([5, 4, 12]);
  });

  it('adds the Moon sign as a third voter and shows the planet for each mukhi', () => {
    // Moon in Capricorn at 14:30 IST -> Saturn -> 7 / 14 mukhi; goal "business" -> 7, 8
    const r = calc({ name: 'Asha Rao', dob: '26/01/1990', timeOfBirth: '14:30', concern: 'business' });
    expect(r.rashi.sign.key).toBe('makar');
    const seven = r.topPicks.find((p) => p.mukhi === 7);
    expect(seven.strength).toBe(2);
    expect(seven.matches.map((m) => m.layer)).toEqual(['goal', 'rashi']);
    expect(seven.planet.key).toBe('SATURN');
    expect(r.topPicks[0].mukhi).toBe(7); // the only mukhi two layers agree on
    expect(r.topPicks).toHaveLength(3);
  });

  it('never suggests more than three top picks and never repeats a mukhi', () => {
    const r = calc({ name: 'Asha Rao', dob: '19-10-1970', timeOfBirth: '08:00', concern: 'wealth' });
    const mukhis = r.topPicks.map((p) => p.mukhi);
    expect(mukhis.length).toBeLessThanOrEqual(3);
    expect(new Set(mukhis).size).toBe(mukhis.length);
  });

  it('is deterministic', () => {
    const input = { name: 'Asha Rao', dob: '26/01/1990', timeOfBirth: '14:30', placeOfBirth: 'Delhi', concern: 'career' };
    expect(calc(input)).toEqual(calc(input));
  });
});

describe('rudraksha engine - input validation', () => {
  const bad = (input, pattern) => expect(() => calc({ name: 'Asha Rao', dob: '26/01/1990', ...input })).toThrow(pattern);

  it('needs a sensible name', () => {
    bad({ name: '' }, /name/i);
    bad({ name: '   ' }, /name/i);
    bad({ name: 'A' }, /between 2 and 100/);
    bad({ name: 'x'.repeat(101) }, /between 2 and 100/);
    bad({ name: '<script>alert(1)</script>' }, /letters/);
    bad({ name: '1234' }, /letters/);
  });

  it('accepts Hindi and other unicode names and tidies spaces', () => {
    expect(calc({ name: 'सुरेश  कुमार', dob: '26/01/1990' }).input.name).toBe('सुरेश कुमार');
    expect(calc({ name: "  Mary-Anne  O'Neil ", dob: '26/01/1990' }).input.name).toBe("Mary-Anne O'Neil");
  });

  it('needs a real, past date of birth', () => {
    expect(() => calc({ name: 'Asha Rao' })).toThrow(/date of birth/i);
    bad({ dob: '31-02-1990' }, /real calendar date/);
    bad({ dob: '01/01/2030' }, /1900 and today/);
    bad({ dob: 'nonsense' }, /DD\/MM/);
  });

  it('checks the time of birth', () => {
    expect(calc({ name: 'Asha', dob: '26/01/1990', timeOfBirth: '6:45' }).input.timeOfBirth).toBe('06:45');
    bad({ timeOfBirth: '25:00' }, /HH:MM/);
    bad({ timeOfBirth: '12:60' }, /HH:MM/);
    bad({ timeOfBirth: 'noon' }, /HH:MM/);
    expect(calc({ name: 'Asha', dob: '26/01/1990', timeOfBirth: '' }).input.timeOfBirth).toBeNull();
  });

  it('checks the place and the goal', () => {
    bad({ placeOfBirth: 'x'.repeat(151) }, /150/);
    bad({ concern: 'lottery' }, /Goal must be one of/);
    const r = calc({ name: 'Asha', dob: '26/01/1990', placeOfBirth: '  Jaipur,\nRajasthan ' });
    expect(r.input.placeOfBirth).toBe('Jaipur, Rajasthan');
    expect(calc({ name: 'Asha', dob: '26/01/1990', placeOfBirth: '   ' }).input.placeOfBirth).toBeNull();
  });
});

// Fixtures below were produced with the Swiss Ephemeris (sidereal, Lahiri), not with this code.
describe('moon sign - agrees with the Swiss Ephemeris', () => {
  it('sidereal longitude within 0.03 deg on 24 dates spread over 1900-2026', () => {
    const samples = [
      ['1968-02-11T00:27:00Z', 78.0422], ['1995-10-11T11:14:00Z', 26.5702], ['2006-03-26T12:31:00Z', 301.0828],
      ['1954-06-20T13:39:00Z', 293.9147], ['1928-12-15T02:34:00Z', 271.5794], ['1975-03-17T05:44:00Z', 19.7562],
      ['1932-11-26T04:27:00Z', 194.4864], ['1962-03-29T11:34:00Z', 258.8124], ['1998-10-28T22:29:00Z', 286.8417],
      ['1927-10-21T12:00:00Z', 138.9396], ['1943-04-23T00:52:00Z', 222.1942], ['2006-01-28T02:31:00Z', 263.1535],
      ['1980-07-06T17:04:00Z', 9.704], ['1956-09-23T01:19:00Z', 11.2583], ['1952-10-26T08:44:00Z', 282.2167],
      ['1985-01-16T07:09:00Z', 212.5231], ['1989-11-02T12:16:00Z', 238.8825], ['1915-07-06T09:22:00Z', 14.4812],
      ['1948-09-06T10:13:00Z', 181.8695], ['1985-05-15T00:47:00Z', 337.5195], ['1963-04-29T15:46:00Z', 93.5661],
      ['2009-01-01T09:33:00Z', 310.6715], ['1921-09-12T02:58:00Z', 269.2842], ['2022-05-27T04:01:00Z', 4.6135]
    ];
    samples.forEach(([iso, expected]) => {
      const got = moon.moonSiderealLongitude(new Date(iso));
      const diff = Math.abs(((got - expected + 540) % 360) - 180);
      expect(diff).toBeLessThan(0.03);
    });
  });

  it('Lahiri ayanamsa is 23.857 deg at J2000 and about 24.19 deg in 2024', () => {
    expect(moon.lahiriAyanamsa(new Date('2000-01-01T12:00:00Z'))).toBeCloseTo(23.857, 2);
    expect(moon.lahiriAyanamsa(new Date('2024-01-01T00:00:00Z'))).toBeCloseTo(24.192, 2);
  });

  it.each([
    ['26/01/1990', '14:30', 'makar', 7.15],
    ['15/08/1947', '00:00', 'kark', 3.98], // India's independence chart: Moon in Cancer
    ['05/08/1988', '06:15', 'mesh', 22.46],
    ['31/12/1999', '23:59', 'tula', 10.65],
    ['01/01/2000', '12:00', 'tula', 16.71],
    ['12/03/1975', '18:45', 'kumbh', 23.03],
    ['26/01/2002', '09:05', 'mithun', 4.56]
  ])('%s %s IST -> %s %f deg', (dob, time, key, degree) => {
    const m = engine.moonSign(parseDob(dob, NOW), time);
    expect(m.status).toBe('exact');
    expect(m.sign.key).toBe(key);
    expect(Math.abs(m.degree - degree)).toBeLessThan(0.05);
  });

  it('tells the user when the Moon changes sign on their birth date, and at what time', () => {
    const cases = [
      ['03/01/1990', 'kumbh', 'meen', '05:32'],
      ['11/01/1990', 'mithun', 'kark', '15:38'],
      ['03/02/1990', 'mesh', 'vrishabh', '17:03']
    ];
    cases.forEach(([dob, from, to, at]) => {
      const m = engine.moonSign(parseDob(dob, NOW), null);
      expect(m.status).toBe('ambiguous');
      expect(m.sign).toBeNull();
      expect(m.candidates.map((c) => c.key)).toEqual([from, to]);
      const [h, mi] = m.changeAt.split(':').map(Number);
      const [eh, em] = at.split(':').map(Number);
      expect(Math.abs(h * 60 + mi - (eh * 60 + em))).toBeLessThanOrEqual(2);
    });
  });

  it('gives the sign without a time when the Moon stays in one sign all day', () => {
    ['19/01/1990', '27/01/1990', '11/02/1990'].forEach((dob, i) => {
      const m = engine.moonSign(parseDob(dob, NOW), null);
      expect(m.status).toBe('dateOnly');
      expect(m.sign.key).toBe(['tula', 'makar', 'singh'][i]);
    });
  });

  it('a time before / after the change picks the right side', () => {
    const dob = parseDob('11/01/1990', NOW); // Moon moves Mithun -> Kark at ~15:38 IST
    expect(engine.moonSign(dob, '10:00').sign.key).toBe('mithun');
    expect(engine.moonSign(dob, '20:00').sign.key).toBe('kark');
  });

  it('warns when the time of birth is close to a sign boundary', () => {
    const dob = parseDob('11/01/1990', NOW);
    const near = engine.moonSign(dob, '15:30');
    expect(near.nearBoundary).toBe(true);
    expect(near.neighbour).not.toBeNull();
    expect(engine.moonSign(dob, '10:00').nearBoundary).toBe(false);
  });

  it('only gives the rashi layer when the sign is certain', () => {
    const certain = calc({ name: 'Asha', dob: '19/01/1990' });
    expect(certain.rashi.status).toBe('dateOnly');
    expect(certain.byRashi.rudraksha.map((x) => x.mukhi)).toEqual([6, 13]); // Tula -> Venus

    const unsure = calc({ name: 'Asha', dob: '11/01/1990' });
    expect(unsure.rashi.status).toBe('ambiguous');
    expect(unsure.byRashi).toBeNull();
    expect(unsure.topPicks.every((p) => p.matches.every((m) => m.layer !== 'rashi'))).toBe(true);
  });
});

describe('rudraksha API', () => {
  beforeEach(() => {
    mockModels.RudrakshaReport.create = jest.fn(async ({ data }) => ({ id: 'r1', ...data }));
  });

  it('serves the goals list publicly', async () => {
    const res = await request(app).get('/api/v1/rudraksha/options').expect(200);
    expect(res.body.data.concerns).toHaveLength(12);
    expect(res.body.data.concerns[0]).toEqual({ key: 'career', title: 'Career, leadership & confidence', titleHi: 'करियर, नेतृत्व और आत्मविश्वास' });
  });

  it('is closed to anonymous callers', async () => {
    await request(app).post('/api/v1/rudraksha/calculate').send({ name: 'Asha Rao', dob: '26/01/1990' }).expect(401);
    await request(app).get('/api/v1/rudraksha/reports').expect(401);
  });

  it('calculates for a signed-in user and stores the report against them', async () => {
    const res = await request(app)
      .post('/api/v1/rudraksha/calculate')
      .set('Authorization', `Bearer ${userToken()}`)
      .send({ name: 'Asha Rao', dob: '26/01/1990', timeOfBirth: '14:30', placeOfBirth: 'Delhi', concern: 'career' })
      .expect(200);
    expect(res.body.data.reportId).toBe('r1');
    expect(res.body.data.profile.mulank).toBe(8);
    expect(res.body.data.topPicks.map((p) => p.mukhi)).toEqual([5, 4, 12]);

    const saved = mockModels.RudrakshaReport.create.mock.calls[0][0].data;
    expect(saved).toMatchObject({
      userId: 'USER-1',
      name: 'Asha Rao',
      dob: '1990-01-26',
      timeOfBirth: '14:30',
      placeOfBirth: 'Delhi',
      concern: 'career',
      mulank: 8,
      bhagyank: 1,
      rashi: 'makar',
      picks: '5,4,12'
    });
  });

  it('still returns the result if saving the report fails', async () => {
    mockModels.RudrakshaReport.create = jest.fn(async () => {
      throw new Error('db down');
    });
    const res = await request(app)
      .post('/api/v1/rudraksha/calculate')
      .set('Authorization', `Bearer ${userToken()}`)
      .send({ name: 'Asha Rao', dob: '26/01/1990' })
      .expect(200);
    expect(res.body.data.reportId).toBeNull();
    expect(res.body.data.topPicks.length).toBeGreaterThan(0);
  });

  it('rejects bad input with 400 and saves nothing', async () => {
    const auth = { Authorization: `Bearer ${userToken()}` };
    const post = (body) => request(app).post('/api/v1/rudraksha/calculate').set(auth).send(body);
    await post({ dob: '26/01/1990' }).expect(400);
    await post({ name: 'Asha Rao' }).expect(400);
    await post({ name: 'Asha Rao', dob: '31-02-1990' }).expect(400);
    await post({ name: 'Asha Rao', dob: '26/01/1990', timeOfBirth: '99:99' }).expect(400);
    await post({ name: 'Asha Rao', dob: '26/01/1990', concern: 'nope' }).expect(400);
    await request(app).post('/api/v1/rudraksha/calculate').set(auth).send().expect(400);
    expect(mockModels.RudrakshaReport.create).not.toHaveBeenCalled();
  });

  it('lists only the signed-in user\'s own reports', async () => {
    mockModels.RudrakshaReport.findMany = jest.fn(async () => []);
    await request(app).get('/api/v1/rudraksha/reports').set('Authorization', `Bearer ${userToken()}`).expect(200);
    expect(mockModels.RudrakshaReport.findMany.mock.calls[0][0].where).toEqual({ userId: 'USER-1' });

    mockModels.RudrakshaReport.findFirst = jest.fn(async () => null);
    await request(app).get('/api/v1/rudraksha/reports/abc').set('Authorization', `Bearer ${userToken()}`).expect(404);
    expect(mockModels.RudrakshaReport.findFirst.mock.calls[0][0].where).toEqual({ id: 'abc', userId: 'USER-1' });
  });

  it('keeps the lead log admin-only', async () => {
    await request(app).get('/api/v1/rudraksha/admin/reports').set('Authorization', `Bearer ${userToken('USER')}`).expect(403);

    mockModels.RudrakshaReport.findMany = jest.fn(async () => []);
    mockModels.RudrakshaReport.count = jest.fn(async () => 0);
    const res = await request(app).get('/api/v1/rudraksha/admin/reports?q=asha').set('Authorization', `Bearer ${userToken('ADMIN')}`).expect(200);
    expect(res.body.data).toEqual({ items: [], total: 0, page: 1, limit: 25 });
    expect(mockModels.RudrakshaReport.findMany.mock.calls[0][0].where).toEqual({ name: { contains: 'asha' } });
  });
});
