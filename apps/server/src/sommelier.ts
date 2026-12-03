/**
 * Verified Sommelier — wine catalogue + pairing rules.
 *
 * Static data + simple deterministic rules. No LLM, no external API key,
 * no network call. The paid endpoint sells a *recommendation*, not the wine
 * itself: the order summary is a pick-up reservation the (demo) cellar
 * would fulfil after an in-person age check at hand-over.
 */

export type WineStyle = 'red' | 'white' | 'rose' | 'sparkling' | 'dessert';

export interface Wine {
  id: string;
  name: string;
  producer: string;
  region: string;
  grape: string;
  vintage: number;
  style: WineStyle;
  /** Price of the bottle in the demo cellar, in EUR (informational only). */
  bottlePriceEur: number;
  tastingNotes: string;
  /** Food pairings this wine is a good match for (lowercase keywords). */
  pairsWith: string[];
  /** Occasions this wine suits (lowercase keywords). */
  occasions: string[];
}

export const WINES: Wine[] = [
  {
    id: 'barolo-2019',
    name: 'Barolo DOCG 2019',
    producer: 'Cascina Bruciata',
    region: 'Piedmont, Italy',
    grape: 'Nebbiolo',
    vintage: 2019,
    style: 'red',
    bottlePriceEur: 42,
    tastingNotes: 'Rose, tar and dried cherry; firm tannins that soften with air.',
    pairsWith: ['beef', 'truffle', 'mushroom', 'aged cheese', 'roast'],
    occasions: ['dinner', 'celebration', 'gift'],
  },
  {
    id: 'burgundy-pinot-2020',
    name: 'Bourgogne Pinot Noir 2020',
    producer: 'Domaine des Vignes Rouges',
    region: 'Burgundy, France',
    grape: 'Pinot Noir',
    vintage: 2020,
    style: 'red',
    bottlePriceEur: 38,
    tastingNotes: 'Redcurrant, forest floor and a silky finish.',
    pairsWith: ['duck', 'salmon', 'mushroom', 'chicken', 'soft cheese'],
    occasions: ['dinner', 'date', 'gift'],
  },
  {
    id: 'chianti-classico-2021',
    name: 'Chianti Classico 2021',
    producer: 'Fattoria La Torre',
    region: 'Tuscany, Italy',
    grape: 'Sangiovese',
    vintage: 2021,
    style: 'red',
    bottlePriceEur: 24,
    tastingNotes: 'Sour cherry, dried herbs and a savoury, food-friendly bite.',
    pairsWith: ['pasta', 'tomato', 'pizza', 'pork', 'hard cheese'],
    occasions: ['dinner', 'casual', 'weeknight'],
  },
  {
    id: 'chablis-2022',
    name: 'Chablis 2022',
    producer: 'Domaine de la Roche',
    region: 'Chablis, France',
    grape: 'Chardonnay',
    vintage: 2022,
    style: 'white',
    bottlePriceEur: 29,
    tastingNotes: 'Green apple, oyster shell and a chalky, saline finish.',
    pairsWith: ['oyster', 'seafood', 'sushi', 'goat cheese', 'salad'],
    occasions: ['lunch', 'aperitif', 'date'],
  },
  {
    id: 'riesling-mosel-2021',
    name: 'Riesling Kabinett 2021',
    producer: 'Weingut am Fluss',
    region: 'Mosel, Germany',
    grape: 'Riesling',
    vintage: 2021,
    style: 'white',
    bottlePriceEur: 19,
    tastingNotes: 'Lime, white peach and slate; off-dry with racy acidity.',
    pairsWith: ['spicy', 'thai', 'pork', 'sushi', 'asian'],
    occasions: ['casual', 'lunch', 'weeknight'],
  },
  {
    id: 'sauvignon-loire-2023',
    name: 'Sancerre 2023',
    producer: 'Domaine du Val Fleuri',
    region: 'Loire, France',
    grape: 'Sauvignon Blanc',
    vintage: 2023,
    style: 'white',
    bottlePriceEur: 26,
    tastingNotes: 'Gooseberry, cut grass and flint; crisp and bone dry.',
    pairsWith: ['goat cheese', 'salad', 'seafood', 'asparagus'],
    occasions: ['aperitif', 'lunch', 'casual'],
  },
  {
    id: 'provence-rose-2023',
    name: 'Côtes de Provence Rosé 2023',
    producer: 'Château des Oliviers',
    region: 'Provence, France',
    grape: 'Grenache / Cinsault',
    vintage: 2023,
    style: 'rose',
    bottlePriceEur: 17,
    tastingNotes: 'Wild strawberry, rose petal and a dry, pale finish.',
    pairsWith: ['salad', 'seafood', 'grill', 'picnic'],
    occasions: ['picnic', 'aperitif', 'casual', 'lunch'],
  },
  {
    id: 'champagne-brut-nv',
    name: 'Champagne Brut NV',
    producer: 'Maison Lumière',
    region: 'Champagne, France',
    grape: 'Chardonnay / Pinot Noir',
    vintage: 0,
    style: 'sparkling',
    bottlePriceEur: 46,
    tastingNotes: 'Brioche, lemon zest and fine, persistent bubbles.',
    pairsWith: ['oyster', 'fried', 'aperitif', 'sushi', 'celebration'],
    occasions: ['celebration', 'aperitif', 'gift', 'date'],
  },
  {
    id: 'port-tawny-10y',
    name: 'Tawny Port 10 Years',
    producer: 'Quinta do Vale Alto',
    region: 'Douro, Portugal',
    grape: 'Touriga Nacional blend',
    vintage: 0,
    style: 'dessert',
    bottlePriceEur: 28,
    tastingNotes: 'Dried fig, caramel and toasted nuts; gently sweet.',
    pairsWith: ['chocolate', 'dessert', 'blue cheese', 'nuts'],
    occasions: ['dessert', 'gift', 'celebration'],
  },
  {
    id: 'malbec-mendoza-2021',
    name: 'Malbec Reserva 2021',
    producer: 'Bodega del Sol',
    region: 'Mendoza, Argentina',
    grape: 'Malbec',
    vintage: 2021,
    style: 'red',
    bottlePriceEur: 21,
    tastingNotes: 'Blackberry, plum and cocoa; plush and generous.',
    pairsWith: ['beef', 'grill', 'bbq', 'roast', 'hard cheese'],
    occasions: ['casual', 'dinner', 'weeknight'],
  },
];

