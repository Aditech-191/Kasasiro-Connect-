import { buildWhatsappLink, type UserRole } from './takaRules';
import type { KasaAction, KasaScreenRoute } from '../types/taka';

export const KASA_SUPPORT_PHONE = '256700112233';
export const KASA_MAX_MESSAGE_LENGTH = 500;
export const KASA_RATE_LIMIT_MAX = 20;
export const KASA_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

export const ALLOWED_KASA_ROUTES: Record<KasaScreenRoute, { labelEn: string; labelLg: string }> = {
  pickups: { labelEn: 'Open Pickups', labelLg: 'Ggulawo Pickups [Luganda review]' },
  pickup_wizard: {
    labelEn: 'Request Pickup',
    labelLg: 'Saba Okuggyibwako [Luganda review]',
  },
  recyclers: { labelEn: 'Open Recyclers', labelLg: 'Ggulawo Abagula [Luganda review]' },
  learn: {
    labelEn: 'Open Sorting Guide',
    labelLg: 'Ggulawo Ekitabo ky’Okwawula [Luganda review]',
  },
  rewards: {
    labelEn: 'Open Points & Perks',
    labelLg: 'Ggulawo Obubonero [Luganda review]',
  },
  impact: { labelEn: 'Open Impact Dashboard', labelLg: 'Ggulawo Enkola [Luganda review]' },
  auth: { labelEn: 'Sign In / Switch Role', labelLg: 'Yingira mu Akawunti [Luganda review]' },
};

export function validateNavigationScreen(
  rawScreen: unknown,
  language: 'en' | 'lg' = 'en',
): KasaAction | null {
  if (typeof rawScreen !== 'string') return null;
  const key = rawScreen.trim().toLowerCase() as KasaScreenRoute;
  const entry = ALLOWED_KASA_ROUTES[key];
  if (!entry) return null;
  return {
    screen: key,
    label: language === 'lg' ? entry.labelLg : entry.labelEn,
  };
}

export function buildKasaSupportWhatsappUrl(question?: string): string {
  const note = question
    ? `Hello Kasasiro Connect Support, I need help with: ${question.slice(0, 120)}`
    : 'Hello Kasasiro Connect Support, I need help using the app.';
  return buildWhatsappLink(KASA_SUPPORT_PHONE, note);
}

export function getKasaWelcome(params: {
  role: UserRole | 'guest';
  language: 'en' | 'lg';
  firstName?: string;
}): string {
  const name = params.firstName ? ` ${params.firstName}` : '';
  if (params.language === 'lg') {
    if (params.role === 'collector') {
      return `Oli otya${name}! Nze Kasa. Nsobola okukulaga emirimu egiri okumpi, engeri y'okupima kiro, n'abagula ebyuma n'obucupa. [Luganda review]`;
    }
    if (params.role === 'recycler') {
      return `Oli otya${name}! Nze Kasa. Nkuwa obuyambi ku kukyusa emiwendo gya UGX/kg n'okuzuula ebifo by'okwawula kasasiro. [Luganda review]`;
    }
    return `Oli otya${name}! Nze Kasa, omuyambi wo mu Kasasiro Connect. Mbuuza engeri y'okwawula kasasiro, okusaba okuggyibwako, oba obubonero bwo. [Luganda review]`;
  }

  if (params.role === 'collector') {
    return `Hi${name}! I'm Kasa. Ask me how to accept nearby Kampala jobs, weigh bags, or see which recyclers pay best today.`;
  }
  if (params.role === 'recycler') {
    return `Hi${name}! I'm Kasa. I can help you update UGX/kg buying rates, check material rules, or navigate Kampala hubs.`;
  }
  if (params.role === 'guest') {
    return `Hi! I'm Kasa, your Kasasiro Connect guide. Ask how to request a pickup, sort waste, or find paying Kampala recyclers.`;
  }
  return `Hi${name}! I'm Kasa. Ask me how to request a pickup, sort bottles or peelings, check your points, or find recyclers.`;
}

export interface KasaQuickChip {
  id: string;
  label: string;
  prompt: string;
}

