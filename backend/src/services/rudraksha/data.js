/**
 * Static tables for the Rudraksha calculator. The three "suggested rudraksha"
 * tables (number, rashi, goal) are transcribed from the client's charts; the
 * number-to-number FRIENDSHIP table is the one piece that is NOT from the
 * charts - see the note above it.
 *
 * Hindi names sit next to the English ones because the charts are Hindi and the
 * site shows both.
 */

// -------------------------------------------------------------------- planets
const PLANETS = {
  SUN: { en: 'Sun', hi: 'सूर्य' },
  MOON: { en: 'Moon', hi: 'चंद्र' },
  JUPITER: { en: 'Jupiter', hi: 'गुरु' },
  RAHU: { en: 'Rahu', hi: 'राहु' },
  MERCURY: { en: 'Mercury', hi: 'बुध' },
  VENUS: { en: 'Venus', hi: 'शुक्र' },
  KETU: { en: 'Ketu', hi: 'केतु' },
  SATURN: { en: 'Saturn', hi: 'शनि' },
  MARS: { en: 'Mars', hi: 'मंगल' }
};

// ------------------------------------------------- chart 1: number -> rudraksha
// "अंक का स्वामी ग्रह" and "प्रस्तावित रुद्राक्ष". A number with two mukhis lists
// both, exactly as the chart does (1 -> 1 / 12 mukhi, 6 -> 6 / 13, 8 -> 7 / 14).
const NUMBERS = {
  1: { planet: 'SUN', mukhi: [1, 12] },
  2: { planet: 'MOON', mukhi: [2] },
  3: { planet: 'JUPITER', mukhi: [5] },
  4: { planet: 'RAHU', mukhi: [8] },
  5: { planet: 'MERCURY', mukhi: [4] },
  6: { planet: 'VENUS', mukhi: [6, 13] },
  7: { planet: 'KETU', mukhi: [9] },
  8: { planet: 'SATURN', mukhi: [7, 14] },
  9: { planet: 'MARS', mukhi: [3] }
};

// ------------------------------------------------------------- friendship table
/**
 * Which numbers each number considers friendly / neutral / hostile, read from
 * the number's ruling planet (chart 1) using the classical Parashari
 * naisargika-maitri (natural friendship) table:
 *
 *   Sun      friends Moon, Mars, Jupiter     neutral Mercury                   enemies Venus, Saturn
 *   Moon     friends Sun, Mercury            neutral Mars, Jupiter, Venus, Sat enemies none
 *   Mars     friends Sun, Moon, Jupiter      neutral Venus, Saturn             enemy   Mercury
 *   Mercury  friends Sun, Venus              neutral Mars, Jupiter, Saturn     enemy   Moon
 *   Jupiter  friends Sun, Moon, Mars         neutral Saturn                    enemies Mercury, Venus
 *   Venus    friends Mercury, Saturn         neutral Mars, Jupiter             enemies Sun, Moon
 *   Saturn   friends Mercury, Venus          neutral Jupiter                   enemies Sun, Moon, Mars
 *
 * Rahu and Ketu are not in the classical table, so the widely used convention
 * is applied: both are hostile to Sun and Moon (they eclipse them); Rahu is
 * friendly with Mercury, Venus and Saturn and against Mars; Ketu is friendly
 * with Mars, Venus and Saturn; Jupiter, and Rahu/Ketu towards each other, are
 * neutral. Mercury, Venus and Saturn return Rahu's friendship; Mars, Venus and
 * Saturn return Ketu's.
 *
 * The relation is read FROM the number's own point of view (it is not always
 * mutual - the Moon counts Mercury a friend, Mercury counts the Moon an enemy).
 *
 * >>> This table decides which numbers count as "common friendly". Have the
 * >>> astrologer confirm it; changing a row here is the only edit needed.
 */
const FRIENDSHIP = {
  1: { friends: [2, 3, 9], neutral: [5], enemies: [4, 6, 7, 8] },
  2: { friends: [1, 5], neutral: [3, 6, 8, 9], enemies: [4, 7] },
  3: { friends: [1, 2, 9], neutral: [4, 7, 8], enemies: [5, 6] },
  4: { friends: [5, 6, 8], neutral: [3, 7], enemies: [1, 2, 9] },
  5: { friends: [1, 4, 6], neutral: [3, 7, 8, 9], enemies: [2] },
  6: { friends: [4, 5, 7, 8], neutral: [3, 9], enemies: [1, 2] },
  7: { friends: [6, 8, 9], neutral: [3, 4, 5], enemies: [1, 2] },
  8: { friends: [4, 5, 6, 7], neutral: [3], enemies: [1, 2, 9] },
  9: { friends: [1, 2, 3, 7], neutral: [6, 8], enemies: [4, 5] }
};