export interface RecommendationRequest {
  /** Free-text dish or craving, e.g. "grilled salmon" or "truffle pasta". */
  dish?: string;
  /** Occasion, e.g. "date", "celebration", "picnic". */
  occasion?: string;
  /** Preferred style, e.g. "red", "white", "sparkling". */
  style?: string;
  /** Maximum bottle price in EUR the buyer is comfortable with. */
  maxPriceEur?: number;
}

export interface Recommendation {
  wine: Wine;
  /** Why this bottle fits, in one or two plain sentences. */
  reason: string;
  /** Score 0-100 from the rule engine (transparent, not a black box). */
  score: number;
}

export interface OrderSummary {
  /** Reservation reference for the demo cellar pick-up. */
  reservationRef: string;
  wine: Wine;
  /** 1 CCD = the price of the recommendation itself (x402). */
  recommendationPriceCcd: number;
  note: string;
}

function normalise(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 2);
}

function scoreWine(wine: Wine, req: RecommendationRequest): { score: number; reasons: string[] } {
  let score = 40; // every bottle in the cellar is a decent bottle
  const reasons: string[] = [];

  const dishWords = normalise(req.dish ?? '');
  for (const word of dishWords) {
    if (wine.pairsWith.some((p) => p.includes(word) || word.includes(p))) {
      score += 18;
      reasons.push(`pairs with ${word}`);
    }
  }

  const occasionWords = normalise(req.occasion ?? '');
  for (const word of occasionWords) {
    if (wine.occasions.some((o) => o.includes(word) || word.includes(o))) {
      score += 14;
      reasons.push(`fits a ${word} occasion`);
    }
  }

  if (req.style) {
    const wanted = req.style.toLowerCase().trim();
    if (wine.style === wanted) {
      score += 12;
      reasons.push(`matches your ${wanted} preference`);
    } else {
      score -= 8;
    }
  }

  if (typeof req.maxPriceEur === 'number') {
    if (wine.bottlePriceEur <= req.maxPriceEur) {
      score += 6;
    } else {
      score -= 20; // over budget is a real demerit
    }
  }

  return { score: Math.max(0, Math.min(100, score)), reasons };
}

function describe(wine: Wine, reasons: string[]): string {
  const base = `${wine.name} (${wine.producer}, ${wine.region}) — ${wine.tastingNotes}`;
  if (reasons.length === 0) return `${base} A reliable all-rounder from the cellar.`;
  const unique = [...new Set(reasons)];
  return `${base} Chosen because it ${unique.join(' and ')}.`;
}

/**
 * Deterministic top-3 recommendations for a request. Pure function — the
 * same request always returns the same list, which makes the paid endpoint
 * easy to test and hard to game.
 */
export function recommend(req: RecommendationRequest): Recommendation[] {
  const scored = WINES.map((wine) => {
    const { score, reasons } = scoreWine(wine, req);
    return { wine, score, reason: describe(wine, reasons) } satisfies Recommendation;
  });
  scored.sort((a, b) => b.score - a.score || a.wine.bottlePriceEur - b.wine.bottlePriceEur);
  return scored.slice(0, 3);
}

/** First (best) recommendation, plus a pick-up reservation summary. */
export function recommendOne(req: RecommendationRequest): { recommendation: Recommendation; order: OrderSummary } {
  const [recommendation] = recommend(req);
  const order: OrderSummary = {
    reservationRef: `SOMM-${Date.now().toString(36).toUpperCase()}-${recommendation.wine.id
      .slice(0, 4)
      .toUpperCase()}`,
    wine: recommendation.wine,
    recommendationPriceCcd: 1,
    note: 'Demo reservation only. The bottle is picked up at the cellar, where age is checked again in person — this app never stores your identity.',
  };
  return { recommendation, order };
}
