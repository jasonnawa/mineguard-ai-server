import OpenAI from "openai";
import {
  EVALUATE_REQUIREMENTS,
  evaluateRequirements,
  EXTRACT_REQUIREMENTS_PROMPT,
  extractRequirements,
  FINAL_SUMMARY_PROMPT,
  KEY_POINTS_CONSOLIDATION_PROMPT,
  KEY_POINTS_EXTRACTION_PROMPT,
  keyPointsPrompt,
  NORMALIZE_REQUIREMENTS_PROMPT,
  normalizeRequirements,
  PARTIAL_SUMMARY_PROMPT,
  summaryPrompt,
} from "../../../modules/analysis/analysis.prompts";
import path from "path";
import fs from "fs/promises";
import { chunkText } from "../../util/text-chunker";
import {
  EvaluateRequirementDto,
  RequirementEvaluation,
} from "../../../modules/analysis/analysis.types";
import { openAIMessageGenerator } from "./open-ai.types";
import { AIClient } from "../base.ai.client";
import pLimit from "p-limit";
import { qaPrompt, STRICT_QA_PROMPT } from "../../../modules/qa/qa.prompts";

const SUMMARY_FILE = path.join(
  process.cwd(),
  "demo-data",
  "analysis",
  "summary-data.json"
);

const KEY_POINTS_FILE = path.resolve(
  process.cwd(),
  "demo-data",
  "analysis",
  "key-points-data.json"
);

const PL_LIMIT = pLimit(5); // 5 parallel calls max

export class OpenAIClient implements AIClient {
  private client: OpenAI;

  constructor() {
    this.client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY!,
    });
  }

  async embed(text: string): Promise<number[]> {
    console.log("embedding");
    const response = await this.client.embeddings.create({
      model: "text-embedding-3-small",
      input: text,
    });

    console.log("done..");
    return response.data[0].embedding;
  }

  async embedMany(texts: string[]): Promise<number[][]> {
    const response = await this.client.embeddings.create({
      model: "text-embedding-3-small",
      input: texts,
    });

    return response.data.map((d) => d.embedding);
  }

  async summarize(text: string): Promise<string> {
    const chunks = chunkText(text);
    return this.summarizeChunks(chunks);
  }

  async summarizeChunks(chunks: string[]): Promise<string> {
    // 1. Try cache
    if (process.env.DEMO_MODE === "true") {
      const cached = await fs.readFile(SUMMARY_FILE, "utf-8");
      return cached;
    }

    // 2. Generate partial summaries
    const partialSummaries = await Promise.all(
      chunks.map((chunk, index) =>
        PL_LIMIT(async () => {
          console.log(`summarizing chunk ${index + 1}`);
          return this.callOpenAI(PARTIAL_SUMMARY_PROMPT, chunk, {
            temperature: 0.2,
          });
        })
      )
    );

    console.log("done with all partial summaries", partialSummaries);

    // 3. Combine into final summary
    const finalSummary = await this.callOpenAI(
      FINAL_SUMMARY_PROMPT,
      summaryPrompt(partialSummaries),
      { temperature: 0.2 }
    );

    console.log("final summary", finalSummary);

    return finalSummary;
  }

  async extractKeyPoints(text: string): Promise<string[]> {
    const chunks = chunkText(text);
    return this.extractKeyPointsFromChunks(chunks);
  }

  async extractKeyPointsFromChunks(chunks: string[]): Promise<string[]> {
    // 1. Try cache
    if (process.env.DEMO_MODE === "true") {
      const cached = await fs.readFile(KEY_POINTS_FILE, "utf-8");
      const parsed = JSON.parse(cached);
      return parsed.bullets;
    }

    // 2. Extract partial key points per chunk (PARALLEL, LIMITED)
    const partialKeyPoints = await Promise.all(
      chunks.map((chunk, index) =>
        PL_LIMIT(async () => {
          console.log(`extracting from chunk ${index + 1}`);

          const content = await this.callOpenAI(
            KEY_POINTS_EXTRACTION_PROMPT,
            chunk,
            { temperature: 0.2 }
          );

          console.log(`done -> ${content}`);
          return content;
        })
      )
    );

    console.log("completed all points extraction");

    // 3. Combine into final structured result
    const raw = await this.callOpenAI(
      KEY_POINTS_CONSOLIDATION_PROMPT,
      keyPointsPrompt(partialKeyPoints),
      { temperature: 0.2 }
    );

    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    let parsed: unknown;
    try {
      parsed = JSON.parse(cleaned);
    } catch {
      throw new Error("Model returned invalid JSON for key points");
    }

    if (
      !parsed ||
      !Array.isArray((parsed as any).bullets) ||
      !(parsed as any).bullets.every((b: any) => typeof b === "string")
    ) {
      throw new Error("Invalid key points schema");
    }

    return (parsed as { bullets: string[] }).bullets;
  }

  async answerQuestion(text: string, question: string): Promise<string> {
    return await this.callOpenAI(STRICT_QA_PROMPT, qaPrompt(text, question));
  }

  async extractRequirementsFromChunk(chunk: string): Promise<string[]> {
    const raw = await this.callOpenAI(
      EXTRACT_REQUIREMENTS_PROMPT,
      extractRequirements(chunk),
      { temperature: 0 }
    );

    if (!raw) return [];

    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const parsed = JSON.parse(cleaned);

    if (!Array.isArray(parsed.requirements)) return [];

    return parsed.requirements;
  }

  async normalizeRequirements(requirements: string[]): Promise<string[]> {
    if (requirements.length === 0) return [];

    const raw = await this.callOpenAI(
      NORMALIZE_REQUIREMENTS_PROMPT,
      normalizeRequirements(requirements),
      { temperature: 0 }
    );
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const parsed = JSON.parse(cleaned);

    return parsed.requirements ?? [];
  }

  async evaluateRequirement(
    input: EvaluateRequirementDto
  ): Promise<RequirementEvaluation> {
    const raw = await this.callOpenAI(
      EVALUATE_REQUIREMENTS,
      evaluateRequirements(input)
    );

    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();

    const parsed = JSON.parse(cleaned);

    return {
      requirement: input.requirement,
      status: parsed.status,
      evidence: parsed.evidence,
      rationale: parsed.rationale,
    };
  }

  private async callOpenAI(
    systemPrompt: string,
    userPrompt: string,
    options?: { temperature?: number }
  ): Promise<string> {
    const res = await this.client.chat.completions.create({
      model: "gpt-4o-mini",
      temperature: options?.temperature ?? 0,
      messages: openAIMessageGenerator(systemPrompt, userPrompt),
    });

    const content = res.choices[0].message.content;
    if (!content) {
      throw new Error("Empty model response");
    }

    return content.trim();
  }
}
export { AIClient };