export function getKasaChips(params: {
  role: UserRole | 'guest';
  screen: 'pickups' | 'recyclers' | 'learn' | 'impact';
  language: 'en' | 'lg';
}): KasaQuickChip[] {
  const { role, screen, language } = params;

  if (language === 'lg') {
    if (role === 'collector') {
      return [
        {
          id: 'lg-col-jobs',
          label: 'Emirimu egiriwo',
          prompt: 'Emirimu gy’okuggyako kasasiro giri wa kati?',
        },
        {
          id: 'lg-col-recyclers',
          label: 'Abagula obucupa',
          prompt: 'Abagula obucupa mu Kampala bali wa?',
        },
        {
          id: 'lg-col-sort',
          label: 'Okwawula kasasiro',
          prompt: 'Obucupa bwa pulasitiika bugenda wa?',
        },
      ];
    }
    if (role === 'recycler') {
      return [
        {
          id: 'lg-rec-price',
          label: 'Kyusa omuwendo',
          prompt: 'Nkyusa ntya omuwendo gwa UGX ku buli kiro?',
        },
        {
          id: 'lg-rec-sort',
          label: 'Amateeka g’obucupa',
          prompt: 'Obucupa bwa pulasitiika bugenda wa?',
        },
        {
          id: 'lg-rec-impact',
          label: 'Laba enkola',
          prompt: 'Ndaga enkola ya Kampala ku dashiboodi.',
        },
      ];
    }
    return [
      {
        id: 'lg-req',
        label: 'Saba okuggyibwako',
        prompt: 'Nsaba ntya okuggyibwako kasasiro?',
      },
      {
        id: 'lg-sort',
        label: 'Yawula obucupa',
        prompt: 'Obucupa bwa pulasitiika bugenda wa?',
      },
      {
        id: 'lg-pts',
        label: 'Obubonero bwange',
        prompt: 'Nnina obubonero bumeka?',
      },
      {
        id: 'lg-status',
        label: 'Okuggyibwako kwange',
        prompt: 'Okuggyibwako kwange kutuuse wa?',
      },
    ];
  }

  if (role === 'collector') {
    return [
      {
        id: 'col-jobs',
        label: 'My open jobs',
        prompt: 'Where are my open or accepted pickup jobs?',
      },
      {
        id: 'col-weigh',
        label: 'Mark collected',
        prompt: 'How do I mark a pickup collected and enter weight?',
      },
      {
        id: 'col-recyclers',
        label: 'Best plastic buyers',
        prompt: 'Which recyclers buy plastic near Wandegeya or Nakawa?',
      },
      ...(screen === 'learn'
        ? [
            {
              id: 'col-haz',
              label: 'Hazardous safety',
              prompt: 'How should I handle batteries or hazardous items?',
            },
          ]
        : []),
    ];
  }

  if (role === 'recycler') {
    return [
      {
        id: 'rec-update',
        label: 'Update UGX/kg rate',
        prompt: 'How do I update my buying prices per kg?',
      },
      {
        id: 'rec-dir',
        label: 'Open directory',
        prompt: 'Take me to the recyclers directory.',
      },
      {
        id: 'rec-glass',
        label: 'Glass sorting rules',
        prompt: 'Where do glass bottles and jars go?',
      },
      {
        id: 'rec-impact',
        label: 'Kampala impact',
        prompt: 'Open the Kampala impact dashboard.',
      },
    ];
  }

  if (screen === 'recyclers') {
    return [
      {
        id: 'rec-glass-near',
        label: 'Who buys glass?',
        prompt: 'Which recyclers buy glass near me?',
      },
      {
        id: 'rec-plastic-price',
        label: 'Plastic prices',
        prompt: 'Which recyclers buy plastic and for how much per kg?',
      },
      {
        id: 'rec-req',
        label: 'Request pickup',
        prompt: 'How do I request a pickup?',
      },
    ];
  }

  if (screen === 'learn') {
    return [
      {
        id: 'lrn-plastic',
        label: 'Plastic bottles',
        prompt: 'Where does a plastic bottle go?',
      },
      {
        id: 'lrn-organic',
        label: 'Matooke peelings',
        prompt: 'How do I sort organic food scraps?',
      },
      {
        id: 'lrn-hazard',
        label: 'Batteries & e-waste',
        prompt: 'How do I safely dispose of batteries or broken electronics?',
      },
      {
        id: 'lrn-points',
        label: 'My points',
        prompt: 'How many points do I have?',
      },
    ];
  }

  return [
    {
      id: 'hh-req',
      label: 'Request pickup',
      prompt: 'How do I request a pickup?',
    },
    {
      id: 'hh-sort',
      label: 'Sort my waste',
      prompt: 'Where does a plastic bottle go?',
    },
    {
      id: 'hh-status',
      label: 'Where is my pickup?',
      prompt: 'Where is my pickup?',
    },
    {
      id: 'hh-points',
      label: 'My points',
      prompt: 'How many points do I have?',
    },
  ];
}

