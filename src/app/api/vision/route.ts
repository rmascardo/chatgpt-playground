import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

export async function POST(request: NextRequest) {
  const apiKey = request.headers.get("X-OpenAI-Key");

  if (!apiKey) {
    return NextResponse.json(
      { error: "API key is required" },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const { images, question, maxTokens } = body;

    const openai = new OpenAI({ apiKey });

    // Build content array with images and text
    const content: OpenAI.Chat.Completions.ChatCompletionContentPart[] = [];

    // Add images
    for (const image of images) {
      if (image.type === "url") {
        content.push({
          type: "image_url",
          image_url: { url: image.data, detail: "auto" },
        });
      } else if (image.type === "base64") {
        content.push({
          type: "image_url",
          image_url: { url: `data:${image.mimeType};base64,${image.data}`, detail: "auto" },
        });
      }
    }

    // Add the question
    content.push({
      type: "text",
      text: question || "What's in this image?",
    });

    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        {
          role: "user",
          content,
        },
      ],
      max_tokens: maxTokens || 4096,
    });

    return NextResponse.json({
      content: response.choices[0]?.message?.content || "",
      usage: response.usage,
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const errorDetails = error instanceof OpenAI.APIError ? {
      message: error.message,
      type: error.type,
      code: error.code,
      status: error.status,
    } : { message: errorMessage };

    return NextResponse.json(
      { error: errorDetails },
      { status: 500 }
    );
  }
}
