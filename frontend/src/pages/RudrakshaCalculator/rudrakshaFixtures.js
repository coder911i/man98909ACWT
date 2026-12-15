// Real responses of POST /rudraksha/calculate (generated from the backend engine), used by the page test.
export const fullResult = {
  "reportId": "r1",
  "input": {
    "name": "Asha Rao",
    "dob": "1990-01-26",
    "timeOfBirth": "14:30",
    "placeOfBirth": "Delhi",
    "concern": "career"
  },
  "profile": {
    "mulank": 8,
    "mulankPlanet": {
      "key": "SATURN",
      "en": "Saturn",
      "hi": "शनि"
    },
    "bhagyank": 1,
    "bhagyankPlanet": {
      "key": "SUN",
      "en": "Sun",
      "hi": "सूर्य"
    },
    "sameNumber": false
  },
  "friendly": {
    "mulank": [
      4,
      5,
      6,
      7,
      8
    ],
    "bhagyank": [
      1,
      2,
      3,
      9
    ],
    "common": [],
    "mode": "balanced"
  },
  "byNumber": [
    {
      "number": 3,
      "planet": {
        "key": "JUPITER",
        "en": "Jupiter",
        "hi": "गुरु"
      },
      "relations": {
        "mulank": "neutral",
        "bhagyank": "friend"
      },
      "score": 3,
      "rudraksha": [
        {
          "mukhi": 5,
          "label": "5 Mukhi",
          "labelHi": "5 मुखी"
        }
      ],
      "reason": "Jupiter (3): your Mulank 8 (Saturn) is neutral to it; your Bhagyank 1 (Sun) is friendly to it."
    },
    {
      "number": 5,
      "planet": {
        "key": "MERCURY",
        "en": "Mercury",
        "hi": "बुध"
      },
      "relations": {
        "mulank": "friend",
        "bhagyank": "neutral"
      },
      "score": 3,
      "rudraksha": [
        {
          "mukhi": 4,
          "label": "4 Mukhi",
          "labelHi": "4 मुखी"
        }
      ],
      "reason": "Mercury (5): your Mulank 8 (Saturn) is friendly to it; your Bhagyank 1 (Sun) is neutral to it."
    }
  ],
  "byGoal": {
    "key": "career",
    "title": "Career, leadership & confidence",
    "titleHi": "करियर, नेतृत्व और आत्मविश्वास",
    "rudraksha": [
      {
        "mukhi": 12,
        "label": "12 Mukhi",
        "labelHi": "12 मुखी"
      },
      {
        "mukhi": 3,
        "label": "3 Mukhi",
        "labelHi": "3 मुखी"
      }
    ]
  },
  "rashi": {
    "status": "exact",
    "basis": "Moon sign (Janma Rashi), sidereal Lahiri, Indian Standard Time",
    "sign": {
      "key": "makar",
      "en": "Capricorn",
      "hi": "मकर",
      "lord": {
        "key": "SATURN",
        "en": "Saturn",
        "hi": "शनि"
      },
      "mukhi": [
        7,
        14
      ]
    },
    "degree": 7.14,
    "nearBoundary": false,
    "neighbour": null
  },
  "byRashi": {
    "sign": {
      "key": "makar",
      "en": "Capricorn",
      "hi": "मकर",
      "lord": {
        "key": "SATURN",
        "en": "Saturn",
        "hi": "शनि"
      },
      "mukhi": [
        7,
        14
      ]
    },
    "rudraksha": [
      {
        "mukhi": 7,
        "label": "7 Mukhi",
        "labelHi": "7 मुखी"
      },
      {
        "mukhi": 14,
        "label": "14 Mukhi",
        "labelHi": "14 मुखी"
      }
    ],
    "reason": "Capricorn (मकर) is ruled by Saturn."
  },
  "topPicks": [
    {
      "mukhi": 5,
      "label": "5 Mukhi",
      "labelHi": "5 मुखी",
      "planet": {
        "key": "JUPITER",
        "en": "Jupiter",
        "hi": "गुरु"
      },
      "strength": 1,
      "matches": [
        {
          "layer": "numbers",
          "detail": "Jupiter (3): your Mulank 8 (Saturn) is neutral to it; your Bhagyank 1 (Sun) is friendly to it."
        }
      ]
    },
    {
      "mukhi": 4,
      "label": "4 Mukhi",
      "labelHi": "4 मुखी",
      "planet": {
        "key": "MERCURY",
        "en": "Mercury",
        "hi": "बुध"
      },
      "strength": 1,
      "matches": [
        {
          "layer": "numbers",
          "detail": "Mercury (5): your Mulank 8 (Saturn) is friendly to it; your Bhagyank 1 (Sun) is neutral to it."
        }
      ]
    },
    {
      "mukhi": 12,
      "label": "12 Mukhi",
      "labelHi": "12 मुखी",
      "planet": {
        "key": "SUN",
        "en": "Sun",
        "hi": "सूर्य"
      },
      "strength": 1,
      "matches": [
        {
          "layer": "goal",
          "detail": "Traditionally suggested for career, leadership & confidence."
        }
      ]
    }
  ],
  "disclaimer": "These suggestions follow traditional Vedic numerology and astrology beliefs. They are not a prediction, a guarantee of any result, or medical, legal or financial advice. For a personalised reading, please consult our astrologer."
};

