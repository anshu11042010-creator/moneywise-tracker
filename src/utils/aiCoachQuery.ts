export type CoachQuestionCategory =
  | 'personal_finance'
  | 'financial_education'
  | 'general_conversation'
  | 'app_help';

export type CoachLanguage = 'english' | 'hinglish' | 'hindi';

export interface CoachHistoryTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface CoachQueryAnalysis {
  normalizedMessage: string;
  language: CoachLanguage;
  explicitLanguageRequest: CoachLanguage | null;
  category: CoachQuestionCategory;
  isGreeting: boolean;
  isCapabilitiesQuery: boolean;
  isFollowUp: boolean;
  isRepeatOrSimplifyRequest: boolean;
  isUnclear: boolean;
  needsPersonalFinancialContext: boolean;
}

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

const HINGLISH_TOKENS = new Set([
  'kya',
  'kaise',
  'kese',
  'kaisa',
  'kaisi',
  'kitna',
  'kitne',
  'kitni',
  'kyun',
  'kyu',
  'kyon',
  'kahan',
  'kaha',
  'kab',
  'kaun',
  'mera',
  'mere',
  'meri',
  'mujhe',
  'mujhko',
  'main',
  'maine',
  'hum',
  'tum',
  'aap',
  'aapka',
  'aapke',
  'paas',
  'paisa',
  'paise',
  'kharch',
  'kharcha',
  'bacha',
  'bache',
  'bachau',
  'bachane',
  'bachat',
  'batao',
  'bataiye',
  'samjhao',
  'samajh',
  'nahi',
  'nhi',
  'na',
  'haan',
  'ha',
  'hai',
  'hain',
  'ho',
  'hota',
  'hoti',
  'hoga',
  'hogi',
  'aur',
  'agar',
  'ab',
  'abhi',
  'mein',
  'me',
  'par',
  'pe',
  'se',
  'ke',
  'ki',
  'ka',
  'ko',
  'kar',
  'karo',
  'kare',
  'karen',
  'karna',
  'karu',
  'karun',
  'banate',
  'banao',
  'banana',
  'pichhle',
  'pichle',
  'dobara',
  'phir',
  'fir',
  'mahine',
  'mahina',
  'aaj',
  'kal',
  'zyada',
  'jyada',
  'kam',
  'ek',
  'koi',
  'aaya',
  'aya',
  'sakte',
  'sakta',
  'sakti',
  'chahiye',
  'chaahiye',
  'rha',
  'raha',
  'rahi',
  'hafte',
  'hafta',
]);

function tokenizeWords(input: string): string[] {
  return input
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s₹]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function detectCoachLanguage(message: string): {
  language: CoachLanguage;
  explicitLanguageRequest: CoachLanguage | null;
} {
  const lower = message.toLowerCase();

  let explicitLanguageRequest: CoachLanguage | null = null;
  if (
    /\b(simple\s+hindi|hindi\s+mein|hindi\s+me|in\s+hindi|shuddh\s+hindi)\b/i.test(lower) ||
    /सरल\s*हिंदी|हिंदी\s*में/.test(message)
  ) {
    explicitLanguageRequest = 'hindi';
  } else if (/\b(in\s+hinglish|hinglish\s+mein|hinglish\s+me)\b/i.test(lower)) {
    explicitLanguageRequest = 'hinglish';
  } else if (/\b(in\s+english|english\s+mein|english\s+me)\b/i.test(lower)) {
    explicitLanguageRequest = 'english';
  }

  if (explicitLanguageRequest) {
    return {
      language: explicitLanguageRequest,
      explicitLanguageRequest,
    };
  }

  if (DEVANAGARI_REGEX.test(message)) {
    return { language: 'hindi', explicitLanguageRequest: null };
  }

  const tokens = tokenizeWords(message);
  let hinglishHits = 0;
  for (const token of tokens) {
    if (HINGLISH_TOKENS.has(token)) {
      hinglishHits += 1;
    }
  }

  if (hinglishHits >= 1) {
    return { language: 'hinglish', explicitLanguageRequest: null };
  }

  return { language: 'english', explicitLanguageRequest: null };
}

function historyMentionsPersonalFinance(history: CoachHistoryTurn[]): boolean {
  const recentText = history
    .slice(-6)
    .map((h) => h.content.toLowerCase())
    .join(' ');
  return /(₹|\b(my\s+balance|your\s+balance|current\s+balance|my\s+budget|your\s+budget|remaining\s+budget|my\s+spending|your\s+spending|my\s+expenses|your\s+expenses|my\s+goals?|your\s+goals?|available\s+to\s+allocate|this\s+month|last\s+month|mere\s+paas|mera\s+balance|mera\s+budget|mera\s+goal|is\s+mahine|kharch\s+kiye|bache\s+hain|aapke\s+paas|aapne|savings\s+plan|extra\s+bachau|no-?spend\s+streak)\b|मेरे\s*पास|इस\s*महीने|खर्च\s*किए|बचे\s*हैं|आपने)/i.test(
    recentText
  );
}

