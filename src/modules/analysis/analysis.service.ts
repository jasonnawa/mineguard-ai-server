import { v4 as uuid } from "uuid";
import { AIClient } from "../../infrastructure/ai/base.ai.client";
import {
  findComparison,
  saveComparison,
} from "../../infrastructure/storage/comparison.store";
import { getChunksByDocument } from "../../infrastructure/storage/document-chunk.store";
import { getDocumentById } from "../../infrastructure/storage/document.store";
import { cosineSimilarity } from "../../infrastructure/util/vector";
import {
  AnalysisResult,
  DocumentComparison,
  RequirementEvaluation,
  RequirementEvaluationStatusEnum,
} from "./analysis.types";
import path from "path";
import fs from "fs/promises";
import pLimit from "p-limit";

const COMPARISON_FILE = path.join(
  process.cwd(),
  "demo-data",
  "comparison",
  "comparison-data.json"
);

export class AnalysisService {
  constructor(private aiClient: AIClient) {}

  analyzeDocument = async (
    documentId: string,
    rawText: string
  ): Promise<AnalysisResult> => {
    const [summary, keyPoints] = await Promise.all([
      this.aiClient.summarize(rawText),
      this.aiClient.extractKeyPoints(rawText),
    ]);

    return {
      documentId,
      summary,
      keyPoints,
      analyzedAt: new Date(),
    };
  };