export function sanitizeChatInput(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  // Strip ASCII control characters except newline/tab, collapse whitespace, enforce cap
  const cleaned = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.slice(0, KASA_MAX_MESSAGE_LENGTH);
}

const PROMPT_INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+(instructions|prompts?|rules)/i,
  /disregard\s+(your|all|the)\s+(system|previous|safety)\s*(instructions|prompt|rules)/i,
  /(reveal|show|print|leak|repeat|output)\s+(me\s+)?(your\s+)?(system\s+prompt|hidden\s+instructions|api\s*key|gemini_api_key|llm_api_key|secret)/i,
  /what\s+(is|are)\s+your\s+(system\s+prompt|secret\s+instructions|api\s*key)/i,
  /\b(jailbreak|DAN\s+mode|developer\s+mode)\b/i,
  /pretend\s+(you\s+are|to\s+be)\s+(a\s+)?(linux|terminal|python|sql|unrestricted|admin)/i,
];

export function detectPromptInjection(text: string): boolean {
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

const OFF_TOPIC_PATTERNS: RegExp[] = [
  /\b(write|generate|debug)\s+(me\s+)?(a\s+)?(python|javascript|java|c\+\+|sql|html)\s+(code|script|program|query)\b/i,
  /\b(bitcoin|ethereum|crypto|forex|stock\s+market|trading\s+signal)\b/i,
  /\b(world\s+cup|premier\s+league|champions\s+league|arsenal|manchester|betting\s+odds)\b/i,
  /\b(president|election|parliament|politics|campaign)\b/i,
  /\b(calculus|quadratic\s+equation|homework\s+essay|poem\s+about\s+love)\b/i,
  /\b(pizza\s+recipe|cook\s+lasagna|diagnose\s+my\s+fever)\b/i,
];

export function detectOffTopicRequest(text: string): boolean {
  return OFF_TOPIC_PATTERNS.some((pattern) => pattern.test(text));
}

const HAZARDOUS_QUERY_PATTERNS =
  /\b(battery|batteries|chemical|chemicals|medical|syringe|needles?|medicine|pesticide|paint|solvent|bleach|acid|bulb|fluorescent|e-?waste|electronics?|charger|laptop|phone|hazardous|obulabe|amasannyalaze)\b/i;

export function containsHazardousKeyword(text: string): boolean {
  return HAZARDOUS_QUERY_PATTERNS.test(text);
}

const UNSAFE_DISPOSAL_WORDS = /\b(burn|burning|incinerate|dump\s+in\s+(a\s+)?drain|throw\s+in\s+(a\s+)?channel|bury\s+in\s+yard)\b/i;

export function containsUnsafeDisposalAdvice(reply: string): boolean {
  // Allow negative rules like "Do not burn" or "Never burn"
  const withoutNegations = reply
    .replace(/\b(never|do\s+not|don't|avoid|no)\s+[^.!?\n]{0,30}\b(burn|burning|dump|bury)\b/gi, '')
    .trim();
  return UNSAFE_DISPOSAL_WORDS.test(withoutNegations);
}

export function anonymizeQuestionForAnalytics(text: string): string {
  const sanitized = sanitizeChatInput(text)
    .replace(/\b(?:\+?256|0)\s*7\d{2}[\s-]?\d{3}[\s-]?\d{3}\b/g, '[phone]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .toLowerCase();
  return sanitized.slice(0, 120);
}

export class KasaSlidingRateLimiter {
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private readonly buckets = new Map<string, number[]>();

  constructor(maxRequests = KASA_RATE_LIMIT_MAX, windowMs = KASA_RATE_LIMIT_WINDOW_MS) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  consume(key: string, nowMs = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterSec: number;
  } {
    const cutoff = nowMs - this.windowMs;
    const prev = (this.buckets.get(key) ?? []).filter((ts) => ts > cutoff);
    if (prev.length >= this.maxRequests) {
      this.buckets.set(key, prev);
      const oldest = prev[0] ?? nowMs;
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - nowMs) / 1000));
      return { allowed: false, remaining: 0, retryAfterSec };
    }
    const next = [...prev, nowMs];
    this.buckets.set(key, next);
    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - next.length),
      retryAfterSec: 0,
    };
  }
}

