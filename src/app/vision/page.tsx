"use client";

import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApiKey } from "@/contexts/ApiKeyContext";
import {
  Eye,
  Loader2,
  Upload,
  Link as LinkIcon,
  X,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from "lucide-react";

interface ImageInput {
  id: string;
  type: "url" | "base64";
  data: string;
  mimeType?: string;
  preview: string;
  name?: string;
}

interface ApiError {
  message: string;
  details?: unknown;
}

export default function VisionPage() {
  const { apiKey, isConnected } = useApiKey();
  const [images, setImages] = useState<ImageInput[]>([]);
  const [imageUrl, setImageUrl] = useState("");
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [showErrorDetails, setShowErrorDetails] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const addImageFromUrl = () => {
    if (!imageUrl.trim()) return;

    const newImage: ImageInput = {
      id: Date.now().toString(),
      type: "url",
      data: imageUrl.trim(),
      preview: imageUrl.trim(),
    };

    setImages((prev) => [...prev, newImage]);
    setImageUrl("");
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = (event.target?.result as string).split(",")[1];
        const newImage: ImageInput = {
          id: `${Date.now()}-${file.name}`,
          type: "base64",
          data: base64,
          mimeType: file.type,
          preview: event.target?.result as string,
          name: file.name,
        };
        setImages((prev) => [...prev, newImage]);
      };
      reader.readAsDataURL(file);
    });

    // Reset file input
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const analyzeImages = async () => {
    if (images.length === 0 || !apiKey) return;

    setIsLoading(true);
    setError(null);
    setResponse("");

    try {
      const res = await fetch("/api/vision", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-OpenAI-Key": apiKey,
        },
        body: JSON.stringify({
          images: images.map((img) => ({
            type: img.type,
            data: img.data,
            mimeType: img.mimeType,
          })),
          question: question.trim() || "What's in this image?",
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(JSON.stringify(data.error));
      }

      setResponse(data.content);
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

  if (!isConnected) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-semibold">API Key Required</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Please configure your OpenAI API key in Settings to use the Vision playground.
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
        <h1 className="text-3xl font-bold">Vision</h1>
        <p className="mt-2 text-muted-foreground">
          Analyze images with GPT-4 Vision
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Input Section */}
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Eye className="h-5 w-5" />
                Add Images
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Tabs defaultValue="upload">
                <TabsList className="mb-4">
                  <TabsTrigger value="upload">
                    <Upload className="mr-2 h-4 w-4" />
                    Upload
                  </TabsTrigger>
                  <TabsTrigger value="url">
                    <LinkIcon className="mr-2 h-4 w-4" />
                    URL
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="upload" className="space-y-4">
                  <div
                    className="cursor-pointer rounded-lg border-2 border-dashed p-8 text-center transition-colors hover:border-primary/50"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="mx-auto h-8 w-8 text-muted-foreground" />
                    <p className="mt-2 text-sm text-muted-foreground">
                      Click to upload or drag and drop
                    </p>
                    <p className="text-xs text-muted-foreground">
                      PNG, JPG, GIF, WebP
                    </p>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileUpload}
                  />
                </TabsContent>

                <TabsContent value="url" className="space-y-4">
                  <div className="flex gap-2">
                    <Input
                      value={imageUrl}
                      onChange={(e) => setImageUrl(e.target.value)}
                      placeholder="https://example.com/image.jpg"
                    />
                    <Button onClick={addImageFromUrl} disabled={!imageUrl.trim()}>
                      Add
                    </Button>
                  </div>
                </TabsContent>
              </Tabs>

              {/* Image Previews */}
              {images.length > 0 && (
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {images.map((image) => (
                    <div key={image.id} className="group relative">
                      <img
                        src={image.preview}
                        alt={image.name || "Uploaded image"}
                        className="aspect-square w-full rounded-lg object-cover"
                      />
                      <Button
                        variant="destructive"
                        size="sm"
                        className="absolute -right-2 -top-2 h-6 w-6 rounded-full p-0 opacity-0 transition-opacity group-hover:opacity-100"
                        onClick={() => removeImage(image.id)}
                      >
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ask a Question</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label>Question</Label>
                <Textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="What's in this image? Describe what you see..."
                  rows={3}
                />
              </div>

              <Button
                onClick={analyzeImages}
                disabled={images.length === 0 || isLoading}
                className="w-full"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Analyze Images
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </div>

        {/* Response Section */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Response</CardTitle>
          </CardHeader>
          <CardContent>
            {error ? (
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
            ) : response ? (
              <div className="prose prose-sm prose-invert max-w-none">
                <div className="whitespace-pre-wrap">{response}</div>
              </div>
            ) : (
              <div className="flex h-48 items-center justify-center text-muted-foreground">
                <div className="text-center">
                  <Eye className="mx-auto h-12 w-12" />
                  <p className="mt-2">Analysis results will appear here</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
