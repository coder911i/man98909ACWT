/**
 * Sidereal (Lahiri) Moon longitude, for working out a person's Moon sign
 * (Janma Rashi). Self-contained on purpose - no ephemeris dependency to install
 * or deploy.
 *
 * Longitude: Meeus, "Astronomical Algorithms" 2nd ed. ch. 47, the 59 largest
 * periodic terms of the longitude series (the rest are under 0.0003 deg).
 * Ayanamsa: mean Lahiri, 23.857058 deg at J2000 plus general precession.
 *
 * Checked against the Swiss Ephemeris over 1900-2026 (see tests): the sidereal
 * longitude agrees to well under 0.02 deg, i.e. about two minutes of the Moon's
 * motion - far finer than any birth time is recorded.
 *
 * The Moon's longitude is geocentric, so it does not depend on birthplace; only
 * the clock time matters, and that is read as Indian Standard Time.
 */

const IST_OFFSET_MIN = 330;
const J2000 = 2451545.0;
const DEG = Math.PI / 180;

const norm360 = (x) => ((x % 360) + 360) % 360;
const poly = (t, c) => c.reduce((acc, k, i) => acc + k * t ** i, 0);

// [D, M, M', F, coefficient in 1e-6 deg]
const LONGITUDE_TERMS = [
  [0, 0, 1, 0, 6288774], [2, 0, -1, 0, 1274027], [2, 0, 0, 0, 658314], [0, 0, 2, 0, 213618],
  [0, 1, 0, 0, -185116], [0, 0, 0, 2, -114332], [2, 0, -2, 0, 58793], [2, -1, -1, 0, 57066],
  [2, 0, 1, 0, 53322], [2, -1, 0, 0, 45758], [0, 1, -1, 0, -40923], [1, 0, 0, 0, -34720],
  [0, 1, 1, 0, -30383], [2, 0, 0, -2, 15327], [0, 0, 1, 2, -12528], [0, 0, 1, -2, 10980],
  [4, 0, -1, 0, 10675], [0, 0, 3, 0, 10034], [4, 0, -2, 0, 8548], [2, 1, -1, 0, -7888],
  [2, 1, 0, 0, -6766], [1, 0, -1, 0, -5163], [1, 1, 0, 0, 4987], [2, -1, 1, 0, 4036],
  [2, 0, 2, 0, 3994], [4, 0, 0, 0, 3861], [2, 0, -3, 0, 3665], [0, 1, -2, 0, -2689],
  [2, 0, -1, 2, -2602], [2, -1, -2, 0, 2390], [1, 0, 1, 0, -2348], [2, -2, 0, 0, 2236],
  [0, 1, 2, 0, -2120], [0, 2, 0, 0, -2069], [2, -2, -1, 0, 2048], [2, 0, 1, -2, -1773],
  [2, 0, 0, 2, -1595], [4, -1, -1, 0, 1215], [0, 0, 2, 2, -1110], [3, 0, -1, 0, -892],
  [2, 1, 1, 0, -810], [4, -1, -2, 0, 759], [0, 2, -1, 0, -713], [2, 2, -1, 0, -700],
  [2, 1, -2, 0, 691], [2, -1, 0, -2, 596], [4, 0, 1, 0, 549], [0, 0, 4, 0, 537],
  [4, -1, 0, 0, 520], [1, 0, -2, 0, -487], [2, 1, 0, -2, -399], [0, 0, 2, -2, -381],
  [1, 1, 1, 0, 351], [3, 0, -2, 0, -340], [4, 0, -3, 0, 330], [2, -1, 2, 0, 327],
  [0, 2, 1, 0, -323], [1, 1, -1, 0, 299], [2, 0, 3, 0, 294]
];

const julianDay = (date) => date.getTime() / 86400000 + 2440587.5;

/** Geocentric ecliptic longitude of the Moon, degrees, mean equinox of date (tropical). */
const moonTropicalLongitude = (date) => {
  const t = (julianDay(date) - J2000) / 36525;
  const lp = norm360(poly(t, [218.3164477, 481267.88123421, -0.0015786, 1 / 538841, -1 / 65194000]));
  const d = norm360(poly(t, [297.8501921, 445267.1114034, -0.0018819, 1 / 545868, -1 / 113065000])) * DEG;
  const m = norm360(poly(t, [357.5291092, 35999.0502909, -0.0001536, 1 / 24490000])) * DEG;
  const mp = norm360(poly(t, [134.9633964, 477198.8675055, 0.0087414, 1 / 69699, -1 / 14712000])) * DEG;
  const f = norm360(poly(t, [93.272095, 483202.0175233, -0.0036539, -1 / 3526000, 1 / 863310000])) * DEG;
  const e = 1 - 0.002516 * t - 0.0000074 * t * t;

  let sum = 0;
  for (const [cd, cm, cmp, cf, coeff] of LONGITUDE_TERMS) {
    const arg = cd * d + cm * m + cmp * mp + cf * f;
    sum += coeff * e ** Math.abs(cm) * Math.sin(arg);
  }
  // Venus, Jupiter and flattening corrections
  const a1 = (119.75 + 131.849 * t) * DEG;
  const a2 = (53.09 + 479264.29 * t) * DEG;
  sum += 3958 * Math.sin(a1) + 1962 * Math.sin(lp * DEG - f) + 318 * Math.sin(a2);

  return norm360(lp + sum / 1e6);
};

/** Mean Lahiri (Chitra-paksha) ayanamsa, degrees. */
const lahiriAyanamsa = (date) => {
  const t = (julianDay(date) - J2000) / 36525;
  return 23.857058 + (5028.796195 * t + 1.1054348 * t * t) / 3600;
};

const moonSiderealLongitude = (date) => norm360(moonTropicalLongitude(date) - lahiriAyanamsa(date));

const signIndexOf = (longitude) => Math.floor(norm360(longitude) / 30);

/** A calendar date + "HH:MM" Indian Standard Time -> the UTC instant. */
const istToDate = ({ year, month, day }, hh = 0, mm = 0, ss = 0) =>
  new Date(Date.UTC(year, month - 1, day, hh, mm, ss) - IST_OFFSET_MIN * 60000);

/** The minute (IST, "HH:MM") at which the Moon crosses into another sign within [from, to]. */
const findSignChange = (from, to) => {
  const start = signIndexOf(moonSiderealLongitude(from));
  let lo = from.getTime();
  let hi = to.getTime();
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (signIndexOf(moonSiderealLongitude(new Date(mid))) === start) lo = mid;
    else hi = mid;
  }
  const ist = new Date(hi + IST_OFFSET_MIN * 60000);
  return `${String(ist.getUTCHours()).padStart(2, '0')}:${String(ist.getUTCMinutes()).padStart(2, '0')}`;
};

module.exports = {
  IST_OFFSET_MIN,
  moonTropicalLongitude,
  lahiriAyanamsa,
  moonSiderealLongitude,
  signIndexOf,
  istToDate,
  findSignChange
};
