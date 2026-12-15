/**
 * Default rule set for the mobile-number numerology engine, transcribed from
 * "Advanced Mobile Numerology" (Shhwetta Bbaisla). It is seeded into the
 * `mobile_numerology_rules` table (prisma/seedMobileNumerology.js); admins can
 * then edit it without a deploy. The engine falls back to this file only when
 * the table is empty.
 *
 * Wording is deliberately softened for a public site (no "suicide", "incurable"
 * etc.) - these are traditional beliefs, not medical or legal advice.
 *
 * Row shape: { type, key, title, rating, summary, data }
 *   rating: excellent | good | mixed | caution | avoid
 */

const TYPES = {
  LUCKY_MATRIX: 'LUCKY_MATRIX', // key = BN/DN digit; data { lucky:[], unlucky:[] }
  COMPOUND: 'COMPOUND', // key = compound (e.g. "37"); data { total, verdict:'good'|'bad' }
  PAIR: 'PAIR', // key = "13-31"; data { pairs:['13','31'] }
  DOUBLE: 'DOUBLE', // key = "11".."99"
  ZERO_PAIR: 'ZERO_PAIR', // key = "10".."90": a zero after that digit (allowed in the first 4 digits only)
  DIGIT_REPEAT: 'DIGIT_REPEAT', // key = digit; meaning when a digit repeats 4+ times
  GRID_CONJUNCTION: 'GRID_CONJUNCTION', // data { cells:[a,b] }
  GRID_TRIANGLE: 'GRID_TRIANGLE',
  GRID_PLANE: 'GRID_PLANE',
  GRID_DIAGONAL: 'GRID_DIAGONAL',
  GRID_LSHAPE: 'GRID_LSHAPE',
  PROFESSION: 'PROFESSION', // data { tokens:[] }
  DIRECTION: 'DIRECTION', // key = BN digit; data { direction }
  PIN_ENEMY: 'PIN_ENEMY', // key = BN/DN digit; data { enemy:[] }
  TOTAL_MEANING: 'TOTAL_MEANING' // key = 1|3|5|6
};

const rows = [];
const add = (type, key, title, rating, summary, data = {}) =>
  rows.push({ type, key, title, rating, summary, data, sortOrder: rows.length });

// ---------------------------------------------------------------- lucky totals
// BN/DN -> mobile totals that suit them. The slides' "unlucky" column only ever
// lists totals (2,4,9,8...) that are already ruled out, except 3->6, 6->3, 8->1.
// BN/DN 7 is "1,5,6,3*" on one slide and "1,3,5,6" on the other: 3 is allowed.
const LUCKY = {
  1: [[1, 3, 5, 6], [8]],
  2: [[1, 3, 5, 6], [4, 9]],
  3: [[1, 3, 5], [6]],
  4: [[1, 3, 5, 6], [2, 9]],
  5: [[1, 3, 5, 6], []],
  6: [[1, 5, 6], [3]],
  7: [[1, 3, 5, 6], []],
  8: [[3, 5, 6], [1]],
  9: [[1, 3, 5, 6], [2, 4]]
};
Object.entries(LUCKY).forEach(([k, [lucky, unlucky]]) =>
  add(TYPES.LUCKY_MATRIX, k, `Number ${k}`, 'good', `Lucky totals: ${lucky.join(', ')}`, { lucky, unlucky })
);

[
  [1, 'Leadership, name and fame, confidence, communication, government and authority.'],
  [3, 'Education, knowledge, family life, growth and health.'],
  [5, 'Money flow, business, tours and travel.'],
  [6, 'Luxury, comforts, foreign travel, marriage and money.']
].forEach(([n, s]) => add(TYPES.TOTAL_MEANING, String(n), `Total ${n}`, 'good', s));

// ------------------------------------------------------------ compound totals
const GOOD_COMPOUNDS = { 1: [37, 46, 55, 64], 3: [21, 30, 39, 66], 5: [23, 32, 41, 50], 6: [33, 51, 24, 42] };
const BAD_COMPOUNDS = { 1: [28], 3: [48] };
Object.entries(GOOD_COMPOUNDS).forEach(([total, list]) =>
  list.forEach((c) =>
    add(TYPES.COMPOUND, String(c), `Compound ${c}`, 'good', `${c} reduces to ${total} and is a favourable compound.`, {
      total: Number(total),
      verdict: 'good'
    })
  )
);
Object.entries(BAD_COMPOUNDS).forEach(([total, list]) =>
  list.forEach((c) =>
    add(TYPES.COMPOUND, String(c), `Compound ${c}`, 'avoid', `${c} reduces to ${total} but is an unfavourable compound - avoid.`, {
      total: Number(total),
      verdict: 'bad'
    })
  )
);

