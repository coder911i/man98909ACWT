/**
 * Rudraksha calculator engine. Pure and deterministic: no DB, no randomness, no
 * clock beyond validating the birth date.
 *
 * Method
 *  1. Mulank  = day of birth reduced to one digit.
 *     Bhagyank = every digit of the full date of birth, reduced to one digit.
 *  2. Each number has a ruling planet (chart 1) and a set of friendly numbers
 *     (itself plus its planet's friends, see data.js).
 *  3. The numbers friendly to BOTH Mulank and Bhagyank are the suggestion; each
 *     maps to its rudraksha through chart 1. When the two have nothing in
 *     common the net is widened (see pickNumbers) so there is always an answer.
 *  4. Optional layers: the stated goal (chart 3) and the Moon sign (chart 2),
 *     the latter only when it is certain for the details given.
 *  5. "Top picks" is a plain vote: a mukhi that several layers agree on ranks
 *     above one that only a single layer suggests.
 */

const { parseDob, birthNumbers, NumerologyInputError } = require('../mobileNumerology/engine');
const { PLANETS, NUMBERS, FRIENDSHIP, RASHIS, CONCERNS } = require('./data');
const { moonSiderealLongitude, signIndexOf, istToDate, findSignChange } = require('./moon');

const DISCLAIMER =
  'These suggestions follow traditional Vedic numerology and astrology beliefs. They are not a prediction, a guarantee of any result, or medical, legal or financial advice. For a personalised reading, please consult our astrologer.';

const TOP_PICKS = 3;
const BOUNDARY_DEGREES = 0.5; // about an hour of the Moon's travel

const LAYER_NUMBERS = 'numbers';
const LAYER_GOAL = 'goal';
const LAYER_RASHI = 'rashi';

// ------------------------------------------------------------------ helpers
const planetView = (key) => ({ key, en: PLANETS[key].en, hi: PLANETS[key].hi });
const mukhiView = (n) => ({ mukhi: n, label: `${n} Mukhi`, labelHi: `${n} मुखी` });

// mukhi -> the planet charts 1/2 tie it to (11 mukhi has none)
const PLANET_OF_MUKHI = new Map();
Object.values(NUMBERS).forEach((n) => n.mukhi.forEach((m) => PLANET_OF_MUKHI.set(m, n.planet)));
const mukhiWithPlanet = (n) => ({ ...mukhiView(n), planet: PLANET_OF_MUKHI.has(n) ? planetView(PLANET_OF_MUKHI.get(n)) : null });

const CONCERN_BY_KEY = new Map(CONCERNS.map((c) => [c.key, c]));

// --------------------------------------------------------------------- input
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M}\s.'-]*$/u;

const cleanName = (raw) => {
  const name = String(raw ?? '').replace(/\s+/g, ' ').trim();
  if (!name) throw new NumerologyInputError('Please enter your name');
  if (name.length < 2 || name.length > 100) throw new NumerologyInputError('Name must be between 2 and 100 characters');
  if (!NAME_PATTERN.test(name)) throw new NumerologyInputError('Name can only contain letters, spaces, dots, hyphens and apostrophes');
  return name;
};

const cleanTime = (raw) => {
  if (raw === undefined || raw === null || raw === '') return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(raw).trim());
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) {
    throw new NumerologyInputError('Time of birth must be 24-hour HH:MM, for example 06:45 or 18:30');
  }
  return `${m[1].padStart(2, '0')}:${m[2]}`;
};

const cleanPlace = (raw) => {
  if (raw === undefined || raw === null || raw === '') return null;
  // eslint-disable-next-line no-control-regex
  const place = String(raw).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!place) return null;
  if (place.length > 150) throw new NumerologyInputError('Place of birth must be 150 characters or fewer');
  return place;
};

const cleanConcern = (raw) => {
  if (raw === undefined || raw === null || raw === '') return null;
  const key = String(raw).trim();
  if (!CONCERN_BY_KEY.has(key)) {
    throw new NumerologyInputError(`Goal must be one of: ${CONCERNS.map((c) => c.key).join(', ')}`);
  }
  return key;
};

// ---------------------------------------------------- friendship and numbers
/** How number `from` regards number `to`: self | friend | neutral | enemy. */
const relation = (from, to) => {
  if (from === to) return 'self';
  const row = FRIENDSHIP[from];
  if (row.friends.includes(to)) return 'friend';
  if (row.enemies.includes(to)) return 'enemy';
  return 'neutral';
};

