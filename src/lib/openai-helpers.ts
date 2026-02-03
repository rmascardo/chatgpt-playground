// Token pricing per 1M tokens (as of 2024)
export const MODEL_PRICING: Record<string, { input: number; output: number }> = {
  "gpt-4o": { input: 2.50, output: 10.00 },
  "gpt-4o-mini": { input: 0.15, output: 0.60 },
  "gpt-4-turbo": { input: 10.00, output: 30.00 },
  "gpt-4": { input: 30.00, output: 60.00 },
  "gpt-3.5-turbo": { input: 0.50, output: 1.50 },
};

export const AVAILABLE_MODELS = [
  { value: "gpt-4o", label: "GPT-4o (Latest)" },
  { value: "gpt-4o-mini", label: "GPT-4o Mini (Fast & Cheap)" },
  { value: "gpt-4-turbo", label: "GPT-4 Turbo" },
  { value: "gpt-4", label: "GPT-4" },
  { value: "gpt-3.5-turbo", label: "GPT-3.5 Turbo" },
];

// Simple token estimation (rough approximation)
// Real token counting would require tiktoken library
export function estimateTokens(text: string): number {
  // Rough estimate: ~4 characters per token for English
  return Math.ceil(text.length / 4);
}

export function estimateCost(
  model: string,
  inputTokens: number,
  outputTokens: number
): { inputCost: number; outputCost: number; totalCost: number } {
  const pricing = MODEL_PRICING[model] || MODEL_PRICING["gpt-4o"];
  const inputCost = (inputTokens / 1_000_000) * pricing.input;
  const outputCost = (outputTokens / 1_000_000) * pricing.output;
  return {
    inputCost,
    outputCost,
    totalCost: inputCost + outputCost,
  };
}

export function formatCost(cost: number): string {
  if (cost < 0.01) {
    return `$${cost.toFixed(6)}`;
  }
  return `$${cost.toFixed(4)}`;
}

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface ApiError {
  message: string;
  type?: string;
  code?: string;
  raw?: unknown;
}

export function parseApiError(error: unknown): ApiError {
  if (error instanceof Error) {
    try {
      // Try to parse OpenAI error format
      const parsed = JSON.parse(error.message);
      return {
        message: parsed.error?.message || error.message,
        type: parsed.error?.type,
        code: parsed.error?.code,
        raw: parsed,
      };
    } catch {
      return {
        message: error.message,
        raw: error,
      };
    }
  }
  return {
    message: "An unknown error occurred",
    raw: error,
  };
}
