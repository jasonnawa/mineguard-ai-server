import { aiClient } from "../../infrastructure/ai/ai.module";
import { QAController } from "./qa.controller";
import { QAService } from "./qa.service";

const qaService = new QAService(aiClient);
export const qaController = new QAController(qaService);