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
    const { texts, model } = body;

    const openai = new OpenAI({ apiKey });

    const response = await openai.embeddings.create({
      model: model || "text-embedding-3-small",
      input: texts,
    });

    const embeddings = response.data.map((item) => item.embedding);

    return NextResponse.json({
      embeddings,
      usage: response.usage,
      model: response.model,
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
