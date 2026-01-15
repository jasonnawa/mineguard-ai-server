import { AnalysisService } from "./analysis.service";
import { aiClient } from "../../infrastructure/ai/ai.module";

export const analysisService = new AnalysisService(aiClient)