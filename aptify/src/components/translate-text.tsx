"use client";

import { Languages } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MAX_TRANSLATION_LENGTH } from "@/lib/translation";

export function TranslateText({ text }: { text: string }) {
  const [translation, setTranslation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function translate() {
    setBusy(true);
    setError("");
    setTranslation("");
    try {
      const response = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const result: unknown = await response.json();
      if (!response.ok) {
        const message =
          result && typeof result === "object" && "error" in result && typeof result.error === "string"
            ? result.error
            : "Couldn't translate this text. Please try again.";
        throw new Error(message);
      }
      if (!result || typeof result !== "object" || !("translation" in result) || typeof result.translation !== "string") {
        throw new Error("The translation service returned an invalid response. Please try again.");
      }
      setTranslation(result.translation);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn't translate this text. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        className="gap-1.5"
        onClick={translate}
        disabled={busy || !text.trim() || text.length > MAX_TRANSLATION_LENGTH}
      >
        <Languages className="size-4" aria-hidden />
        {busy ? "Translating…" : "Translate"}
      </Button>
      <p className="text-xs text-slate-500">
        Translated into your preferred language. Text is sent to Google Gemini; the original message won&apos;t change.
      </p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {translation && (
        <p aria-live="polite" className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm leading-[22px] text-slate-700">
          {translation}
        </p>
      )}
      {text.length > MAX_TRANSLATION_LENGTH && (
        <p className="text-sm text-red-700">Text is too long to translate (limit: {MAX_TRANSLATION_LENGTH} characters).</p>
      )}
    </div>
  );
}
