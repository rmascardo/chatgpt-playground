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
    const { prompt, size, quality, n } = body;

    const openai = new OpenAI({ apiKey });

    const response = await openai.images.generate({
      model: "dall-e-3",
      prompt,
      size: size || "1024x1024",
      quality: quality || "standard",
      n: n || 1,
    });

    return NextResponse.json({
      images: response.data.map((img) => ({
        url: img.url,
        revisedPrompt: img.revised_prompt,
      })),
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
