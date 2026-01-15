import { Document } from '../../modules/documents/document.types';

const documents = new Map<string, Document>();

export function saveDocument(doc: Document): void {
  documents.set(doc.id, doc);
}

export function getDocumentById(id: string): Document | undefined {
  return documents.get(id);
}

export function getDocumentsByOwner(ownerId: string): Document[] {
  return Array.from(documents.values()).filter(
    doc => doc.ownerId === ownerId
  );
}

export function updateDocumentAnalysis(
  documentId: string,
  analysis: Document['analysis']
) {
  const doc = documents.get(documentId);
  if (!doc) return;

  doc.analysis = analysis;
}