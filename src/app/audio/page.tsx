"use client";

import { useState, useRef } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useApiKey } from "@/contexts/ApiKeyContext";
import {
  Volume2,
  Mic,
  Loader2,
  Play,
  Download,
  Upload,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Square,
} from "lucide-react";

interface ApiError {
  message: string;
  details?: unknown;
}

const VOICES = [
  { value: "alloy", label: "Alloy" },
  { value: "echo", label: "Echo" },
  { value: "fable", label: "Fable" },
  { value: "onyx", label: "Onyx" },
  { value: "nova", label: "Nova" },
  { value: "shimmer", label: "Shimmer" },
];

export default function AudioPage() {
  const { apiKey, isConnected } = useApiKey();

  // TTS state
  const [ttsText, setTtsText] = useState("");
  const [voice, setVoice] = useState("alloy");
  const [speed, setSpeed] = useState(1.0);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isTtsLoading, setIsTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState<ApiError | null>(null);
  const [showTtsErrorDetails, setShowTtsErrorDetails] = useState(false);

  // STT state
  const [transcription, setTranscription] = useState("");
  const [isSttLoading, setIsSttLoading] = useState(false);
  const [sttError, setSttError] = useState<ApiError | null>(null);
  const [showSttErrorDetails, setShowSttErrorDetails] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const generateSpeech = async () => {
    if (!ttsText.trim() || !apiKey) return;

    setIsTtsLoading(true);
    setTtsError(null);

    try {
      const response = await fetch("/api/audio/tts", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-OpenAI-Key": apiKey,
        },
        body: JSON.stringify({
          text: ttsText.trim(),
          voice,
          speed,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(JSON.stringify(data.error));
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);

      // Revoke previous URL
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }

      setAudioUrl(url);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      let parsedError;
      try {
        parsedError = JSON.parse(errorMessage);
      } catch {
        parsedError = { message: errorMessage };
      }

      setTtsError({
        message: parsedError.message || errorMessage,
        details: parsedError,
      });
    } finally {
      setIsTtsLoading(false);
    }
  };

  const transcribeAudio = async (audioBlob: Blob) => {
    if (!apiKey) return;

    setIsSttLoading(true);
    setSttError(null);

    try {
      const formData = new FormData();
      formData.append("audio", audioBlob, "audio.webm");

      const response = await fetch("/api/audio/stt", {
        method: "POST",
        headers: {
          "X-OpenAI-Key": apiKey,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(JSON.stringify(data.error));
      }

      setTranscription(data.text);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      let parsedError;
      try {
        parsedError = JSON.parse(errorMessage);
      } catch {
        parsedError = { message: errorMessage };
      }

      setSttError({
        message: parsedError.message || errorMessage,
        details: parsedError,
      });
    } finally {
      setIsSttLoading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      transcribeAudio(file);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setRecordedBlob(blob);
        stream.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
    } catch (err) {
      setSttError({
        message: "Could not access microphone. Please grant permission.",
        details: err,
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  const transcribeRecording = () => {
    if (recordedBlob) {
      transcribeAudio(recordedBlob);
    }
  };

  const downloadAudio = () => {
    if (audioUrl) {
      const a = document.createElement("a");
      a.href = audioUrl;
      a.download = `speech-${voice}-${Date.now()}.mp3`;
      a.click();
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
              Please configure your OpenAI API key in Settings to use the Audio playground.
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
        <h1 className="text-3xl font-bold">Audio</h1>
        <p className="mt-2 text-muted-foreground">
          Text-to-speech and speech-to-text
        </p>
      </div>

      <Tabs defaultValue="tts" className="space-y-6">
        <TabsList>
          <TabsTrigger value="tts">
            <Volume2 className="mr-2 h-4 w-4" />
            Text to Speech
          </TabsTrigger>
          <TabsTrigger value="stt">
            <Mic className="mr-2 h-4 w-4" />
            Speech to Text
          </TabsTrigger>
        </TabsList>

        {/* Text to Speech */}
        <TabsContent value="tts">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Volume2 className="h-5 w-5" />
                  Generate Speech
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label>Text</Label>
                  <Textarea
                    value={ttsText}
                    onChange={(e) => setTtsText(e.target.value)}
                    placeholder="Enter text to convert to speech..."
                    rows={4}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Voice</Label>
                    <Select value={voice} onValueChange={setVoice}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {VOICES.map((v) => (
                          <SelectItem key={v.value} value={v.value}>
                            {v.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label>Speed: {speed.toFixed(1)}x</Label>
                    <Slider
                      value={[speed]}
                      onValueChange={([v]) => setSpeed(v)}
                      min={0.25}
                      max={4.0}
                      step={0.25}
                    />
                  </div>
                </div>

                <Button
                  onClick={generateSpeech}
                  disabled={!ttsText.trim() || isTtsLoading}
                  className="w-full"
                >
                  {isTtsLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Generating...
                    </>
                  ) : (
                    <>
                      <Play className="mr-2 h-4 w-4" />
                      Generate Speech
                    </>
                  )}
                </Button>

                {ttsError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>
                      <p>{ttsError.message}</p>
                      {ttsError.details && (
                        <div className="mt-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowTtsErrorDetails(!showTtsErrorDetails)}
                            className="h-auto p-0 text-xs"
                          >
                            {showTtsErrorDetails ? (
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
                          {showTtsErrorDetails && (
                            <pre className="mt-2 overflow-auto rounded bg-destructive/10 p-2 text-xs">
                              {JSON.stringify(ttsError.details, null, 2)}
                            </pre>
                          )}
                        </div>
                      )}
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Audio Player</CardTitle>
              </CardHeader>
              <CardContent>
                {audioUrl ? (
                  <div className="space-y-4">
                    <audio controls className="w-full" src={audioUrl} />
                    <Button variant="outline" className="w-full" onClick={downloadAudio}>
                      <Download className="mr-2 h-4 w-4" />
                      Download Audio
                    </Button>
                  </div>
                ) : (
                  <div className="flex h-32 items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <Volume2 className="mx-auto h-12 w-12" />
                      <p className="mt-2">Generated audio will appear here</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Speech to Text */}
        <TabsContent value="stt">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mic className="h-5 w-5" />
                  Record or Upload
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Record Audio</Label>
                    <div className="flex gap-2">
                      {isRecording ? (
                        <Button
                          variant="destructive"
                          onClick={stopRecording}
                          className="flex-1"
                        >
                          <Square className="mr-2 h-4 w-4" />
                          Stop
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          onClick={startRecording}
                          className="flex-1"
                        >
                          <Mic className="mr-2 h-4 w-4" />
                          Record
                        </Button>
                      )}
                    </div>
                    {recordedBlob && !isRecording && (
                      <Button
                        onClick={transcribeRecording}
                        disabled={isSttLoading}
                        className="w-full"
                      >
                        {isSttLoading ? (
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        ) : (
                          "Transcribe Recording"
                        )}
                      </Button>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label>Upload File</Label>
                    <Button
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full"
                      disabled={isSttLoading}
                    >
                      <Upload className="mr-2 h-4 w-4" />
                      Choose File
                    </Button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/*"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                  </div>
                </div>

                {isRecording && (
                  <div className="flex items-center justify-center gap-2 rounded-lg bg-destructive/10 p-4">
                    <div className="h-3 w-3 animate-pulse rounded-full bg-destructive" />
                    <span className="text-sm font-medium text-destructive">
                      Recording...
                    </span>
                  </div>
                )}

                {sttError && (
                  <Alert variant="destructive">
                    <AlertCircle className="h-4 w-4" />
                    <AlertTitle>Error</AlertTitle>
                    <AlertDescription>
                      <p>{sttError.message}</p>
                      {sttError.details && (
                        <div className="mt-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setShowSttErrorDetails(!showSttErrorDetails)}
                            className="h-auto p-0 text-xs"
                          >
                            {showSttErrorDetails ? (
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
                          {showSttErrorDetails && (
                            <pre className="mt-2 overflow-auto rounded bg-destructive/10 p-2 text-xs">
                              {JSON.stringify(sttError.details, null, 2)}
                            </pre>
                          )}
                        </div>
                      )}
                    </AlertDescription>
                  </Alert>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Transcription</CardTitle>
              </CardHeader>
              <CardContent>
                {isSttLoading ? (
                  <div className="flex h-32 items-center justify-center">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : transcription ? (
                  <div className="rounded-lg bg-muted p-4">
                    <p className="whitespace-pre-wrap">{transcription}</p>
                  </div>
                ) : (
                  <div className="flex h-32 items-center justify-center text-muted-foreground">
                    <div className="text-center">
                      <Mic className="mx-auto h-12 w-12" />
                      <p className="mt-2">Transcription will appear here</p>
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
