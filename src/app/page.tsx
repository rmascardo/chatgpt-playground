"use client";

import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useApiKey } from "@/contexts/ApiKeyContext";
import { Badge } from "@/components/ui/badge";
import {
  MessageSquare,
  Image,
  Eye,
  Volume2,
  Binary,
  ArrowRight,
  Settings,
} from "lucide-react";

const playgrounds = [
  {
    href: "/chat",
    title: "Chat Completions",
    description: "Have conversations with GPT models. Includes streaming, model selection, and parameter tuning.",
    icon: MessageSquare,
    features: ["GPT-4", "GPT-3.5", "Streaming", "Token Counter"],
  },
  {
    href: "/images",
    title: "Image Generation",
    description: "Generate images with DALL-E 3. Create stunning visuals from text descriptions.",
    icon: Image,
    features: ["DALL-E 3", "HD Quality", "Multiple Sizes"],
  },
  {
    href: "/vision",
    title: "Vision",
    description: "Analyze images with GPT-4 Vision. Ask questions about uploaded images.",
    icon: Eye,
    features: ["GPT-4 Vision", "Image Upload", "Multi-image"],
  },
  {
    href: "/audio",
    title: "Audio",
    description: "Text-to-speech and speech-to-text. Convert between audio and text.",
    icon: Volume2,
    features: ["TTS", "Whisper", "Multiple Voices"],
  },
  {
    href: "/embeddings",
    title: "Embeddings",
    description: "Create text embeddings for similarity search and clustering.",
    icon: Binary,
    features: ["Similarity", "Clustering", "Visualization"],
  },
];

export default function HomePage() {
  const { isConnected } = useApiKey();

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">ChatGPT API Playground</h1>
          <p className="mt-2 text-muted-foreground">
            Explore and learn the OpenAI API with interactive playgrounds
          </p>
        </div>
        <Badge
          variant={isConnected ? "default" : "destructive"}
          className="flex items-center gap-2"
        >
          <span
            className={`h-2 w-2 rounded-full ${
              isConnected ? "bg-green-400" : "bg-red-400"
            }`}
          />
          {isConnected ? "API Connected" : "Not Connected"}
        </Badge>
      </div>

      {/* Connection warning */}
      {!isConnected && (
        <Card className="border-yellow-500/50 bg-yellow-500/10">
          <CardContent className="flex items-center justify-between py-4">
            <div className="flex items-center gap-3">
              <Settings className="h-5 w-5 text-yellow-500" />
              <p className="text-sm">
                Configure your OpenAI API key to start using the playgrounds.
              </p>
            </div>
            <Button asChild size="sm">
              <Link href="/settings">
                Go to Settings
                <ArrowRight className="ml-2 h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Playground cards */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {playgrounds.map((playground) => (
          <Card
            key={playground.href}
            className="group transition-all hover:border-primary/50 hover:shadow-lg"
          >
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-primary/10 p-2">
                  <playground.icon className="h-6 w-6 text-primary" />
                </div>
                <CardTitle className="text-xl">{playground.title}</CardTitle>
              </div>
              <CardDescription className="mt-2">
                {playground.description}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="mb-4 flex flex-wrap gap-2">
                {playground.features.map((feature) => (
                  <Badge key={feature} variant="secondary" className="text-xs">
                    {feature}
                  </Badge>
                ))}
              </div>
              <Button asChild className="w-full" disabled={!isConnected}>
                <Link href={playground.href}>
                  Try it
                  <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