export function analyzeCoachQuery(
  message: string,
  history: CoachHistoryTurn[] = []
): CoachQueryAnalysis {
  const normalizedMessage = message.replace(/\s+/g, ' ').trim();
  const lower = normalizedMessage.toLowerCase();
  const tokens = tokenizeWords(normalizedMessage);
  const { language, explicitLanguageRequest } = detectCoachLanguage(normalizedMessage);

  const isGreeting =
    /^(hi+|hello+|hey+|hlo+|namaste|namaskar|good\s+(morning|afternoon|evening)|hello\s+coach|hi\s+coach|hey\s+coach|kaise\s+ho|how\s+are\s+you)[\s!?.]*$/i.test(
      normalizedMessage
    ) || /^(नमस्ते|नमस्कार|हैलो|हेलो)[\s!?.।]*$/i.test(normalizedMessage);

  const isCapabilitiesQuery =
    /\b(what\s+can\s+you\s+do|who\s+are\s+you|how\s+can\s+you\s+help|your\s+capabilities|tum\s+kya\s+kar\s+sakte|aap\s+kya\s+kar\s+sakte|kya\s+kya\s+kar\s+sakte|kya\s+help\s+kar\s+sakte)\b/i.test(
      lower
    ) || /आप\s+क्या\s+कर\s+सकते|तुम\s+क्या\s+कर\s+सकते/.test(normalizedMessage);

  const isRepeatOrSimplifyRequest =
    /\b(samajh\s+nahi\s+aaya|samajh\s+nhi\s+aya|dobara\s+samjhao|phir\s+se\s+samjhao|fir\s+se\s+samjhao|pichhle\s+question|pichle\s+question|last\s+answer|previous\s+answer|explain\s+again|repeat\s+that|simplify|simpler\s+words|didn'?t\s+understand|did\s+not\s+understand)\b/i.test(
      lower
    ) || /समझ\s*नहीं\s*आया|दोबारा\s*समझाओ/.test(normalizedMessage);

  const isFollowUp =
    isRepeatOrSimplifyRequest ||
    (history.length > 0 &&
      /^(aur|and|but|lekin|par|toh|to|what\s+about|how\s+about|kaise|kese|why|kyun|kyu|kyon|how|aur\s+agar|what\s+if|agar\s+main|if\s+i|more\s+details|detail\s+mein|more|example|examples)\b/i.test(
        lower
      ));

  const isAppHelp =
    (/\b(moneywise|app|dashboard|transactions?\s+page|goals?\s+page|analytics\s+page|settings?\s+page|simulator|what-?if|badges?|milestones?|sidebar|history\s+panel|chat\s+history|add\s+entry|new\s+savings\s+goal|localstorage)\b/i.test(
      lower
    ) &&
      /\b(how\s+to|how\s+do\s+i|how\s+can\s+i|kaise\s+(banate|banaye|banau|add|create|use|dekhein|dekhe|dekhun|set|delete|edit|nikale|unlock|kare|karein|karna)|kahan|where\s+(is|are|does)|where\s+can\s+i|kya\s+hai|feature|explain|work|works|store|stored|safe|privacy|data)\b/i.test(
        lower
      )) ||
    /\b(moneywise\s+(mein|me)\s+.*(kaise|how|kahan|where))\b/i.test(lower) ||
    /\b((goal|goals|transaction|transactions|entry|budget)\s+(kaise\s+(banate|banaye|add\s+kare|add\s+karein|set\s+kare|set\s+karein|delete\s+kare|edit\s+kare)))\b/i.test(
      lower
    ) ||
    /\bhow\s+(do|can)\s+i\s+(add|create|set|delete|edit|track|use)\s+(a\s+|an\s+|my\s+)?(transaction|entry|expense|income|goal|budget|simulator|badge|badges|moneywise)\b/i.test(
      lower
    );

  const asksAboutOwnLedgerNumbers =
    /\b(mere\s+paas|mera\s+(current\s+|total\s+)?(balance|budget|goal|kharch)|meri\s+(total\s+)?(income|bachat|savings)|mere\s+goals|kitne\s+paise|kitna\s+kharch|kitni\s+income|kitna\s+balance|how\s+much\s+(money|do\s+i|did\s+i|have\s+i)|my\s+(current\s+|total\s+|monthly\s+|remaining\s+)?(balance|income|budget|goal|goals|spending|expense|expenses|savings)|following\s+my\s+budget|remaining\s+budget|current\s+balance|total\s+income|total\s+expenses)\b/i.test(
      lower
    ) ||
    /मेरे\s*पास|मेरा\s*बजट|मेरी\s*(कुल\s*)?(बचत|आय|कमाई)|मेरा\s*लक्ष्य|कितना\s*खर्च|कितने\s*पैसे/.test(
      normalizedMessage
    );

  const hasFinanceConceptKeyword =
    /\b(budget|budgeting|saving|savings|invest|investing|investment|compound\s+interest|simple\s+interest|emergency\s+fund|inflation|mutual\s+fund|sip|50-?30-?20|needs\s+vs\s+wants|pocket\s+money|interest|expense|expenses|income|financial\s+literacy|debt|credit|loan|fd|fixed\s+deposit|recurring\s+deposit|asset|liability|net\s+worth|money\s+management)\b/i.test(
      lower
    ) ||
    /बजट|बजटिंग|बचत|निवेश|मुद्रास्फीति|ब्याज|आपातकालीन|खर्च|आय/.test(normalizedMessage);

  const isConceptDefinition =
    hasFinanceConceptKeyword &&
    (/\b(kya\s+hota\s+hai|kya\s+hoti\s+hai|kya\s+hote\s+hain|what\s+is|what\s+are|define|meaning\s+of|difference\s+between|fark\s+kya|antar\s+kya|explain|teach|samjhao|batao|rule|vs)\b/i.test(
      lower
    ) ||
      /क्या\s*होता\s*है|क्या\s*होती\s*है|क्या\s*अंतर|समझाओ|बताओ|क्या\s*है/.test(
        normalizedMessage
      ) ||
      /\b(compound\s+interest|emergency\s+fund|inflation|mutual\s+fund|sip|saving\s+vs\s+investing|50-?30-?20|needs\s+vs\s+wants)\b/i.test(
        lower
      ));

  const isPersonalFinanceQuery =
    /\b(balence|balance|left|bache|bacha|bachau|bachane|paise|kharch|kharcha|spend|spent|spending|expense|expenses|income|salary|earn|earned|earning|pocket\s+money|budjet|budget|goal|goals|save|saving|savings|daily|reduce|plan|allocated|available|streak|no-?spend|category|categories|afford|extra\s+bachau|compare|comparison|last\s+month|this\s+month|this\s+week|daily\s+target|food|travel|shopping|entertainment|education|health|bills|freelance|gift)\b/i.test(
      lower
    ) ||
    /बचे|खर्च|बजट|पैसे|बचत|बचा|लक्ष्य|कमाई|आय|बैलेंस|रोज़|रोज/.test(normalizedMessage);

  let category: CoachQuestionCategory = 'general_conversation';
  let needsPersonalFinancialContext = false;

  if (isGreeting || isCapabilitiesQuery || isRepeatOrSimplifyRequest) {
    category = 'general_conversation';
    needsPersonalFinancialContext =
      isRepeatOrSimplifyRequest && historyMentionsPersonalFinance(history);
  } else if (isAppHelp && !asksAboutOwnLedgerNumbers) {
    category = 'app_help';
    needsPersonalFinancialContext = false;
  } else if (isConceptDefinition && !asksAboutOwnLedgerNumbers) {
    category = 'financial_education';
    needsPersonalFinancialContext = false;
  } else if (isPersonalFinanceQuery || asksAboutOwnLedgerNumbers) {
    category = 'personal_finance';
    needsPersonalFinancialContext = true;
  } else if (isFollowUp && history.length > 0) {
    category = historyMentionsPersonalFinance(history)
      ? 'personal_finance'
      : 'general_conversation';
    needsPersonalFinancialContext = category === 'personal_finance';
  }

  const hasAlphanumericMeaning = tokens.some((t) => t.length >= 2);
  const isUnclear =
    !isGreeting &&
    !isCapabilitiesQuery &&
    !isFollowUp &&
    (!hasAlphanumericMeaning ||
      /^(test|testing|ok|okay|hmm+|hm+|\?+|\.+|abc|xyz|nothing|idk)[\s!?.]*$/i.test(
        normalizedMessage
      ));

  return {
    normalizedMessage,
    language,
    explicitLanguageRequest,
    category,
    isGreeting,
    isCapabilitiesQuery,
    isFollowUp,
    isRepeatOrSimplifyRequest,
    isUnclear,
    needsPersonalFinancialContext,
  };
}

export function validateCoachResponse(rawText: string): string {
  const cleaned = rawText
    .replace(/\u0000/g, '')
    .replace(/VERIFIED_FINANCIAL_SNAPSHOT\s*:\s*\{[\s\S]*$/i, '')
    .trim();
  return cleaned;
}