// ------------------------------------------------------------------- pairs
// [pairs, title, rating, summary]
const PAIRS = [
  [['12'], 'Attractive and supportive', 'good', 'Attractive personality, saves money and resources, helpful and supportive life partner.'],
  [['21'], 'Spending tendency', 'caution', 'Attractive personality but a tendency towards heavy spending and over-expenditure.'],
  [['13', '31'], 'Good advisor', 'excellent', 'Good advisor and education, respected and popular in their circle. Very good for professionals, students and corporate careers.'],
  [['14', '41'], 'Troublesome', 'avoid', 'Traditionally the most troublesome pair: loans and liabilities, legal notices, health cautions, accidents, slow recovery and bone-related concerns.'],
  [['15', '51'], 'Communication and trade', 'good', 'Works well for communication, brokerage, commission, dealing, trading, stock market, agents and mediators; supports marriage.'],
  [['16', '61'], 'Troublesome', 'caution', 'Traditionally linked with life-partner health concerns, married-life friction, career instability and reduced income.'],
  [['17', '71'], 'Contacts and government link', 'good', 'Money-related work keeps flowing, good contacts and networking, government or MNC association. Two marriages are possible if 2 or 7 repeats in the date of birth.'],
  [['18', '81'], 'Troublesome', 'caution', 'Traditionally linked with spouse health concerns, government-related issues, frequent job changes, father-son ego friction and the father\'s health.'],
  [['19', '91'], 'Very good', 'excellent', 'Gets what they aim for, rises to a high position, self-respect and prestige, leadership and standing in society.'],
  [['23', '32'], 'Wins over opponents', 'caution', 'Wins over opponents; but multiple relationships and concerns around children and conception are traditionally mentioned.'],
  [['24', '42'], 'Worst', 'avoid', 'Traditionally linked with low moods, moodiness, negative thinking, addictive tendencies and a mind that rarely rests.'],
  [['25', '52'], 'Good', 'good', 'Interest in occult sciences (astrology, numerology, tarot, healing), healing ability, intuition and air travel.'],
  [['26', '62'], 'Not for students', 'avoid', 'Obstacles and gaps in education, distraction and love affairs, strong convincing power; friction with mother-in-law for women; child-birth concerns; men may chase money or have multiple relationships.'],
  [['27', '72'], 'Worst', 'avoid', 'Traditionally linked with joint, muscle, knee, back and neck pain, ups and downs in profession, urinary and reproductive health cautions.'],
  [['28', '82'], 'Worst (vish yoga)', 'avoid', 'Partnership not suitable, low mood and mental strain, inferiority or jealousy, spending on medical care, damp/leakage issues, two marriages in the family.'],
  [['29', '92'], 'Good for money', 'good', 'Very good financial status, self-earned money, involvement with banking, accounts, salary handling, insurance and finance (Lakshmi dhan yoga).'],
  [['34', '43'], 'Problematic', 'caution', 'Traditionally linked with breathing and respiratory concerns, children having issues with parents, heart and nerve-related cautions, low confidence and stubbornness.'],
  [['35', '53'], 'Intelligent and travelled', 'good', 'Very intelligent, wise, social and a traveller; may live away from the first home or native land.'],
  [['36', '63'], 'Multi-talented', 'good', 'Multi-talented, religious, follows rules and regulations, deep knowledge, self-respect is very important.'],
  [['37', '73'], 'Very good', 'excellent', 'Brings you to the top of your field, financial support, good for education and students, strong intent for work, good for occult science and research (PhD, doctorate, scientist).'],
  [['38', '83'], 'Property and sales', 'good', 'Property and sales fields are beneficial (real estate, counselling, astrology, mediation); strict, stubborn nature with high moral values; married life may feel unsatisfactory.'],
  [['39', '93'], 'Active and helpful', 'good', 'Active and energetic, intelligent, hard-working, social service, NGO and charity, honour and respect, technical or engineering field.'],
  [['45', '54'], 'Most problematic', 'avoid', 'Intelligent and clever but traditionally linked with health concerns for sisters or daughters, life struggles, frequent hospital, court and medicine visits.'],
  [['46', '64'], 'Not advised', 'avoid', 'Traditionally linked with skin concerns, many affairs, urinary or prostate cautions and inter-caste marriage; avoid strictly for children.'],
  [['47', '74'], 'Clever and determined', 'good', 'Clever and smart personality, service providers, strong determination and will power, honest and brilliant (jugaadu); results may come after some struggle.'],
  [['48', '84'], 'Dangerous combination', 'avoid', 'Traditionally linked with chronic or long-running problems, lack of marital pleasure, low mood or addictive tendencies, stress, blood-related concerns and legal issues.'],
  [['49', '94'], 'Not advised', 'avoid', 'Uniform jobs 50/50; destructive or risk-taking nature, success after hard work, bold nature.'],
  [['56', '65'], 'Never', 'avoid', 'Hesitates to ask for own money, so money gets stuck; business-minded but financial losses; failure in love.'],
  [['57', '75'], 'Very good', 'excellent', 'Good speakers and writers, public relations, expressive, people come to them for advice, good for business.'],
  [['58', '85'], 'Never', 'avoid', 'Money stuck or blocked, property or financial losses, calculative mind, money-related work, thinks big (lakhs and crores).'],
  [['59', '95'], 'Straight-forward', 'mixed', 'Straight-forward and sharp; suits science or commerce stream; few but good relations; successful business and technical knowledge.'],
  [['67', '76'], 'Love and luxury', 'caution', 'Chance of love marriage, music and luxury lover, artist and perfectionist; spouse health and marital satisfaction may need care.'],
  [['68', '86'], 'Bad', 'caution', 'Traditionally linked with eye, chest or an organ-specific health concern; suits surgeons, doctors and medical staff.'],
  [['69', '96'], 'Creative planner', 'good', 'Creative and talented, dance and arts, good management and planning, good with people; event, wedding and party planners and designers.'],
  [['78', '87'], 'Spiritual healer', 'mixed', 'Spiritual and healing nature, social worker, idealistic and value-driven, may feel lonely; not ideal for a materialistic or married life.'],
  [['79', '97'], 'Not advised', 'avoid', 'Success after separation from father, ups and downs in career, blood, joint and kidney cautions, domestic disturbance or separation.'],
  [['89', '98'], 'Not advised', 'avoid', 'Argumentative but logical, works on principle, long-term health cautions in later age (last six digits matter more); astrologers, consultants, advocates, brokers.']
];
// The numerologist's final classification (green / yellow / red). It overrides
// the per-pair rating above; zero is never part of a pair (see ZERO_PAIR).
const GREEN_PAIRS = '11 12 13 15 17 19 25 29 31 33 35 37 38 39 47 51 52 53 55 57 66 69 71 73 74 75 78 83 87 91 92 93 96 99'.split(' ');
const YELLOW_PAIRS = '59 95'.split(' ');
const CONDITIONAL_PAIRS = { 36: '369', 63: '963' }; // green only inside 369 / 963, otherwise yellow
const RED_PAIRS = '14 16 18 21 22 23 24 26 27 28 32 34 41 42 43 44 45 46 48 49 54 56 58 61 62 64 65 67 68 72 76 77 79 81 82 84 85 86 88 89 94 97 98'.split(' ');

