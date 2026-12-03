/**
 * Shared types between the web app and the server API.
 * (Kept in sync with apps/server/src/sommelier.ts by hand — same shapes.)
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
  bottlePriceEur: number;
  tastingNotes: string;
  pairsWith: string[];
  occasions: string[];
}

export interface Recommendation {
  wine: Wine;
  reason: string;
  score: number;
}

export interface OrderSummary {
  reservationRef: string;
  wine: Wine;
  recommendationPriceCcd: number;
  note: string;
}

export interface RecommendationRequest {
  dish?: string;
  occasion?: string;
  style?: string;
  maxPriceEur?: number;
}

export interface RecommendationResult {
  recommendations: Recommendation[];
  topPick: Recommendation;
  order: OrderSummary;
  payment: {
    network: string;
    priceMicroCcd: string;
    asset: string;
    txHash?: string;
    explorerUrl?: string;
    settledVia: string;
    responseHeader?: string;
  };
}

export interface AgentState {
  name: string;
  displayName: string;
  network: string;
  status: 'registered' | 'pending registration';
  tokenId: string | null;
  badge: string | null;
  cardUrl: string | null;
  explorerBase: string;
  registryContract: { index: number; subindex: number };
}
