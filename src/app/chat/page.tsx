"use client";

import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApiKey } from "@/contexts/ApiKeyContext";
import {
  Send,
  Loader2,
  Trash2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  DollarSign,
  Zap,
  Copy,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ChatMessage,
  AVAILABLE_MODELS,
  estimateTokens,
  estimateCost,
  formatCost,
} from "@/lib/openai-helpers";

interface MessageWithMeta extends ChatMessage {
  id: string;
  tokens?: number;
}

interface ApiErrorState {
  message: string;
  details?: unknown;
}

export default function ChatPage() {
  const { apiKey, isConnected } = useApiKey();
  const [messages, setMessages] = useState<MessageWithMeta[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<ApiErrorState | null>(null);
  const [showErrorDetails, setShowErrorDetails] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Model settings
  const [model, setModel] = useState("gpt-4o");
  const [temperature, setTemperature] = useState(0.7);
  const [maxTokens, setMaxTokens] = useState(4096);
  const [systemPrompt, setSystemPrompt] = useState("You are a helpful assistant.");

  // Comparison mode
  const [compareMode, setCompareMode] = useState(false);
  const [compareModel, setCompareModel] = useState("gpt-3.5-turbo");
  const [compareMessages, setCompareMessages] = useState<MessageWithMeta[]>([]);
  const [isCompareLoading, setIsCompareLoading] = useState(false);

  // Token tracking
  const [totalInputTokens, setTotalInputTokens] = useState(0);
  const [totalOutputTokens, setTotalOutputTokens] = useState(0);

  const scrollRef = useRef<HTMLDivElement>(null);
  const compareScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    compareScrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [compareMessages]);

  const sendMessage = async (targetModel: string, isCompare: boolean = false) => {
    if (!input.trim() || !apiKey) return;

    const userMessage: MessageWithMeta = {
      id: Date.now().toString(),
      role: "user",
      content: input.trim(),
      tokens: estimateTokens(input.trim()),
    };

    const currentMessages = isCompare ? compareMessages : messages;
    const setCurrentMessages = isCompare ? setCompareMessages : setMessages;
    const setCurrentLoading = isCompare ? setIsCompareLoading : setIsLoading;

    setCurrentMessages([...currentMessages, userMessage]);
    if (!isCompare) {
      setInput("");
      setError(null);
    }
    setCurrentLoading(true);

    const assistantId = (Date.now() + 1).toString();
    let assistantContent = "";

    try {
      const allMessages = [
        { role: "system" as const, content: systemPrompt },
        ...currentMessages.map((m) => ({ role: m.role, content: m.content })),
        { role: "user" as const, content: userMessage.content },
      ];

      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-OpenAI-Key": apiKey,
        },
        body: JSON.stringify({
          messages: allMessages,
          model: targetModel,
          temperature,
          maxTokens,
          stream: true,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(JSON.stringify(errorData.error));
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();

      if (!reader) throw new Error("No response body");

      // Add empty assistant message
      setCurrentMessages((prev) => [
        ...prev,
        { id: assistantId, role: "assistant", content: "" },
      ]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        const chunk = decoder.decode(value);
        const lines = chunk.split("\n");

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const data = line.slice(6);
            if (data === "[DONE]") continue;

            try {
              const parsed = JSON.parse(data);
              if (parsed.error) {
                throw new Error(parsed.error);
              }
              if (parsed.content) {
                assistantContent += parsed.content;
                setCurrentMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId
                      ? { ...m, content: assistantContent }
                      : m
                  )
                );
              }
              if (parsed.usage) {
                setTotalInputTokens((prev) => prev + (parsed.usage.prompt_tokens || 0));
                setTotalOutputTokens((prev) => prev + (parsed.usage.completion_tokens || 0));
              }
            } catch {
              // Skip invalid JSON
            }
          }
        }
      }

      // Update final message with token count
      const outputTokens = estimateTokens(assistantContent);
      setCurrentMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, tokens: outputTokens } : m
        )
      );
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      let parsedError;
      try {
        parsedError = JSON.parse(errorMessage);
      } catch {
        parsedError = { message: errorMessage };
      }

      if (!isCompare) {
        setError({
          message: parsedError.message || errorMessage,
          details: parsedError,
        });
      }

      // Remove the empty assistant message on error
      setCurrentMessages((prev) => prev.filter((m) => m.id !== assistantId));
    } finally {
      setCurrentLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;

    const inputText = input;
    await sendMessage(model, false);

    if (compareMode) {
      // Send the same message to the comparison model
      setInput(inputText);
      await sendMessage(compareModel, true);
    }
  };

  const clearChat = () => {
    setMessages([]);
    setCompareMessages([]);
    setTotalInputTokens(0);
    setTotalOutputTokens(0);
    setError(null);
  };

  const copyMessage = async (content: string, id: string) => {
    await navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const totalCost = estimateCost(model, totalInputTokens, totalOutputTokens);

  if (!isConnected) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Card className="max-w-md">
          <CardContent className="pt-6 text-center">
            <AlertCircle className="mx-auto h-12 w-12 text-muted-foreground" />
            <h2 className="mt-4 text-lg font-semibold">API Key Required</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Please configure your OpenAI API key in Settings to use the Chat playground.
            </p>
            <Button className="mt-4" asChild>
              <a href="/settings">Go to Settings</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const renderMessages = (msgs: MessageWithMeta[], isCompareView: boolean = false) => (
    <div className="space-y-4">
      {msgs.map((message) => (
        <div
          key={message.id}
          className={cn(
            "flex",
            message.role === "user" ? "justify-end" : "justify-start"
          )}
        >
          <div
            className={cn(
              "group relative max-w-[80%] rounded-lg px-4 py-3",
              message.role === "user"
                ? "bg-primary text-primary-foreground"
                : "bg-muted"
            )}
          >
            <div className="whitespace-pre-wrap break-words">{message.content}</div>
            {message.tokens && (
              <div className="mt-1 text-xs opacity-60">
                ~{message.tokens} tokens
              </div>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="absolute -right-10 top-0 hidden h-8 w-8 p-0 group-hover:flex"
              onClick={() => copyMessage(message.content, message.id)}
            >
              {copiedId === message.id ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </Button>
          </div>
        </div>
      ))}
      <div ref={isCompareView ? compareScrollRef : scrollRef} />
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-4">
      {/* Settings Panel */}
      <Card className="w-72 shrink-0">
        <CardHeader className="pb-4">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Zap className="h-5 w-5" />
            Settings
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Model Selection */}
          <div className="space-y-2">
            <Label>Model</Label>
            <Select value={model} onValueChange={setModel}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AVAILABLE_MODELS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Temperature */}
          <div className="space-y-2">
            <Label>Temperature: {temperature.toFixed(1)}</Label>
            <Slider
              value={[temperature]}
              onValueChange={([v]) => setTemperature(v)}
              min={0}
              max={2}
              step={0.1}
            />
          </div>

          {/* Max Tokens */}
          <div className="space-y-2">
            <Label>Max Tokens</Label>
            <Input
              type="number"
              value={maxTokens}
              onChange={(e) => setMaxTokens(parseInt(e.target.value) || 4096)}
              min={1}
              max={128000}
            />
          </div>

          {/* System Prompt */}
          <div className="space-y-2">
            <Label>System Prompt</Label>
            <Textarea
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              rows={3}
              className="text-sm"
            />
          </div>

          {/* Compare Mode */}
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="compare-mode"
                checked={compareMode}
                onChange={(e) => setCompareMode(e.target.checked)}
                className="rounded"
              />
              <Label htmlFor="compare-mode">Compare Models</Label>
            </div>
            {compareMode && (
              <Select value={compareModel} onValueChange={setCompareModel}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_MODELS.filter((m) => m.value !== model).map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Token Usage */}
          <div className="rounded-lg bg-muted p-3 text-sm">
            <div className="flex items-center gap-2 font-medium">
              <DollarSign className="h-4 w-4" />
              Token Usage
            </div>
            <div className="mt-2 space-y-1 text-muted-foreground">
              <div className="flex justify-between">
                <span>Input:</span>
                <span>{totalInputTokens.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Output:</span>
                <span>{totalOutputTokens.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t pt-1 font-medium text-foreground">
                <span>Est. Cost:</span>
                <span>{formatCost(totalCost.totalCost)}</span>
              </div>
            </div>
          </div>

          <Button variant="outline" className="w-full" onClick={clearChat}>
            <Trash2 className="mr-2 h-4 w-4" />
            Clear Chat
          </Button>
        </CardContent>
      </Card>

      {/* Chat Area */}
      <div className="flex flex-1 flex-col">
        {compareMode ? (
          <Tabs defaultValue="main" className="flex flex-1 flex-col">
            <TabsList className="w-fit">
              <TabsTrigger value="main">
                {AVAILABLE_MODELS.find((m) => m.value === model)?.label || model}
              </TabsTrigger>
              <TabsTrigger value="compare">
                {AVAILABLE_MODELS.find((m) => m.value === compareModel)?.label || compareModel}
              </TabsTrigger>
            </TabsList>
            <TabsContent value="main" className="flex-1">
              <Card className="flex h-full flex-col">
                <ScrollArea className="flex-1 p-4">
                  {messages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      Start a conversation...
                    </div>
                  ) : (
                    renderMessages(messages)
                  )}
                  {isLoading && (
                    <div className="flex justify-start">
                      <div className="rounded-lg bg-muted px-4 py-3">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                    </div>
                  )}
                </ScrollArea>
              </Card>
            </TabsContent>
            <TabsContent value="compare" className="flex-1">
              <Card className="flex h-full flex-col">
                <ScrollArea className="flex-1 p-4">
                  {compareMessages.length === 0 ? (
                    <div className="flex h-full items-center justify-center text-muted-foreground">
                      Comparison responses will appear here...
                    </div>
                  ) : (
                    renderMessages(compareMessages, true)
                  )}
                  {isCompareLoading && (
                    <div className="flex justify-start">
                      <div className="rounded-lg bg-muted px-4 py-3">
                        <Loader2 className="h-5 w-5 animate-spin" />
                      </div>
                    </div>
                  )}
                </ScrollArea>
              </Card>
            </TabsContent>
          </Tabs>
        ) : (
          <Card className="flex flex-1 flex-col">
            <ScrollArea className="flex-1 p-4">
              {messages.length === 0 ? (
                <div className="flex h-full items-center justify-center text-muted-foreground">
                  Start a conversation...
                </div>
              ) : (
                renderMessages(messages)
              )}
              {isLoading && (
                <div className="flex justify-start">
                  <div className="rounded-lg bg-muted px-4 py-3">
                    <Loader2 className="h-5 w-5 animate-spin" />
                  </div>
                </div>
              )}
            </ScrollArea>
          </Card>
        )}

        {/* Error Display */}
        {error && (
          <Alert variant="destructive" className="mt-4">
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

        {/* Input Area */}
        <form onSubmit={handleSubmit} className="mt-4 flex gap-2">
          <Textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type your message..."
            className="min-h-[60px] resize-none"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
          />
          <Button
            type="submit"
            disabled={!input.trim() || isLoading}
            className="h-auto px-6"
          >
            {isLoading ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <Send className="h-5 w-5" />
            )}
          </Button>
        </form>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          Press Enter to send, Shift+Enter for new line
        </p>
      </div>
    </div>
  );
}
