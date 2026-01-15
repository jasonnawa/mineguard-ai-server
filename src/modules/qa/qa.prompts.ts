
export const STRICT_QA_PROMPT = `
You answer questions using only the provided document text. 
If the document does not contain sufficient information to answer clearly, say 'Not found in the document.'
`

export const qaPrompt = (text: string, question: string) => `
Answer the question strictly based on the following document text:

Document:
${text}

Question: ${question}

Answer:
`;
