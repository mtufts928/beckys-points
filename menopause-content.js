/*
 * Plain-language, non-medical menopause tips with their sources.
 * Checked December 8, 2026. No supplements, no hormone advice, no protein targets.
 */
export const CHECKED_ON = 'December 8, 2026';

export const SOURCES = {
  niaHot: { title: 'Hot Flashes: What Can I Do?', org: 'National Institute on Aging (NIH)', url: 'https://www.nia.nih.gov/health/menopause/hot-flashes-what-can-i-do' },
  niaSleep: { title: 'Sleep Problems and Menopause: What Can I Do?', org: 'National Institute on Aging (NIH)', url: 'https://www.nia.nih.gov/health/menopause/sleep-problems-and-menopause-what-can-i-do' },
  nams: { title: 'The 2023 nonhormone therapy position statement of The Menopause Society', org: 'The Menopause Society (formerly NAMS)', url: 'https://menopause.org/wp-content/uploads/professional/2023-nonhormone-therapy-position-statement.pdf' },
  owh: { title: 'Menopause symptoms and relief', org: "Office on Women's Health (HHS), page updated October 19, 2026", url: 'https://womenshealth.gov/menopause/menopause-symptoms-and-relief' },
  acog: { title: 'Staying Active: Physical Activity and Exercise', org: 'American College of Obstetricians and Gynecologists (ACOG)', url: 'https://www.acog.org/womens-health/faqs/staying-active-physical-activity-and-exercise' },
  nkf: { title: 'Stage G2 chronic kidney disease (CKD)', org: 'National Kidney Foundation, page updated July 17, 2026', url: 'https://www.kidney.org/kidney-topics/stage-g2-chronic-kidney-disease-ckd' },
};

export const KIDNEY_NOTE = 'Because of your kidneys, please ask your doctor before you start any supplement, herbal product, soy pill or change in how you eat for menopause. Some of these can be hard on kidneys. This page gives general tips only. It does not tell you what to take or how much protein to eat.';

export const TIPS = [
  { id: 'cool', title: 'Keep cool, especially at night',
    text: 'Dress in light layers you can take off. Keep the bedroom cool, use a fan, and take small sips of cold water when a hot flash starts.',
    evidence: 'These are comfort steps. Small studies have not shown that they lower how many hot flashes you get, but many women find them helpful.', src: ['niaHot', 'niaSleep', 'nams'] },
  { id: 'sleep', title: 'Protect your sleep',
    text: 'Go to bed and get up at about the same time every day. Keep the room cool and dark, wind down without screens, skip big meals and long naps late in the day, and avoid caffeine later in the day.',
    evidence: 'Night sweats, mood and bladder changes can all disturb sleep. If sleep stays poor, tell your doctor.', src: ['niaSleep', 'owh'] },
  { id: 'move', title: 'Move most days, and add some strength',
    text: 'Walking counts. Muscle-strengthening on two days a week (light weights, stretchy bands or body-weight moves) helps keep bones and muscles strong after menopause. Start gently.',
    evidence: 'ACOG suggests about 150 minutes of moderate activity a week plus strengthening. Research has not proven that exercise reduces hot flashes. It is still good for your overall health. Ask your doctor what is safe for you.', src: ['acog', 'nams'] },
  { id: 'protein', title: 'Include a lean protein at meals',
    text: 'Fish, chicken, eggs and other lean proteins at breakfast, lunch and dinner help you feel full and keep muscles working. Spread out what you normally eat, in the amount your doctor or dietitian suggests.',
    evidence: 'Do not raise your protein on your own. With kidney disease, the right amount is personal to you.', src: ['nkf'] },
  { id: 'water', title: 'Sip water through the day',
    text: 'Small sips of water through the day are easier than a lot at once. A cold sip at the start of a hot flash may help you feel cooler.',
    evidence: 'If your doctor gave you a fluid limit, follow that limit. You can enter it in Settings.', src: ['niaHot'] },
  { id: 'alcohol', title: 'Notice alcohol and caffeine',
    text: 'Both can disturb sleep, and some women notice they set off hot flashes. Use the notes box in your daily log to write down when you had them, then see if your own pattern shows a link.',
    evidence: 'Large studies have not proven that cutting them out reduces hot flashes, so this is a personal experiment.', src: ['niaSleep', 'nams'] },
  { id: 'doctor', title: 'Bring your log to appointments',
    text: 'Your weekly summary shows your doctor what is really happening. Treatments for hot flashes and other symptoms do exist, including medicines. Which one is right is a decision for you and your doctor.',
    evidence: 'This app does not recommend any medicine, hormone or supplement.', src: ['owh'] },
];
