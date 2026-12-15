// Seed catalogue for the consultation funnel. Services are upserted by slug
// (prisma/seedConsultations.js), so re-running it never duplicates rows and
// never overwrites copy the admin has since edited.

const birthChartContent = {
  intro: [
    'Your birth chart is a unique astrological map created from your date, time and place of birth.',
    'A Birth Chart Analysis helps you understand the planetary influences, important houses, strengths, challenges and significant patterns reflected in your horoscope.',
    'Instead of relying on generic predictions, our consultation focuses on your individual birth chart and your specific concerns.'
  ],
  provide: [
    {
      title: 'Complete Birth Chart Analysis',
      description: 'A structured analysis of your horoscope, including:',
      points: ['Ascendant / Lagna', 'Houses and their significance', 'Planetary placements', 'Strength and influence of planets', 'Important planetary combinations', 'Relevant strengths and challenges reflected in the chart']
    },
    {
      title: 'Career & Professional Direction',
      description: 'Understand the astrological factors connected with your professional life.',
      points: ['Career tendencies', 'Professional strengths', 'Suitable areas of work', 'Job-related concerns', 'Business-related tendencies', 'Important career phases', 'Opportunities and challenges indicated by the chart']
    },
    {
      title: 'Marriage & Relationships',
      description: 'Understand the relevant astrological factors connected with relationships and marriage.',
      points: ['Marriage-related indications', 'Relationship patterns', 'Important planetary influences', 'Potential challenges', 'Relevant periods and tendencies', 'Guidance based on your individual horoscope']
    },
    {
      title: 'Finance, Business & Growth',
      description: 'Analyse the planetary and house influences relevant to financial and business matters.',
      points: ['Financial tendencies', 'Business potential', 'Important financial periods', 'Professional growth', 'Decision-making considerations', 'Areas requiring attention']
    },
    {
      title: 'Health & Wellbeing',
      description: 'Understand the astrological factors traditionally associated with wellbeing.',
      points: ['Relevant planetary influences', 'Important houses associated with wellbeing', 'Periods requiring greater attention', 'Traditional astrological guidance and remedies'],
      note: 'Astrology consultation does not replace medical diagnosis, treatment or advice from a qualified healthcare professional.'
    },
    {
      title: 'Important Life Periods',
      description: 'Understand the planetary periods and transits relevant to your life. Where applicable, the consultation may discuss:',
      points: ['Important upcoming periods', 'Major transitions', 'Favourable opportunities', 'Areas requiring caution', 'Significant phases indicated by the horoscope']
    },
    {
      title: 'Personality & Life Patterns',
      description: 'Your birth chart can also provide a framework for understanding:',
      points: ['Natural tendencies', 'Strengths', 'Behavioural patterns', 'Decision-making tendencies', 'Areas of growth', 'Important life themes']
    },
    {
      title: 'Remedies & Guidance',
      description: 'Where relevant, personalised astrological remedies may be suggested based on the analysis. These may include appropriate traditional recommendations and practical guidance related to the planetary influences identified in your horoscope.',
      points: []
    }
  ],
  provideNote: 'In this we will give you a complete horoscope report for the current year which will include all of the above 8 points.',
  analysisSteps: [
    { title: 'Share your birth details', description: 'We require your accurate Date of Birth, Exact Time of Birth and Place of Birth. Accuracy of birth details is important for horoscope analysis.' },
    { title: 'Understand your concern', description: 'Before the consultation you will fill a short form describing your concerns, so you can tell us what you specifically want to understand. This keeps the consultation focused on your actual requirement.' },
    { title: 'Analyse your horoscope', description: 'The selected consultant analyses the relevant components of your birth chart, including planetary positions, houses and applicable astrological factors.' },
    { title: 'Connect the chart with your question', description: 'The analysis is then applied to the specific area you want guidance about. Your consultation is personalised around you and your concern.' },
    { title: 'Personalised guidance', description: 'The consultant explains the relevant observations in a simple and understandable manner and provides guidance based on the analysis.' },
    { title: 'Report & recommendations', description: 'Depending on the consultation package selected, you may receive a personalised analysis, specific guidance, important period analysis, remedies & recommendations and a hand-typed report.' }
  ],
  receive: [
    'Personalised Birth Chart Analysis',
    'Planetary & House Analysis',
    'Concern-specific Guidance',
    'Important Period Analysis',
    'Personalised Recommendations',
    'Remedies, where applicable',
    'Hand-typed Analysis / Report, where included',
    'One-to-one Consultation with the selected consultant (15 minutes)'
  ],
  concernOptions: ['Career', 'Business', 'Job', 'Marriage', 'Relationship', 'Finance', 'Wellbeing', 'Upcoming Period', 'General Life Analysis'],
  closingHeading: 'Your consultation, your chart, your questions.',
  closingText: 'Your birth chart is unique. Your consultation should be unique too. Get your Birth Chart analysed according to your individual horoscope and specific requirement.'
};


