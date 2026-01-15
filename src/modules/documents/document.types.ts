
export interface DocumentAnalysis {
  summary: string;
  keyPoints: string[];
  analyzedAt: Date;
}

export interface Document {
  id: string;
  ownerId: string;

  title: string;
  filename: string;
  size: number;

  rawText: string;
  rawBuffer: Buffer;
  analysis?: DocumentAnalysis;
  createdAt: Date;
}
