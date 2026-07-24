/**
 * Confidence Calculator — Calcula a confiança geral da análise
 *
 * @see docs/06_MODELO_DE_PONTUACAO.md — Confiança
 *
 * confidence = coverage × collection_quality × source_agreement × rule_reliability
 *
 * Faixas:
 * - 0–39: baixa
 * - 40–69: moderada
 * - 70–89: alta
 * - 90–100: muito alta
 */

import type { ScoreCategory } from '@b2/contracts';

export interface ConfidenceInput {
  coverage: number; // 0-1
  collectionQuality: number; // 0-1 (qualidade da coleta dos fatos)
  sourceAgreement: number; // 0-1 (concordância entre fontes)
  ruleReliability: number; // 0-1 (confiabilidade média das regras)
}

/**
 * Calcula a confiança geral da análise
 */
export function calculateConfidence(categories: ScoreCategory[]): number {
  // ruleReliability: confiança média das regras efetivamente avaliadas (0-1).
  const ruleReliability = calculateAverageConfidence(categories);

  // coverage: proporção ponderada das categorias que puderam ser medidas.
  const coverage = calculateAverageCoverage(categories);

  // collectionQuality: penalização leve quando faltam módulos/categorias.
  const collectionQuality = categories.every((c) => c.coverage > 0) ? 1.0 : 0.85;

  // sourceAgreement: concordância entre fontes/módulos (simplificado).
  const sourceAgreement = categories.length >= 4 ? 1.0 : 0.9;

  return confidenceFormula({ coverage, collectionQuality, sourceAgreement, ruleReliability });
}

/**
 * Confiança calibrada (0-100).
 *
 * A confiabilidade das regras avaliadas domina o resultado; a cobertura
 * modula suavemente (0.5–1.0) em vez de multiplicar diretamente — assim uma
 * página bem medida em parte das categorias mantém confiança razoável, sem o
 * colapso do modelo antigo (produto de quatro fatores < 1).
 */
export function confidenceFormula(input: ConfidenceInput): number {
  const coverageFactor = 0.5 + 0.5 * clamp01(input.coverage);
  const raw =
    clamp01(input.ruleReliability) *
    coverageFactor *
    clamp01(input.collectionQuality) *
    clamp01(input.sourceAgreement);
  return Math.round(clamp01(raw) * 100);
}

function clamp01(v: number): number {
  if (Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function calculateAverageCoverage(categories: ScoreCategory[]): number {
  if (categories.length === 0) return 0;
  return categories.reduce((sum, c) => sum + c.coverage, 0) / categories.length;
}

function calculateAverageConfidence(categories: ScoreCategory[]): number {
  const categoriesWithData = categories.filter((c) => c.coverage > 0);
  if (categoriesWithData.length === 0) return 0.5;
  return categoriesWithData.reduce((sum, c) => sum + c.confidence, 0) / categoriesWithData.length;
}

/**
 * Retorna a classificação textual da confiança
 */
export function confidenceLabel(confidence: number): string {
  if (confidence >= 90) return 'Muito alta';
  if (confidence >= 70) return 'Alta';
  if (confidence >= 40) return 'Moderada';
  return 'Baixa';
}