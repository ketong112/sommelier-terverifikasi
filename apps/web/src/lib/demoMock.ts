/**
 * Demo mode (SIMULATION) data.
 * Used ONLY when the "Demo mode" toggle is on, so judges without a wallet
 * can walk the whole flow. Every demo-mode screen is labelled SIMULATION,
 * and nothing here is ever presented as a real on-chain result.
 */
import type { RecommendationRequest, RecommendationResult } from './types.js';

export function mockRecommendation(req: RecommendationRequest): RecommendationResult {
  return {
    recommendations: [
      {
        wine: {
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
        reason:
          'Bourgogne Pinot Noir 2020 (Domaine des Vignes Rouges, Burgundy, France) — Redcurrant, forest floor and a silky finish. Chosen because it pairs with salmon and fits a date occasion.',
        score: 86,
      },
    ],
    topPick: {
      wine: {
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
      reason:
        'Bourgogne Pinot Noir 2020 (Domaine des Vignes Rouges, Burgundy, France) — Redcurrant, forest floor and a silky finish. Chosen because it pairs with salmon and fits a date occasion.',
      score: 86,
    },
    order: {
      reservationRef: 'SOMM-DEMO-0001',
      wine: {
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
      recommendationPriceCcd: 1,
      note: 'SIMULATION — demo reservation only. No payment happened, no bottle is reserved.',
    },
    payment: {
      network: 'ccd:4221332d34e1694168c2a0c0b3fd0f27',
      priceMicroCcd: '1000000',
      asset: 'CCD',
      txHash: undefined,
      explorerUrl: undefined,
      settledVia: 'SIMULATION — no on-chain transaction',
    },
  };
}

export const DEMO_DISH = 'grilled salmon';
export const DEMO_OCCASION = 'date night';

export function demoRequest(): RecommendationRequest {
  return { dish: DEMO_DISH, occasion: DEMO_OCCASION };
}