const pairClass = (p) => {
  if (GREEN_PAIRS.includes(p)) return 'green';
  if (YELLOW_PAIRS.includes(p)) return 'yellow';
  if (RED_PAIRS.includes(p)) return 'red';
  if (CONDITIONAL_PAIRS[p]) return 'conditional';
  throw new Error(`Pair ${p} is not classified`);
};

PAIRS.forEach(([pairs, title, rating, summary]) => {
  const classes = [...new Set(pairs.map(pairClass))];
  if (classes.length !== 1) throw new Error(`Pairs ${pairs} straddle classes ${classes}`);
  const cls = classes[0];
  const finalRating =
    cls === 'green' ? (rating === 'excellent' ? 'excellent' : 'good') : cls === 'red' ? 'avoid' : cls === 'yellow' ? 'mixed' : 'good';
  const data = { pairs };
  if (cls === 'conditional') {
    data.goodOnlyInTriples = pairs.map((x) => CONDITIONAL_PAIRS[x]);
    data.otherwise = 'mixed';
  }
  add(TYPES.PAIR, pairs.join('-'), title, finalRating, summary, data);
});

// A zero placed in the first 4 digits, judged by the digit before it.
[
  ['10', 'good', 'Zero after 1 is a favourable placement.'],
  ['30', 'good', 'Zero after 3 is a favourable placement.'],
  ['50', 'good', 'Zero after 5 is a favourable placement.'],
  ['60', 'good', 'Zero after 6 is a favourable placement.'],
  ['90', 'good', 'Zero after 9 is a favourable placement.'],
  ['20', 'avoid', 'Zero after 2 is not a favourable placement.'],
  ['40', 'avoid', 'Zero after 4 is not a favourable placement.'],
  ['70', 'avoid', 'Zero after 7 is not a favourable placement.'],
  ['80', 'avoid', 'Zero after 8 is not a favourable placement.']
].forEach(([key, rating, summary]) => add(TYPES.ZERO_PAIR, key, `${key} - zero placement`, rating, summary));