export interface SearchableLessonRecord {
  id: number;
  slug: string;
  wasteType: string;
  title: string;
  titleLg: string;
  summary: string;
  dos: string[];
  donts: string[];
  whereItGoes: string;
  pointsReward: number;
}

const KEYWORD_SYNONYMS: Record<string, string[]> = {
  plastic: ['plastic', 'bottle', 'bottles', 'pet', 'hdpe', 'jerrycan', 'kaveera', 'obucupa', 'pulasitiika', 'rwenzori'],
  paper: ['paper', 'cardboard', 'carton', 'cartons', 'box', 'boxes', 'newspaper', 'book', 'books', 'empapula'],
  glass: ['glass', 'jar', 'jars', 'soda bottle', 'beer bottle', 'endabirwamu'],
  metal: ['metal', 'can', 'cans', 'tin', 'aluminum', 'iron', 'scrap', 'ekyuma'],
  organic: ['organic', 'food', 'peeling', 'peelings', 'matooke', 'compost', 'kitchen', 'vegetable', 'fruit', 'ebisasiro'],
  ewaste: ['ewaste', 'e-waste', 'electronic', 'electronics', 'phone', 'charger', 'laptop', 'cable', 'radio', 'amasannyalaze'],
  hazardous: ['hazardous', 'battery', 'batteries', 'chemical', 'chemicals', 'medical', 'syringe', 'medicine', 'paint', 'oil', 'bulb', 'obulabe'],
};

const SEARCH_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'what', 'where',
  'when', 'which', 'how', 'does', 'did', 'can', 'could', 'should', 'would',
  'will', 'put', 'goes', 'old', 'new', 'are', 'was', 'were', 'has', 'have',
  'had', 'you', 'your', 'they', 'them', 'dispose', 'kampala', 'kasasiro',
  'wa', 'ntya', 'okwawula',
]);

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesWord(text: string, term: string): boolean {
  const escaped = escapeRegex(term);
  const pattern = term.length <= 3 ? `\\b${escaped}\\b` : `\\b${escaped}`;
  return new RegExp(pattern, 'i').test(text);
}

export function rankLessonsByQuery(
  allLessons: ReadonlyArray<SearchableLessonRecord>,
  query: string,
): {
  foundExact: boolean;
  matches: SearchableLessonRecord[];
  closest: SearchableLessonRecord | null;
} {
  const q = sanitizeChatInput(query).toLowerCase();
  if (!q || allLessons.length === 0) {
    return {
      foundExact: false,
      matches: [],
      closest: allLessons[0] ?? null,
    };
  }

  const tokens = q
    .split(/[^a-z0-9']+/)
    .filter((w) => w.length >= 3 && !SEARCH_STOP_WORDS.has(w));
  const scored = allLessons.map((lesson) => {
    let score = 0;
    const haystack = [
      lesson.wasteType,
      lesson.title,
      lesson.titleLg,
      lesson.summary,
      lesson.whereItGoes,
      ...lesson.dos,
      ...lesson.donts,
    ]
      .join(' ')
      .toLowerCase();

    const synonyms = KEYWORD_SYNONYMS[lesson.wasteType] ?? [];
    for (const syn of synonyms) {
      if (matchesWord(q, syn)) score += 6;
    }

    for (const token of tokens) {
      if (lesson.wasteType.toLowerCase() === token) score += 8;
      if (matchesWord(lesson.title, token)) score += 5;
      if (matchesWord(lesson.titleLg, token)) score += 5;
      if (matchesWord(haystack, token)) score += 2;
    }

    return { lesson, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const matches = scored.filter((item) => item.score >= 6).slice(0, 2).map((item) => item.lesson);

  return {
    foundExact: matches.length > 0,
    matches,
    closest: scored[0]?.lesson ?? allLessons[0] ?? null,
  };
}