// Mobile Number Numerology: the page follows the nine-part journey - who we
// are, how the number is created, how to start, why us, call to action,
// testimonials, what you get, charges, consultants. `testimonials.items` is
// left empty on purpose: real customer stories and photos are added from
// Admin -> Consultations -> Services (the section stays hidden until then).
const mobileNumberContent = {
  sections: ['about', 'process', 'howToStart', 'whyChoose', 'cta', 'testimonials', 'receive', 'charges', 'consultants'],

  about: {
    heading: 'Who are we as Vaidik Vidhya?',
    subheading: 'Vedic wisdom, explained simply and applied to your everyday life.',
    paragraphs: [
      'Vaidik Vidhya™ is the consultation arm of AstroLogical Solutions™. Our consultants bring together Vedic astrology, numerology and Vastu, and explain them in plain language so that you can use them for real decisions.',
      'Your mobile number is the number you use every day - for calls, messages, payments, work and business. In Mobile Number Numerology we study how that number sits with your birth chart and your numerology chart, and help you move to a number that is better aligned with you.'
    ]
  },

  process: {
    heading: 'How we create your personalized mobile number',
    subheading: 'Our 5-step process - from your horoscope and number chart to a SIM delivered at your door.',
    steps: [
      {
        title: 'We study your horoscope and number chart',
        description: 'Your consultant reads your birth chart and your numerology chart, together with your current mobile number, to understand what suits you.'
      },
      {
        title: 'We understand what you want from the number',
        description: 'Career, business, relationships, finances or general balance - your goal decides which numbers we look at.'
      },
      {
        title: 'We shortlist aligned number options',
        description: 'You receive number options that fit your charts and your goal, with the reasoning explained clearly. You choose the one you like.'
      },
      {
        title: 'We help you book the number and SIM',
        description: 'We guide you through booking your chosen number with the telecom operator, including the KYC formalities the operator requires.'
      },
      {
        title: "Your SIM is delivered by the operator's delivery partner, Neolite",
        description: "The SIM is delivered to your address through the operator's delivery partner, Neolite. Once it is activated, you start using your new number."
      }
    ]
  },

  howToStart: {
    heading: 'How to start your number customization',
    subheading: 'Six simple steps from this page to your first consultation.',
    steps: [
      { title: 'Select Mobile Number Analysis', description: 'You are already on the right page - choose this consultation.' },
      { title: 'Choose your consultant', description: "Review each consultant's profile, experience and fee." },
      { title: 'Pick a date and time', description: 'Choose any free slot that suits you.' },
      { title: 'Share your details', description: 'Enter your date, time and place of birth, your current mobile number and what you want from the new number.' },
      { title: 'Pay securely online', description: 'Review your booking and pay through our secure payment gateway.' },
      { title: 'Get your confirmation', description: 'Your booking confirmation arrives right after payment, and your consultation begins at the chosen time.' }
    ]
  },

  whyChoose: {
    heading: 'Why choose Vaidik Vidhya?',
    subheading: 'What makes our approach to mobile numbers different.',
    points: [
      { title: 'Your charts, not just the number', description: 'We read your birth chart and numerology chart together with the number, instead of judging a number in isolation.' },
      { title: 'One-to-one with a real consultant', description: 'You speak directly with the consultant you choose, and your questions are answered in simple language.' },
      { title: 'A clear, step-by-step process', description: 'You always know what happens next - from analysis to number selection, booking and SIM delivery.' },
      { title: 'Support until the SIM reaches you', description: 'We stay with you through booking the number and the delivery of your SIM.' },
      { title: 'Transparent fees, secure payment', description: "The consultant's fee is shown before you book, and payment is handled by a secure gateway." },
      { title: 'Honest guidance', description: 'Numerology is a traditional system of belief. We guide you with care and never promise specific outcomes.' }
    ]
  },

  cta: {
    heading: 'Ready to find a number that suits you?',
    text: 'Share your details and our team will reach out, or go ahead and book your consultation and pay online right now.',
    formHeading: 'Share your details',
    formText: 'Tell us a little about yourself and we will get back to you.',
    bookLabel: 'Book & pay online'
  },

  testimonials: {
    heading: 'Stories from our customers',
    subheading: 'Tap "Read about" to read their experience in their own words.',
    items: []
  },

  receiveHeading: 'What you will get in our consultation',
  receiveSubheading: 'A complete, personalised look at your mobile number and what suits you better:',
  receive: [
    'Analysis of your current mobile number against your birth chart and numerology chart',
    'Clear explanation of what is working and what is not, in simple language',
    'Aligned number options shortlisted for your goal',
    'Step-by-step guidance for booking the number you choose and its KYC',
    "SIM delivery to your address through the operator's delivery partner, Neolite",
    "One-to-one consultation with the consultant you select (duration shown on the consultant's profile)"
  ],

  charges: {
    heading: 'Consultation charges',
    subheading: 'Simple and shown before you book.',
    paragraphs: [
      "The consultation fee depends on the consultant you choose and the scope of the consultation. The fee is shown on each consultant's profile, before you pay.",
      "Telecom charges, KYC requirements and the SIM, plan or recharge costs of the new number are set by the telecom operator and are separate from the consultation fee. Please check availability and the operator's terms before changing your number."
    ]
  },

  consultantsSection: {
    heading: 'Choose your consultant and book your consultation',
    subheading: 'Select the consultant you would like to consult with, pick a slot and pay securely.'
  }
};