// ------------------------------------------------------------ same-digit pairs
[
  ['11', 'best', 'excellent', 'Leadership, authority, confidence, communication, initiative, name and fame.'],
  ['22', 'not advised', 'avoid', 'Intuitive and emotional, mood swings; artists and poets.'],
  ['33', 'best', 'excellent', 'Knowledge, education, family and social life, growth, respect and good health.'],
  ['44', 'never', 'avoid', 'Hard work with confusion, delays and many problems, shortcut money making, false allegations.'],
  ['55', 'best', 'excellent', 'Good communication, money flow, business, balance and stability.'],
  ['66', 'best', 'excellent', 'Luxury, comforts, richness, travel, love life, romance and marriage.'],
  ['77', 'not advised', 'avoid', 'Research and analysis but over-thinking and confusion; scientists, AI, software and coding.'],
  ['88', 'never', 'avoid', 'Hurdles, problems, pain and sorrow; real estate and industries.'],
  ['99', 'best', 'excellent', 'Energetic, active, fame, popularity, strength, courage, confidence and fearlessness.']
].forEach(([key, title, rating, summary]) => add(TYPES.DOUBLE, key, `${key} - ${title}`, rating, summary));

// ----------------------------------------------------- digits repeating 4+ times
[
  ['1', 'Mismanagement, short temper, stress, ego issues, less adjustment, heart-related caution.'],
  ['2', 'Mood swings, over-thinking, low moods, mental unease, blood-pressure fluctuation.'],
  ['3', 'Weight gain, does not listen to others, talkative, good planning but weak execution.'],
  ['4', 'Sudden gain or loss, illusion, doubtful nature, suspicion, headaches, joint pain, restlessness, fears, online cheating, legal troubles.'],
  ['5', 'Money loss, laziness, scams, illogical talk.'],
  ['6', 'Manipulation, defame, multiple relationships, addictions, over-spending, reproductive-health and sexual concerns.'],
  ['7', 'Over-thinking, indecision, confusion, internal disturbance, detachment, over-analysis.'],
  ['8', 'Hurdles, property loss, court or police matters, financial strain, a life full of struggle.'],
  ['9', 'Anger, rude speech, accident or injury risk, debts, loans, aggression, irritation, blood-pressure concerns.']
].forEach(([key, summary]) => add(TYPES.DIGIT_REPEAT, key, `${key} repeated 4+ times`, 'caution', summary));

// --------------------------------------------------------------- Vedic grid
//  3 1 9
//  6 7 5
//  2 8 4
const g = (type, cells, title, rating, summary) =>
  add(type, cells.join('-'), title, rating, summary, { cells });

