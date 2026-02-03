"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

interface ApiKeyContextType {
  apiKey: string;
  setApiKey: (key: string) => void;
  isConnected: boolean;
  isLoading: boolean;
  testConnection: () => Promise<boolean>;
  clearApiKey: () => void;
}

const ApiKeyContext = createContext<ApiKeyContextType | undefined>(undefined);

export function ApiKeyProvider({ children }: { children: React.ReactNode }) {
  const [apiKey, setApiKeyState] = useState<string>("");
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);

  // Load API key from localStorage on mount
  useEffect(() => {
    const storedKey = localStorage.getItem("openai-api-key");
    if (storedKey) {
      setApiKeyState(storedKey);
    }
  }, []);

  const setApiKey = useCallback((key: string) => {
    setApiKeyState(key);
    if (key) {
      localStorage.setItem("openai-api-key", key);
    } else {
      localStorage.removeItem("openai-api-key");
    }
    setIsConnected(false);
  }, []);

  const clearApiKey = useCallback(() => {
    setApiKeyState("");
    localStorage.removeItem("openai-api-key");
    setIsConnected(false);
  }, []);

  const testConnection = useCallback(async (): Promise<boolean> => {
    if (!apiKey) {
      setIsConnected(false);
      return false;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/test-connection", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-OpenAI-Key": apiKey,
        },
      });

      const success = response.ok;
      setIsConnected(success);
      return success;
    } catch {
      setIsConnected(false);
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [apiKey]);

  return (
    <ApiKeyContext.Provider
      value={{
        apiKey,
        setApiKey,
        isConnected,
        isLoading,
        testConnection,
        clearApiKey,
      }}
    >
      {children}
    </ApiKeyContext.Provider>
  );
}

export function useApiKey() {
  const context = useContext(ApiKeyContext);
  if (context === undefined) {
    throw new Error("useApiKey must be used within an ApiKeyProvider");
  }
  return context;
}
