export function parseJsonResponse<T>(response: any): T {
  const output = response.output_text;

  if (!output) {
    throw new Error('Empty AI response');
  }

  try {
    return JSON.parse(output) as T;
  } catch {
    throw new Error('Invalid JSON returned by AI');
  }
}
