"use client";

import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { useApiKey } from "@/contexts/ApiKeyContext";
import { Eye, EyeOff, Check, X, Loader2, Info, Trash2 } from "lucide-react";

export default function SettingsPage() {
  const { apiKey, setApiKey, isConnected, isLoading, testConnection, clearApiKey } = useApiKey();
  const [showKey, setShowKey] = useState(false);
  const [inputKey, setInputKey] = useState(apiKey);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const handleSaveKey = () => {
    setApiKey(inputKey);
    setTestResult(null);
  };

  const handleTestConnection = async () => {
    if (inputKey !== apiKey) {
      setApiKey(inputKey);
    }
    const success = await testConnection();
    setTestResult({
      success,
      message: success
        ? "Successfully connected to OpenAI API!"
        : "Failed to connect. Please check your API key.",
    });
  };

  const handleClearKey = () => {
    clearApiKey();
    setInputKey("");
    setTestResult(null);
  };

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="mt-2 text-muted-foreground">
          Configure your OpenAI API key and preferences
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>API Configuration</CardTitle>
          <CardDescription>
            Enter your OpenAI API key to access the playgrounds
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* API Key Input */}
          <div className="space-y-2">
            <Label htmlFor="api-key">OpenAI API Key</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Input
                  id="api-key"
                  type={showKey ? "text" : "password"}
                  placeholder="sk-..."
                  value={inputKey}
                  onChange={(e) => setInputKey(e.target.value)}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowKey(!showKey)}
                >
                  {showKey ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex gap-3">
            <Button
              onClick={handleTestConnection}
              disabled={!inputKey || isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Testing...
                </>
              ) : (
                "Test Connection"
              )}
            </Button>
            {apiKey && (
              <Button variant="outline" onClick={handleClearKey}>
                <Trash2 className="mr-2 h-4 w-4" />
                Clear Key
              </Button>
            )}
          </div>

          {/* Connection Status */}
          {testResult && (
            <Alert variant={testResult.success ? "default" : "destructive"}>
              {testResult.success ? (
                <Check className="h-4 w-4" />
              ) : (
                <X className="h-4 w-4" />
              )}
              <AlertDescription>{testResult.message}</AlertDescription>
            </Alert>
          )}

          {/* Current status */}
          <div className="flex items-center gap-2 text-sm">
            <div
              className={`h-2 w-2 rounded-full ${
                isConnected ? "bg-green-500" : "bg-red-500"
              }`}
            />
            <span className="text-muted-foreground">
              Status: {isConnected ? "Connected" : "Not connected"}
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Security Note */}
      <Alert>
        <Info className="h-4 w-4" />
        <AlertDescription>
          Your API key is stored locally in your browser&apos;s localStorage and is never
          sent to any server except OpenAI. It is only used to make API requests
          directly from this application.
        </AlertDescription>
      </Alert>
    </div>
  );
}