[
  [[3, 1], 'Jupiter - Sun', 'excellent', 'Leadership, respected and knowledgeable, strong and bold decisions, top-management skills.'],
  [[1, 9], 'Sun - Mars', 'good', 'Bold, confident and brave, freedom-loving and independent, risk-taker where needed, highly energetic, name and recognition.'],
  [[6, 7], 'Venus - Ketu', 'mixed', 'Love marriage, care and romance, fashion, beauty and luxury, artists, interior design and music; married life may feel dissatisfying.'],
  [[7, 5], 'Ketu - Mercury', 'good', 'Good communication, intelligent, good business sense, drawn to mysterious subjects.'],
  [[2, 8], 'Moon - Saturn', 'avoid', 'Anxiety, mood swings, low-mood tendencies, damp/leakage issues; good money only with good karma.'],
  [[8, 4], 'Saturn - Rahu', 'avoid', 'Sudden loss, court troubles, accidents and mishaps, long-running health concerns.'],
  [[3, 6], 'Jupiter - Venus', 'good', 'Very intelligent, good education, religious, social, follows rules and regulations.'],
  [[6, 2], 'Venus - Moon', 'mixed', 'Attraction, love, care and beauty; friction with mother-in-law for married women; men may chase money or have multiple relationships; urinary health caution.'],
  [[1, 7], 'Sun - Ketu', 'good', 'Solid, high-level contacts, help from government, politics and networking.'],
  [[7, 8], 'Ketu - Saturn', 'good', 'Healers, spirituality, helpful, shares positivity, loves solitude, meditation and yoga.'],
  [[9, 5], 'Mars - Mercury', 'good', 'Sharp mind, straight-forward and sometimes rough, good for business, physically active.'],
  [[5, 4], 'Mercury - Rahu', 'avoid', 'Hospitalisation or bondage yoga, litigation, over-smartness and manipulation, risk of scams or cheating, triangular relations.']
].forEach(([cells, title, rating, summary]) => g(TYPES.GRID_CONJUNCTION, cells, title, rating, summary));

[
  [[3, 5, 2], 'Intelligence and travel', 'good', 'Intelligence, foreign travel, progress and success away from the birth place.'],
  [[9, 6, 4], 'Risk and relationships', 'avoid', 'Risk-taking, multiple relationships or affairs.'],
  [[1, 2, 4], 'Debt and ups-downs', 'avoid', 'Debt, government or tax issues, ups and downs, growth feels stuck.'],
  [[3, 8, 9], 'Family friction', 'avoid', 'Differences with brothers, disturbance in the family, argumentative; judges and lawyers.']
].forEach(([cells, title, rating, summary]) => g(TYPES.GRID_TRIANGLE, cells, title, rating, summary));

[
  [[3, 1, 9], 'Plane of thought', 'excellent', 'Educated and respected, professionally involved.'],
  [[6, 7, 5], 'Plane of emotion', 'good', 'Music and art lover, love and romance, good speakers and writers, good businessman.'],
  [[2, 8, 4], 'Plane of action', 'avoid', 'Addictive and negative thinking, long-running health concerns, fear of accidents.'],
  [[1, 7, 8], 'Spiritual plane', 'excellent', 'Philanthropist and social worker, technically advanced, foreign travel; best for politicians; spiritual (sanyas yoga).'],
  [[3, 6, 2], 'Progress-after-marriage plane', 'good', 'Educated, progress after marriage, success when away from the birth land.'],
  [[9, 5, 4], 'Struggle plane', 'caution', 'Struggles in life, property disputes, good technical knowledge, outspoken; suits army, police, security and fire services.']
].forEach(([cells, title, rating, summary]) => g(TYPES.GRID_PLANE, cells, title, rating, summary));

[
  [[9, 7, 2], 'Diagonal 9-7-2 (Pitra dosh)', 'avoid', 'Struggles and challenges in care, family-life issues, joint, muscle and back pain, urinary/reproductive concerns, hurdles in growth, Pitra dosh.'],
  [[3, 7, 4], 'Diagonal 3-7-4 (Kaal Sarp dosh)', 'caution', 'Obstacles in education, growth and expansion, though success comes later; success can bring pride.']
].forEach(([cells, title, rating, summary]) => g(TYPES.GRID_DIAGONAL, cells, title, rating, summary));

