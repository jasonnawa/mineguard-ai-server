import { ChatCompletionMessageParam } from "openai/resources/chat";

export function openAIMessageGenerator(
  systemContent: string,
  userContent: string
): ChatCompletionMessageParam[] {
  return [
    {
      role: "system",
      content: systemContent,
    },
    {
      role: "user",
      content: userContent,
    },
  ];
}