import { env } from "cloudflare:workers";

type EmbeddingOutput = {
  data: number[][];
};

type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

type ChatOutput = {
  response?: string;
  choices?: {
    message?: {
      content?: string | null;
    };
  }[];
};

const embed = async (text: string): Promise<number[]> => {
  const result = (await env.AI.run("@cf/baai/bge-base-en-v1.5", {
    text: [text],
  })) as unknown as EmbeddingOutput;

  const vector = result.data?.[0];

  if (!vector) throw new Error("Embedding generation failed");

  return vector;
};

const generate = async (messages: ChatMessage[]): Promise<string> => {
  const result = (await env.AI.run("@cf/google/gemma-4-26b-a4b-it", {
    messages,
  })) as unknown as ChatOutput;

  const answer = result.choices?.[0]?.message?.content ?? result.response;

  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("Model returned no answer");
  }

  return answer;
};

const search = async (vector: number[], userId: string, pageId?: string) => {
  const { matches } = await env.VECTORIZE.query(vector, {
    topK: 5,
    namespace: userId,
    ...(pageId && { filter: { pageId } }),
  });

  return matches;
};

export const AIService = {
  embed,
  generate,
  search,
};
