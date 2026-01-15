export interface DocumentChunk {
  documentId: string;
  chunkIndex: number;
  content: string;
  embedding: number[];
}

const chunks: DocumentChunk[] = [];

export function saveChunks(newChunks: DocumentChunk[]) {
  chunks.push(...newChunks);
}

export function getChunksByDocument(documentId: string): DocumentChunk[] {
  return chunks.filter(c => c.documentId === documentId);
}
