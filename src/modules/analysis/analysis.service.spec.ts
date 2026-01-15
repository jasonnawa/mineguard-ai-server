import { AnalysisService } from './analysis.service';
import { OpenAIClient } from '../../infrastructure/ai/open-ai/open-ai.client';

jest.mock('fs/promises');
jest.mock("uuid", () => ({
  v4: jest.fn(() => "mock-uuid"),
}));


describe('AnalysisService', () => {
  let aiClient: jest.Mocked<OpenAIClient>;
  let service: AnalysisService;

  beforeEach(() => {
    aiClient = {
      summarize: jest.fn(),
      extractKeyPoints: jest.fn(),
    } as any;

    service = new AnalysisService(aiClient);
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  it('returns summary and key points', async () => {
    aiClient.summarize.mockResolvedValue('summary text');
    aiClient.extractKeyPoints.mockResolvedValue(['a', 'b', 'c']);

    const result = await service.analyzeDocument('doc-1', 'raw text');

    expect(result.documentId).toBe('doc-1');
    expect(result.summary).toBe('summary text');
    expect(result.keyPoints).toEqual(['a', 'b', 'c']);
    expect(result.analyzedAt).toBeInstanceOf(Date);
  });

  it('propagates AI errors', async () => {
    aiClient.summarize.mockRejectedValue(new Error('AI down'));

    await expect(
      service.analyzeDocument('doc-1', 'raw text')
    ).rejects.toThrow('AI down');
  });
});