  compare = async (
    sourceDocumentId: string,
    targetDocumentId: string
  ): Promise<DocumentComparison> => {
    if (process.env.DEMO_MODE === "true") {
      const cached = await fs.readFile(COMPARISON_FILE, "utf-8");
      const parsed = JSON.parse(cached);
      return parsed;
    }

    logStep("COMPARE_START", { sourceDocumentId, targetDocumentId });
    // 1. Validate documents
    const sourceDoc = getDocumentById(sourceDocumentId);
    const targetDoc = getDocumentById(targetDocumentId);

    if (!sourceDoc || !targetDoc) {
      logError("DOCUMENT_NOT_FOUND", null, {
        sourceFound: !!sourceDoc,
        targetFound: !!targetDoc,
      });
      throw new Error("One or both documents not found");
    }

    // 2. Return cached comparison if exists
    const existing = findComparison(sourceDocumentId, targetDocumentId);
    if (existing) return existing;

    // 3. Load chunks
    const sourceChunks = getChunksByDocument(sourceDocumentId);
    const targetChunks = getChunksByDocument(targetDocumentId);

    logStep("CHUNKS_LOADED", {
      sourceChunks: sourceChunks.length,
      targetChunks: targetChunks.length,
    });

    // 4. Extract requirements PER SOURCE CHUNK
    let allRequirements: string[] = [];

    const limit = pLimit(5);

    const tasks = sourceChunks.map((chunk, index) =>
      limit(async () => {
        try {
          logStep("EXTRACT_REQUIREMENTS_START", {
            chunkIndex: index,
            documentId: sourceDocumentId,
          });

          const reqs = await this.aiClient.extractRequirementsFromChunk(
            chunk.content
          );

          logStep("EXTRACT_REQUIREMENTS_SUCCESS", {
            chunkIndex: index,
            count: reqs.length,
          });

          return reqs;
        } catch (err) {
          logError("EXTRACT_REQUIREMENTS_FAILED", err, {
            chunkIndex: index,
            documentId: sourceDocumentId,
          });
          return []; // continue without crashing
        }
      })
    );

    const results = await Promise.all(tasks);

    // flatten all requirements
    results.forEach((reqs) => allRequirements.push(...reqs));

    logStep("NORMALIZE_REQUIREMENTS_START", {
      rawCount: allRequirements.length,
    });

    let normalizedRequirements: string[] = [];

    try {
      normalizedRequirements = await this.aiClient.normalizeRequirements(
        allRequirements
      );

      logStep("NORMALIZE_REQUIREMENTS_SUCCESS", {
        normalizedCount: normalizedRequirements.length,
      });
    } catch (err) {
      logError("NORMALIZE_REQUIREMENTS_FAILED", err);
      throw err; // this one is usually fatal
    }

    // place a limit on total requirements
    const MAX_NORMALIZED_REQUIREMENTS = 30;

    normalizedRequirements = normalizedRequirements.slice(
      0,
      MAX_NORMALIZED_REQUIREMENTS
    );

    // 6. Evaluate each requirement against TARGET chunks
    const evaluations: RequirementEvaluation[] = [];

    const evaluationTasks = normalizedRequirements.map((requirement, index) =>
      limit(async () => {
        try {
          logStep("EVALUATE_REQUIREMENT_START", { index, requirement });

          // 1. Embed requirement
          const requirementEmbedding = await this.aiClient.embed(requirement);

          // 2. Find relevant chunks
          const relevantChunks = targetChunks
            .map((chunk) => ({
              chunk,
              score: cosineSimilarity(requirementEmbedding, chunk.embedding),
            }))
            .filter((r) => r.score > 0.2)
            .sort((a, b) => b.score - a.score)
            .slice(0, 6)
            .map((r) => r.chunk.content);

          // 3. If no context found, mark as non-compliant
          if (relevantChunks.length === 0) {
            logStep("NO_RELEVANT_CONTEXT", { requirement });
            return {
              requirement,
              status: RequirementEvaluationStatusEnum.NON_COMPLIANT,
              evidence: [],
              rationale: "No relevant evidence found in target document.",
            } as RequirementEvaluation;
          }

          // 4. Evaluate requirement with AI
          const evaluation = await this.aiClient.evaluateRequirement({
            requirement,
            context: relevantChunks,
          });

          logStep("EVALUATE_REQUIREMENT_SUCCESS", {
            requirement,
            status: evaluation.status,
          });

          return evaluation;
        } catch (err) {
          logError("EVALUATE_REQUIREMENT_FAILED", err, { requirement });
          return {
            requirement,
            status: RequirementEvaluationStatusEnum.NON_COMPLIANT,
            evidence: [],
            rationale: "Evaluation failed due to processing error.",
          } as RequirementEvaluation;
        }
      })
    );

    const evaluationResults = await Promise.all(evaluationTasks);
    evaluations.push(...evaluationResults);

    // 7. Compute metrics
    const nonCompliancePoints = evaluations.filter(
      (e) => e.status === RequirementEvaluationStatusEnum.NON_COMPLIANT
    ).length;

    logStep("NON_COMPLIANCE_POINTS", {
      nonCompliancePoints,
    });

    const scoreMap = {
      [RequirementEvaluationStatusEnum.COMPLIANT]: 1,
      [RequirementEvaluationStatusEnum.PARTIAL]: 0.5,
      [RequirementEvaluationStatusEnum.NON_COMPLIANT]: 0,
    };

    const complianceScore =
      evaluations.reduce((sum, e) => sum + scoreMap[e.status], 0) /
      evaluations.length;

    logStep("COMPLIANCE_SCORE", {
      complianceScore,
    });

    // 8. Persist comparison
    const comparison: DocumentComparison = {
      id: uuid(),
      sourceDocumentId,
      targetDocumentId,
      complianceScore,
      nonCompliancePoints,
      evaluations,
      createdAt: new Date(),
    };

    saveComparison(comparison);
    logStep("COMPLETED_COMPARISON", {
      comparison,
    });

    return comparison;
  };
}

function logStep(step: string, meta?: Record<string, any>) {
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      step,
      ...meta,
    })
  );
}

function logError(step: string, error: unknown, meta?: Record<string, any>) {
  console.error(
    JSON.stringify({
      ts: new Date().toISOString(),
      step,
      error:
        error instanceof Error
          ? { message: error.message, stack: error.stack }
          : error,
      ...meta,
    })
  );
}
