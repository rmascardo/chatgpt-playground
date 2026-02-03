"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useApiKey } from "@/contexts/ApiKeyContext";
import {
  Binary,
  Loader2,
  Plus,
  X,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TextInput {
  id: string;
  text: string;
}

interface ApiError {
  message: string;
  details?: unknown;
}

const MODELS = [
  { value: "text-embedding-3-small", label: "text-embedding-3-small (Fast)" },
  { value: "text-embedding-3-large", label: "text-embedding-3-large (Best)" },
  { value: "text-embedding-ada-002", label: "text-embedding-ada-002 (Legacy)" },
];

// Calculate cosine similarity between two vectors
function cosineSimilarity(a: number[], b: number[]): number {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i++) {
    dotProduct += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }

  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Get color for similarity value (green for high, red for low)
function getSimilarityColor(value: number): string {
  if (value >= 0.8) return "bg-green-600";
  if (value >= 0.6) return "bg-green-500";
  if (value >= 0.4) return "bg-yellow-500";
  if (value >= 0.2) return "bg-orange-500";
  return "bg-red-500";
}

export default function EmbeddingsPage() {
  const { apiKey, isConnected } = useApiKey();
  const [texts, setTexts] = useState<TextInput[]>([
    { id: "1", text: "" },
    { id: "2", text: "" },
  ]);
  const [model, setModel] = useState("text-embedding-3-small");
  const [similarityMatrix, setSimilarityMatrix] = useState<number[][] | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [showErrorDetails, setShowErrorDetails] = useState(false);

  const addText = () => {
    setTexts((prev) => [...prev, { id: Date.now().toString(), text: "" }]);
  };

  const removeText = (id: string) => {
    if (texts.length <= 2) return;
    setTexts((prev) => prev.filter((t) => t.id !== id));
    setSimilarityMatrix(null);
  };

  const updateText = (id: string, text: string) => {
    setTexts((prev) => prev.map((t) => (t.id === id ? { ...t, text } : t)));
  };

  const calculateSimilarity = async () => {
    const validTexts = texts.filter((t) => t.text.trim());
    if (validTexts.length < 2 || !apiKey) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/embeddings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-OpenAI-Key": apiKey,
        },
        body: JSON.stringify({
          texts: validTexts.map((t) => t.text.trim()),
          model,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(JSON.stringify(data.error));
      }

      // Calculate similarity matrix
      const embeddings = data.embeddings as number[][];
      const matrix: number[][] = [];

      for (let i = 0; i < embeddings.length; i++) {
        matrix[i] = [];
        for (let j = 0; j < embeddings.length; j++) {
          matrix[i][j] = cosineSimilarity(embeddings[i], embeddings[j]);
        }
      }

      setSimilarityMatrix(matrix);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      let parsedError;
      try {
        parsedError = JSON.parse(errorMessage);
      } catch {
        parsedError = { message: errorMessage };
      }

      setError({
        message: parsedError.message || errorMessage,
        details: parsedError,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const validTexts = texts.filter((t) => t.text.trim());

  if (!isConnected) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-semibold">API Key Required</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Please configure your OpenAI API key in Settings to use the Embeddings playground.
            </p>
            <Button className="mt-4" asChild>
              <a href="/settings">Go to Settings</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Embeddings</h1>
        <p className="mt-2 text-muted-foreground">
          Compare text similarity using embeddings
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Input Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Binary className="h-5 w-5" />
              Compare Texts
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Model</Label>
              <Select value={model} onValueChange={setModel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODELS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-3">
              {texts.map((textInput, index) => (
                <div key={textInput.id} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <Label>Text {index + 1}</Label>
                    {texts.length > 2 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeText(textInput.id)}
                        className="h-6 w-6 p-0"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  <Textarea
                    value={textInput.text}
                    onChange={(e) => updateText(textInput.id, e.target.value)}
                    placeholder={`Enter text ${index + 1}...`}
                    rows={2}
                  />
                </div>
              ))}
            </div>

            <Button variant="outline" onClick={addText} className="w-full">
              <Plus className="mr-2 h-4 w-4" />
              Add Text
            </Button>

            <Button
              onClick={calculateSimilarity}
              disabled={validTexts.length < 2 || isLoading}
              className="w-full"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Calculating...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Calculate Similarity
                </>
              )}
            </Button>

            {error && (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Error</AlertTitle>
                <AlertDescription>
                  <p>{error.message}</p>
                  {error.details && (
                    <div className="mt-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setShowErrorDetails(!showErrorDetails)}
                        className="h-auto p-0 text-xs"
                      >
                        {showErrorDetails ? (
                          <>
                            <ChevronUp className="mr-1 h-3 w-3" />
                            Hide Details
                          </>
                        ) : (
                          <>
                            <ChevronDown className="mr-1 h-3 w-3" />
                            Show Details
                          </>
                        )}
                      </Button>
                      {showErrorDetails && (
                        <pre className="mt-2 overflow-auto rounded bg-destructive/10 p-2 text-xs">
                          {JSON.stringify(error.details, null, 2)}
                        </pre>
                      )}
                    </div>
                  )}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Results Section */}
        <Card>
          <CardHeader>
            <CardTitle>Similarity Matrix</CardTitle>
          </CardHeader>
          <CardContent>
            {similarityMatrix ? (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th className="p-2 text-left text-sm font-medium text-muted-foreground"></th>
                        {validTexts.map((_, i) => (
                          <th
                            key={i}
                            className="p-2 text-center text-sm font-medium text-muted-foreground"
                          >
                            Text {i + 1}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {similarityMatrix.map((row, i) => (
                        <tr key={i}>
                          <td className="p-2 text-sm font-medium text-muted-foreground">
                            Text {i + 1}
                          </td>
                          {row.map((value, j) => (
                            <td key={j} className="p-1">
                              <div
                                className={cn(
                                  "rounded p-2 text-center text-sm font-medium text-white",
                                  getSimilarityColor(value)
                                )}
                              >
                                {value.toFixed(3)}
                              </div>
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Legend */}
                <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <div className="h-3 w-3 rounded bg-red-500" />
                    <span>Low</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="h-3 w-3 rounded bg-yellow-500" />
                    <span>Medium</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="h-3 w-3 rounded bg-green-500" />
                    <span>High</span>
                  </div>
                </div>

                {/* Text previews */}
                <div className="space-y-2 rounded-lg bg-muted p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    Text Previews:
                  </p>
                  {validTexts.map((t, i) => (
                    <div key={t.id} className="text-xs">
                      <span className="font-medium">Text {i + 1}:</span>{" "}
                      <span className="text-muted-foreground">
                        {t.text.length > 50 ? `${t.text.slice(0, 50)}...` : t.text}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <Binary className="mx-auto h-12 w-12" />
                  <p className="mt-2">Similarity results will appear here</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
