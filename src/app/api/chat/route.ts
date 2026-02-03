import { NextRequest } from "next/server";
import OpenAI from "openai";

export async function POST(request: NextRequest) {
  const apiKey = request.headers.get("X-OpenAI-Key");

  if (!apiKey) {
    return new Response(JSON.stringify({ error: "API key is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body = await request.json();
    const { messages, model, temperature, maxTokens, stream } = body;

    const openai = new OpenAI({ apiKey });

    if (stream) {
      // Streaming response
      const streamResponse = await openai.chat.completions.create({
        model: model || "gpt-4o",
        messages,
        temperature: temperature ?? 0.7,
        max_tokens: maxTokens || 4096,
        stream: true,
      });

      const encoder = new TextEncoder();
      const readable = new ReadableStream({
        async start(controller) {
          try {
            for await (const chunk of streamResponse) {
              const content = chunk.choices[0]?.delta?.content || "";
              const finishReason = chunk.choices[0]?.finish_reason;
              
              const data = JSON.stringify({
                content,
                finishReason,
                usage: chunk.usage,
              });
              
              controller.enqueue(encoder.encode(`data: ${data}\n\n`));
            }
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
          } catch (error) {
            const errorMessage = error instanceof Error ? error.message : "Stream error";
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ error: errorMessage })}\n\n`)
            );
            controller.close();
          }
        },
      });

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    } else {
      // Non-streaming response
      const completion = await openai.chat.completions.create({
        model: model || "gpt-4o",
        messages,
        temperature: temperature ?? 0.7,
        max_tokens: maxTokens || 4096,
      });

      return new Response(
        JSON.stringify({
          content: completion.choices[0]?.message?.content || "",
          usage: completion.usage,
          model: completion.model,
        }),
        {
          headers: { "Content-Type": "application/json" },
        }
      );
    }
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const errorDetails = error instanceof OpenAI.APIError ? {
      message: error.message,
      type: error.type,
      code: error.code,
      status: error.status,
    } : { message: errorMessage };

    return new Response(JSON.stringify({ error: errorDetails }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