// ------------------------------------------------------- chart 2: rashi -> rudraksha
// "राशि" and "राशि स्वामी ग्रह". The mukhis are not repeated here: they come from
// the lord's number in NUMBERS (Mars -> 3, Venus -> 6/13, Mercury -> 4, Moon -> 2,
// Sun -> 1/12, Jupiter -> 5, Saturn -> 7/14), which is what chart 2 shows.
// Order is the zodiac order from 0 deg sidereal Aries.
const RASHIS = [
  { key: 'mesh', en: 'Aries', hi: 'मेष', lord: 'MARS' },
  { key: 'vrishabh', en: 'Taurus', hi: 'वृषभ', lord: 'VENUS' },
  { key: 'mithun', en: 'Gemini', hi: 'मिथुन', lord: 'MERCURY' },
  { key: 'kark', en: 'Cancer', hi: 'कर्क', lord: 'MOON' },
  { key: 'singh', en: 'Leo', hi: 'सिंह', lord: 'SUN' },
  { key: 'kanya', en: 'Virgo', hi: 'कन्या', lord: 'MERCURY' },
  { key: 'tula', en: 'Libra', hi: 'तुला', lord: 'VENUS' },
  { key: 'vrishchik', en: 'Scorpio', hi: 'वृश्चिक', lord: 'MARS' },
  { key: 'dhanu', en: 'Sagittarius', hi: 'धनु', lord: 'JUPITER' },
  { key: 'makar', en: 'Capricorn', hi: 'मकर', lord: 'SATURN' },
  { key: 'kumbh', en: 'Aquarius', hi: 'कुंभ', lord: 'SATURN' },
  { key: 'meen', en: 'Pisces', hi: 'मीन', lord: 'JUPITER' }
];

// ------------------------------------------------------ chart 3: goal -> rudraksha
// "समस्या / उद्देश्य" and "पारंपरिक रूप से सुझाया जाने वाला रुद्राक्ष" - the order of the
// mukhis in each row is the order the chart gives them.
const CONCERNS = [
  { key: 'career', en: 'Career, leadership & confidence', hi: 'करियर, नेतृत्व और आत्मविश्वास', mukhi: [12, 3] },
  { key: 'business', en: 'Business & work progress', hi: 'व्यापार और कार्य में प्रगति', mukhi: [7, 8] },
  { key: 'wealth', en: 'Wealth & prosperity', hi: 'धन और समृद्धि', mukhi: [7, 13] },
  { key: 'marriage', en: 'Marriage & harmony in relationships', hi: 'विवाह और रिश्तों में सामंजस्य', mukhi: [2, 6] },
  { key: 'education', en: 'Studies, concentration & memory', hi: 'पढ़ाई, एकाग्रता और स्मरण', mukhi: [4, 5] },
  { key: 'courage', en: 'Courage & willpower', hi: 'साहस और आत्मबल', mukhi: [3, 9] },
  { key: 'peace', en: 'Mental peace & meditation', hi: 'मानसिक शांति और ध्यान', mukhi: [5, 2] },
  { key: 'intuition', en: 'Decision-making & intuition', hi: 'निर्णय क्षमता और अंतर्ज्ञान', mukhi: [14] },
  { key: 'obstacles', en: 'Facing obstacles & discipline', hi: 'बाधाओं का सामना और अनुशासन', mukhi: [8, 14] },
  { key: 'spiritual', en: 'Spiritual practice', hi: 'आध्यात्मिक साधना', mukhi: [5, 11] },
  { key: 'family', en: 'Family harmony', hi: 'पारिवारिक सामंजस्य', mukhi: [2] },
  { key: 'focus', en: 'Focus on goals & consistency', hi: 'लक्ष्य पर ध्यान और निरंतरता', mukhi: [4, 5] }
];

module.exports = { PLANETS, NUMBERS, FRIENDSHIP, RASHIS, CONCERNS };