export const ambiguousResult = {
  "reportId": "r2",
  "input": {
    "name": "Asha Rao",
    "dob": "1990-01-11",
    "timeOfBirth": null,
    "placeOfBirth": null,
    "concern": null
  },
  "profile": {
    "mulank": 2,
    "mulankPlanet": {
      "key": "MOON",
      "en": "Moon",
      "hi": "चंद्र"
    },
    "bhagyank": 4,
    "bhagyankPlanet": {
      "key": "RAHU",
      "en": "Rahu",
      "hi": "राहु"
    },
    "sameNumber": false
  },
  "friendly": {
    "mulank": [
      1,
      2,
      5
    ],
    "bhagyank": [
      4,
      5,
      6,
      8
    ],
    "common": [
      5
    ],
    "mode": "common"
  },
  "byNumber": [
    {
      "number": 5,
      "planet": {
        "key": "MERCURY",
        "en": "Mercury",
        "hi": "बुध"
      },
      "relations": {
        "mulank": "friend",
        "bhagyank": "friend"
      },
      "score": 4,
      "rudraksha": [
        {
          "mukhi": 4,
          "label": "4 Mukhi",
          "labelHi": "4 मुखी"
        }
      ],
      "reason": "Mercury (5): your Mulank 2 (Moon) is friendly to it; your Bhagyank 4 (Rahu) is friendly to it."
    }
  ],
  "byGoal": null,
  "rashi": {
    "status": "ambiguous",
    "basis": "Moon sign (Janma Rashi), sidereal Lahiri, Indian Standard Time",
    "sign": null,
    "candidates": [
      {
        "key": "mithun",
        "en": "Gemini",
        "hi": "मिथुन",
        "lord": {
          "key": "MERCURY",
          "en": "Mercury",
          "hi": "बुध"
        },
        "mukhi": [
          4
        ]
      },
      {
        "key": "kark",
        "en": "Cancer",
        "hi": "कर्क",
        "lord": {
          "key": "MOON",
          "en": "Moon",
          "hi": "चंद्र"
        },
        "mukhi": [
          2
        ]
      }
    ],
    "changeAt": "15:39"
  },
  "byRashi": null,
  "topPicks": [
    {
      "mukhi": 4,
      "label": "4 Mukhi",
      "labelHi": "4 मुखी",
      "planet": {
        "key": "MERCURY",
        "en": "Mercury",
        "hi": "बुध"
      },
      "strength": 1,
      "matches": [
        {
          "layer": "numbers",
          "detail": "Mercury (5): your Mulank 2 (Moon) is friendly to it; your Bhagyank 4 (Rahu) is friendly to it."
        }
      ]
    }
  ],
  "disclaimer": "These suggestions follow traditional Vedic numerology and astrology beliefs. They are not a prediction, a guarantee of any result, or medical, legal or financial advice. For a personalised reading, please consult our astrologer."
};