const genericContent = (title) => ({
  intro: [
    `${title} is a one-to-one consultation with the consultant of your choice, focused on your individual details and your specific concern.`,
    'Share your details, pick a consultant and a convenient slot, and pay securely online to confirm your booking.'
  ],
  provide: [],
  analysisSteps: [],
  receive: ['Personalised guidance for your concern', 'One-to-one consultation with the selected consultant'],
  concernOptions: [],
  closingHeading: 'Your consultation, your questions.',
  closingText: 'Choose your consultant, pick a slot and book in a few minutes.'
});

const svc = (category, slug, title, shortDescription, sortOrder, content) => ({
  category,
  slug,
  title,
  shortDescription,
  sortOrder,
  content: content || genericContent(title)
});

const services = [
  // A. Astrology
  svc('astrology', 'birth-chart-analysis', 'Birth Chart Analysis', 'Understand your birth chart and your life patterns, with guidance for your specific concern.', 1, birthChartContent),
  svc('astrology', 'career-business-job', 'Career, Business & Job', 'Astrological guidance on career direction, business decisions and job-related concerns.', 2),
  svc('astrology', 'marriage-relationships', 'Marriage & Relationships', 'Understand marriage and relationship indications in your horoscope.', 3),
  svc('astrology', 'health-wellbeing', 'Health & Wellbeing', 'Traditional astrological insight into periods and influences linked with wellbeing.', 4),
  svc('astrology', 'yearly-prediction-report', 'Hand-typed Yearly Prediction', 'A hand-typed prediction and suggestion report for your year ahead.', 5),
  svc('astrology', 'remedies-guidance', 'Remedies & Guidance', 'Personalised traditional remedies and practical guidance based on your chart.', 6),

  // B. Numerology
  svc('numerology', 'mobile-number-analysis', 'Mobile Number Analysis', 'Find out how your mobile number vibrates with your numbers.', 1, mobileNumberContent),
  svc('numerology', 'name-correction', 'Name Correction', 'Numerology-based correction of your name.', 2),
  svc('numerology', 'new-born-name-suggestion', 'New-Born Child Name Suggestion', 'Name suggestions for your new-born aligned with numerology.', 3),
  svc('numerology', 'business-brand-name-correction', 'Business & Brand Name Correction', 'Analyse and correct your existing business or brand name.', 4),
  svc('numerology', 'business-brand-name-suggestion', 'Business & Brand Name Suggestion', 'Fresh business and brand name suggestions aligned with your numbers.', 5),
  svc('numerology', 'astro-numerology-mobile-number', 'Astro-Numerologically Aligned Mobile Number', 'A customised mobile number aligned with your astro-numerology.', 6),
  svc('numerology', 'event-prediction', 'Prediction of Event', 'Numerology-based prediction for an important event.', 7),
  svc('numerology', 'numerology-report', 'Hand-typed Numerology Report', 'A detailed hand-typed numerology report.', 8),

  // C. Vastu
  svc('vastu', 'home-vastu', 'Home Vastu', 'Vastu analysis and remedies for your home.', 1),
  svc('vastu', 'office-business-vastu', 'Office & Business Vastu', 'Vastu guidance for your office or business premises.', 2),
  svc('vastu', 'factory-commercial-vastu', 'Factory & Commercial Vastu', 'Vastu planning for factories and commercial spaces.', 3),
  svc('vastu', 'sixteen-direction-grid', '16 Direction Griding Service', 'Detailed 16-zone direction grid analysis of your space.', 4),
  svc('vastu', 'vastu-remedies', 'Vastu Remedies', 'Practical Vastu remedies without major structural changes.', 5),
  svc('vastu', 'space-energy-analysis', 'Space Energy Analysis', 'Analysis of the energy of your space.', 6)
];

module.exports = { services, genericContent };
