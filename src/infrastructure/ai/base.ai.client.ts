import { RequirementEvaluation } from "../../modules/analysis/analysis.types";

export interface AIClient {
  embed(text: string): Promise<number[]>;
  embedMany(texts: string[]): Promise<number[][]>;
  summarize(text: string): string | Promise<string>;
  extractKeyPoints(text: string): Promise<string[]>;
  extractRequirementsFromChunk(chunk: string): Promise<string[]>;
  normalizeRequirements(requirements: string[]): Promise<string[]>;

  evaluateRequirement(input: {
    requirement: string;
    context: string[];
  }): Promise<RequirementEvaluation>;
  answerQuestion(text: string, question: string): Promise<string>;
}