[
  [[1, 7, 5], 'Logical mind', 'good', 'Logical, sharp high-level thoughts; teacher, astrologer or numerologist; respectable profession.'],
  [[1, 6, 7], 'Luxury and romance', 'mixed', 'Chances of love marriage, luxurious lifestyle, music lover; married life may feel unsatisfactory.'],
  [[3, 1, 7], 'Educated and respected', 'good', 'Educated and respected, foreign tours, government job; teacher, judge, advocate, astrologer or doctor.'],
  [[1, 9, 7], 'Fortunate', 'good', 'Luck is enhanced, foreign travel.'],
  [[7, 5, 4], 'Debt and defamation', 'avoid', 'Debt-related issues, defamation, struggles.'],
  [[7, 8, 4], 'Determined but burdened', 'avoid', 'Clever, strong will power and determination; long-running health concerns, legal issues, negative thought patterns.'],
  [[5, 8, 4], 'Fear of loss', 'avoid', 'Fear of loss, addictive tendency, married-life pleasures may be lacking.'],
  [[6, 2, 8], 'Money with hurdles', 'caution', 'Good money if good karma; hurdles in education, family-life trouble, a disturbed mind.'],
  [[7, 5, 8], 'Speaker and healer', 'mixed', 'Good public speakers, spiritual healers, good business sense, loneliness; possible financial or property loss, money getting blocked.'],
  [[7, 2, 8], 'Loneliness', 'avoid', 'Low mood and loneliness, partnership not suitable, medical expenses, joint, muscle and urinary concerns.'],
  [[3, 6, 7], 'Multi-talented', 'good', 'Multi-talented, religious, follows rules, love-marriage yoga, good for education, strong intent for work.'],
  [[6, 7, 8], 'Spiritual healer', 'mixed', 'Spiritual healer, social worker or NGO, music and luxury lover, loneliness, health care needed.'],
  [[9, 7, 5], 'Technical and business', 'good', 'Immense technical knowledge, successful businessman, good public speaker.'],
  [[3, 1, 6], 'Top positions', 'excellent', 'Good education, reputed profession, knowledge and wisdom, top positions.'],
  [[1, 9, 5], 'Father support', 'good', 'Support from father, helpful in marriage, freedom-loving, successful businessman, sharp and straight-forward.'],
  [[6, 7, 2], 'Education obstacles', 'avoid', 'Child-birth concerns, health issues, obstruction in education.']
].forEach(([cells, title, rating, summary]) => g(TYPES.GRID_LSHAPE, cells, title, rating, summary));


// ----------------------------------------------------------------- professions
// Token: "7" digit present - "p19" adjacent pair (either order) - "s319" all digits present
[
  ['doctor', 'Doctor / pharma / medical', ['p19', '3', '7', 's319']],
  ['engineer', 'Engineer / IT / software', ['p19', '3', 'p75', 's319']],
  ['media', 'Media / glamour / artist', ['p67', 'p17', '6', '2', 'p69']],
  ['teacher', 'Teacher / professor', ['p31', 'p75', 'p33']],
  ['finance', 'Accounts / banking / finance', ['p75', 'p55']],
  ['lawyer', 'Lawyer / judge', ['p38', 'p17', 'p31']],
  ['business', 'Business / trading / agents', ['p55', 'p66']],
  ['armed-forces', 'Army / police / fire', ['p19', 'p94']],
  ['occult', 'Occult science', ['s371', 'p75', 'p25']],
  ['sports', 'Sports', ['p19', 'p99', '7', 's319', 'p95']],
  ['hospital-court', 'Hospital / court staff', ['p54', 'p13', 'p17', '9']],
  ['consultant', 'Consultant', ['p57', 'p37']],
  ['real-estate', 'Builders / real estate', ['p88', 's25', 'p55', 'p66']],
  ['healing', 'Healing', ['p87', 'p25']],
  ['events', 'Events / wedding planners', ['p69', 's319']],
  ['politics', 'Politicians', ['p11', 'p17', 'p57', 'p19']],
  ['travel', 'Tour and travel', ['5', '7', '6']],
  ['marriage', 'Marriage', ['2', '5', '6', 'p15']],
  ['govt-job', 'Government job', ['p11', 'p17', 'p19']]
].forEach(([key, title, tokens]) =>
  add(TYPES.PROFESSION, key, title, 'good', `Lucky internal numbers: ${tokens.join(', ')}`, { tokens })
);

// ------------------------------------------------ charging direction (by BN)
[
  [1, 'North'],
  [2, 'South West'],
  [3, 'East'],
  [4, 'South East'],
  [5, 'South West'],
  [6, 'North West'],
  [7, 'West'],
  [8, 'North East'],
  [9, 'South']
].forEach(([bn, direction]) => add(TYPES.DIRECTION, String(bn), `Birth number ${bn}`, 'good', direction, { direction }));

// -------------------------------------------------- mobile PIN: enemy totals
[
  [1, [8]],
  [2, [4, 9, 2]],
  [3, [4, 6]],
  [4, [9, 2, 4]],
  [5, []],
  [6, [3]],
  [7, [9]],
  [8, [1, 4, 9]],
  [9, [2, 4, 8]]
].forEach(([bn, enemy]) =>
  add(TYPES.PIN_ENEMY, String(bn), `PIN enemy totals for ${bn}`, 'avoid', enemy.length ? `Avoid PIN totals ${enemy.join(', ')}` : 'All totals friendly', { enemy })
);

module.exports = { TYPES, defaultRules: rows };
