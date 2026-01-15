import { DocumentComparison } from '../../modules/analysis/analysis.types';

const comparisons: DocumentComparison[] = [];

export function saveComparison(comparison: DocumentComparison) {
  comparisons.push(comparison);
}

export function findComparison(
  sourceDocumentId: string,
  targetDocumentId: string
): DocumentComparison | undefined {
  return comparisons.find(
    (c) =>
      c.sourceDocumentId === sourceDocumentId &&
      c.targetDocumentId === targetDocumentId
  );
}
