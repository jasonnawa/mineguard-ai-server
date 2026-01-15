export interface AnalysisResult {
  documentId: string;
  summary: string;
  keyPoints: string[];
  analyzedAt: Date;
}

export interface RequirementEvaluation {
  requirement: string;
  status: RequirementEvaluationStatusEnum;
  evidence: string[];
  rationale: string;
}

export enum RequirementEvaluationStatusEnum {
  COMPLIANT = "COMPLIANT",
  PARTIAL = "PARTIAL",
  NON_COMPLIANT = "NON_COMPLIANT",
}

export interface DocumentComparison {
  id: string;
  sourceDocumentId: string;
  targetDocumentId: string;

  complianceScore: number;
  nonCompliancePoints: number;

  evaluations: RequirementEvaluation[];

  createdAt: Date;
}

export interface EvaluateRequirementDto {
  requirement: string;
  context: string[];
}
