import { EvaluateRequirementDto } from "./analysis.types"

export const PARTIAL_SUMMARY_PROMPT = `Summarize the following text briefly.`
export const FINAL_SUMMARY_PROMPT = `You are a compliance document analyst. Produce a detailed, coherent summary.`

export const KEY_POINTS_EXTRACTION_PROMPT = `Extract the most important key points from the following text.`
export const KEY_POINTS_CONSOLIDATION_PROMPT = `You are a compliance document analyst. Respond ONLY with valid JSON.`

export const EXTRACT_REQUIREMENTS_PROMPT = 
`
You are a compliance analyst.
Extract ONLY explicit or implicit requirements from the text.
These requirements are going to be used for a compliance/gap analysis for another text

Rules:
- Each requirement must be atomic
- Use "shall", "must", or "should" phrasing
- If no requirements exist, return an empty array
- Respond ONLY with valid JSON
`


export function extractRequirements(chunk: string){
  return `
Return JSON with this exact shape:
{"requirements": string[]}

Text:
${chunk}
`
}

export const NORMALIZE_REQUIREMENTS_PROMPT = 
`
You are a compliance analyst.
Normalize and deduplicate requirements.

Rules:
- Merge semantically equivalent requirements
- Keep wording formal and testable
- Respond ONLY with valid JSON
`


export function normalizeRequirements(requirements: string[]){
  return `
Return JSON with this exact shape:
{"requirements": string[]}

Requirements:
${requirements.join("\n")}
`
}

export const EVALUATE_REQUIREMENTS = `
You are a compliance auditor.
Evaluate whether the requirement is met using ONLY the provided context.

Status rules:
- COMPLIANT: fully satisfied
- PARTIAL: partially addressed
- NON_COMPLIANT: missing or inadequate

Respond ONLY with valid JSON.
`
export function evaluateRequirements(input:EvaluateRequirementDto){
  return `
Return JSON with this exact shape:
{
  "status": "COMPLIANT" | "PARTIAL" | "NON_COMPLIANT",
  "evidence": string[],
  "rationale": string
}

Requirement:
${input.requirement}

Context:
${input.context.join("\n---\n")}
`
}
export function summaryPrompt(partialSummaries: string[]) {
  return `
Combine the following partial summaries into a single detailed summary:

Partial summaries:
${partialSummaries.join('\n')}
`;
}


export const keyPointsPrompt = (partialKeyPoints: string[]) => `
Combine the following partial key points into concise bullet points.

Return JSON with this exact shape:
{"bullets": string[]}

Partial key points:
${partialKeyPoints.join("\n")}
`;