const REL_SCORE = { self: 3, friend: 2, neutral: 1, enemy: 0 };
const isFriendly = (rel) => rel === 'self' || rel === 'friend';

/** The number itself plus everything its planet counts as a friend. */
const friendlyNumbers = (n) => [n, ...FRIENDSHIP[n].friends].sort((a, b) => a - b);

/**
 * The numbers to suggest rudraksha for.
 *  common   - friendly to both Mulank and Bhagyank (the normal case)
 *  balanced - none in common; numbers that neither dislikes and at least one likes
 *  own      - Mulank and Bhagyank clash completely; fall back to each one's own
 */
const pickNumbers = (mulank, bhagyank) => {
  const all = Object.keys(NUMBERS).map(Number);
  const rel = (c) => [relation(mulank, c), relation(bhagyank, c)];

  let mode = 'common';
  let picked = all.filter((c) => rel(c).every(isFriendly));

  if (!picked.length) {
    mode = 'balanced';
    picked = all.filter((c) => {
      const r = rel(c);
      return !r.includes('enemy') && r.some(isFriendly);
    });
  }
  if (!picked.length) {
    mode = 'own';
    picked = [...new Set([mulank, bhagyank])];
  }

  const score = (c) => rel(c).reduce((s, r) => s + REL_SCORE[r], 0);
  picked.sort(
    (a, b) =>
      score(b) - score(a) || Number(b === mulank) - Number(a === mulank) || Number(b === bhagyank) - Number(a === bhagyank) || a - b
  );
  return { mode, numbers: picked };
};

/** Why number `c` was suggested, reading the relation from the Mulank's / Bhagyank's side. */
const numberReason = (c, rm, rb, mulank, bhagyank) => {
  const clause = (label, own, rel) => {
    if (rel === 'self') return `it is your own ${label} ${own}`;
    const planet = planetView(NUMBERS[own].planet).en;
    return `your ${label} ${own} (${planet}) is ${rel === 'friend' ? 'friendly' : 'neutral'} to it`;
  };
  const target = `${planetView(NUMBERS[c].planet).en} (${c})`;
  if (mulank === bhagyank) return `${target}: ${clause('Mulank and Bhagyank', mulank, rm)}.`;
  return `${target}: ${clause('Mulank', mulank, rm)}; ${clause('Bhagyank', bhagyank, rb)}.`;
};

// ----------------------------------------------------------------- moon sign
const signView = (index) => {
  const r = RASHIS[index];
  const mukhi = NUMBERS[Object.keys(NUMBERS).find((n) => NUMBERS[n].planet === r.lord)].mukhi;
  return { key: r.key, en: r.en, hi: r.hi, lord: planetView(r.lord), mukhi };
};

/**
 * The Moon sign (Janma Rashi, sidereal/Lahiri) for the details given.
 *  exact     - time of birth given: the sign at that moment
 *  dateOnly  - no time, but the Moon stays in one sign all day: certain anyway
 *  ambiguous - no time and the Moon changes sign that day: says when, asks for the time
 */
const moonSign = (dob, timeOfBirth) => {
  const basis = 'Moon sign (Janma Rashi), sidereal Lahiri, Indian Standard Time';

  if (timeOfBirth) {
    const [hh, mm] = timeOfBirth.split(':').map(Number);
    const longitude = moonSiderealLongitude(istToDate(dob, hh, mm));
    const index = signIndexOf(longitude);
    const degree = longitude - index * 30;
    const edge = Math.min(degree, 30 - degree);
    const neighbour = degree < 15 ? (index + 11) % 12 : (index + 1) % 12;
    return {
      status: 'exact',
      basis,
      sign: signView(index),
      degree: Math.round(degree * 100) / 100,
      nearBoundary: edge < BOUNDARY_DEGREES,
      neighbour: edge < BOUNDARY_DEGREES ? signView(neighbour) : null
    };
  }

  const dayStart = istToDate(dob, 0, 0, 0);
  const dayEnd = istToDate(dob, 23, 59, 59);
  const first = signIndexOf(moonSiderealLongitude(dayStart));
  const last = signIndexOf(moonSiderealLongitude(dayEnd));
  if (first === last) return { status: 'dateOnly', basis, sign: signView(first), nearBoundary: false, neighbour: null };

  return {
    status: 'ambiguous',
    basis,
    sign: null,
    candidates: [signView(first), signView(last)],
    changeAt: findSignChange(dayStart, dayEnd)
  };
};

