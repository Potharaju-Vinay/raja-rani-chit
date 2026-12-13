/**
 * Server-side multilingual profanity filter covering English, Hindi, and Telugu
 * (both Latin transliteration and native Devanagari / Telugu scripts).
 */

const ENGLISH_BLOCKED = [
  'fuck',
  'fucker',
  'fucking',
  'shit',
  'bullshit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'cock',
  'pussy',
  'cunt',
  'whore',
  'slut',
  'motherfucker',
  'mf',
  'stfu',
  'wtf',
  'idiot',
  'moron',
  'retard',
  'dumbass',
];

const HINDI_BLOCKED_LATIN = [
  'madarchod',
  'bhenchod',
  'behenchod',
  'bhosdike',
  'bhosdi',
  'chutiya',
  'chutiye',
  'harami',
  'kamina',
  'kamine',
  'kutta',
  'kutti',
  'gaand',
  'gandu',
  'randi',
  'lauda',
  'loda',
  'lund',
  'saala',
  'sale',
  'bc',
  'mc',
];

const HINDI_BLOCKED_SCRIPT = [
  'मादरचोद',
  'बहनचोद',
  'भोसड़ी',
  'चूतिया',
  'हरामी',
  'कमीना',
  'गांडू',
  'रंडी',
  'लौड़ा',
];

const TELUGU_BLOCKED_LATIN = [
  'lanjakodaka',
  'lanja',
  'puka',
  'pooka',
  'gudda',
  'modda',
  'sulli',
  'donga',
  'vedhava',
  'pichi',
  'erripuka',
  'erri',
  'dengu',
  'denga',
  'dengutha',
  'kukka',
  'neeyamma',
  'neeamma',
];

const TELUGU_BLOCKED_SCRIPT = [
  'లంజకొడకా',
  'లంజ',
  'పూకా',
  'మొడ్డ',
  'వెధవ',
  'ఎర్రిపూకా',
  'దెంగు',
];

// Wait: in Raja Rani Chit, "donga" is literally the Telugu word for "Chor" (Thief)!
// Remove "donga" from blocked profanity so Telugu players discussing "donga" in game chat aren't blocked!
const BLOCKED_LATIN_SET = new Set(
  [...ENGLISH_BLOCKED, ...HINDI_BLOCKED_LATIN, ...TELUGU_BLOCKED_LATIN].filter(
    (w) => w !== 'donga'
  )
);

const BLOCKED_NATIVE_LIST = [...HINDI_BLOCKED_SCRIPT, ...TELUGU_BLOCKED_SCRIPT];

const ZERO_WIDTH_RE = /[\u200B-\u200D\uFEFF]/g;

function normalizeLatinToken(token: string): string {
  return token
    .toLowerCase()
    .replace(ZERO_WIDTH_RE, '')
    .replace(/@/g, 'a')
    .replace(/0/g, 'o')
    .replace(/1/g, 'i')
    .replace(/3/g, 'e')
    .replace(/4/g, 'a')
    .replace(/5/g, 's')
    .replace(/\$/g, 's')
    .replace(/!/g, 'i')
    .replace(/[^a-z]/g, '')
    .replace(/(.)\1{2,}/g, '$1$1');
}

function collapseAllRepeats(token: string): string {
  return token.replace(/(.)\1+/g, '$1');
}

export function containsProfanity(text: string): boolean {
  const cleaned = text.replace(ZERO_WIDTH_RE, '');

  for (const nativeTerm of BLOCKED_NATIVE_LIST) {
    if (cleaned.includes(nativeTerm)) {
      return true;
    }
  }

  const rawTokens = cleaned.split(/\s+/);
  for (const raw of rawTokens) {
    const norm = normalizeLatinToken(raw);
    if (!norm) continue;
    if (BLOCKED_LATIN_SET.has(norm) || BLOCKED_LATIN_SET.has(collapseAllRepeats(norm))) {
      return true;
    }
  }

  // Also check concatenated obfuscated spaces like "f u c k" or "b c"
  const compact = normalizeLatinToken(cleaned);
  if (compact.length >= 4) {
    for (const bad of BLOCKED_LATIN_SET) {
      if (bad.length >= 4 && compact.includes(bad)) {
        return true;
      }
    }
  }

  return false;
}