// ------------------------------------------------------------------- engine
/**
 * @param {{name, dob, timeOfBirth?, placeOfBirth?, concern?}} input
 * @param {Date} now injectable so tests are deterministic
 */
const calculate = (input = {}, now = new Date()) => {
  const name = cleanName(input.name);
  const dob = parseDob(input.dob, now);
  if (!dob) throw new NumerologyInputError('Please enter your date of birth');
  const timeOfBirth = cleanTime(input.timeOfBirth);
  const placeOfBirth = cleanPlace(input.placeOfBirth);
  const concernKey = cleanConcern(input.concern);

  const { bn: mulank, dn: bhagyank } = birthNumbers(dob);
  const mulankPlanet = planetView(NUMBERS[mulank].planet);
  const bhagyankPlanet = planetView(NUMBERS[bhagyank].planet);

  // layer 1 - the numbers
  const { mode, numbers } = pickNumbers(mulank, bhagyank);
  const byNumber = numbers.map((c) => {
    const rm = relation(mulank, c);
    const rb = relation(bhagyank, c);
    const planet = planetView(NUMBERS[c].planet);
    return {
      number: c,
      planet,
      relations: { mulank: rm, bhagyank: rb },
      score: REL_SCORE[rm] + REL_SCORE[rb],
      rudraksha: NUMBERS[c].mukhi.map(mukhiView),
      reason: numberReason(c, rm, rb, mulank, bhagyank)
    };
  });

  // layer 2 - the stated goal
  const concern = concernKey ? CONCERN_BY_KEY.get(concernKey) : null;
  const byGoal = concern
    ? { key: concern.key, title: concern.en, titleHi: concern.hi, rudraksha: concern.mukhi.map(mukhiView) }
    : null;

  // layer 3 - the Moon sign (only when it is certain)
  const rashi = moonSign(dob, timeOfBirth);
  const byRashi = rashi.sign
    ? {
        sign: rashi.sign,
        rudraksha: rashi.sign.mukhi.map(mukhiView),
        reason: `${rashi.sign.en} (${rashi.sign.hi}) is ruled by ${rashi.sign.lord.en}.`
      }
    : null;

  // top picks - a vote across the layers
  const votes = new Map();
  const vote = (mukhi, layer, detail) => {
    if (!votes.has(mukhi)) votes.set(mukhi, { mukhi, order: votes.size, matches: [] });
    votes.get(mukhi).matches.push({ layer, detail });
  };
  byNumber.forEach((n) => n.rudraksha.forEach((r) => vote(r.mukhi, LAYER_NUMBERS, n.reason)));
  if (byGoal) byGoal.rudraksha.forEach((r) => vote(r.mukhi, LAYER_GOAL, `Traditionally suggested for ${byGoal.title.toLowerCase()}.`));
  if (byRashi) byRashi.rudraksha.forEach((r) => vote(r.mukhi, LAYER_RASHI, `Matches your Moon sign: ${byRashi.reason}`));

  const topPicks = [...votes.values()]
    .sort((a, b) => b.matches.length - a.matches.length || a.order - b.order)
    .slice(0, TOP_PICKS)
    .map((v) => ({ ...mukhiWithPlanet(v.mukhi), strength: v.matches.length, matches: v.matches }));

  return {
    input: { name, dob: dob.iso, timeOfBirth, placeOfBirth, concern: concernKey },
    profile: {
      mulank,
      mulankPlanet,
      bhagyank,
      bhagyankPlanet,
      sameNumber: mulank === bhagyank
    },
    friendly: {
      mulank: friendlyNumbers(mulank),
      bhagyank: friendlyNumbers(bhagyank),
      common: friendlyNumbers(mulank).filter((c) => friendlyNumbers(bhagyank).includes(c)),
      mode
    },
    byNumber,
    byGoal,
    rashi,
    byRashi,
    topPicks,
    disclaimer: DISCLAIMER
  };
};

/** The goals for the form's drop-down. */
const listConcerns = () => CONCERNS.map((c) => ({ key: c.key, title: c.en, titleHi: c.hi }));

module.exports = {
  calculate,
  listConcerns,
  relation,
  friendlyNumbers,
  pickNumbers,
  moonSign,
  signView,
  DISCLAIMER
};
