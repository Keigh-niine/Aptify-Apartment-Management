"use client";

import { Languages } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  MAX_TRANSLATION_LENGTH,
  TRANSLATION_LANGUAGES,
  type TranslationLanguageCode,
} from "@/lib/translation";

export function TranslateText({ text }: { text: string }) {
  const languageId = useId();
  const [expanded, setExpanded] = useState(false);
  const [language, setLanguage] = useState<TranslationLanguageCode>("fil");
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
        body: JSON.stringify({ text, language }),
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
      {!expanded ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="gap-1.5"
          onClick={() => setExpanded(true)}
        >
          <Languages className="size-4" aria-hidden />
          Translate
        </Button>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor={languageId} className="sr-only">
              Translate to
            </label>
            <select
              id={languageId}
              value={language}
              onChange={(event) => {
                const selected = TRANSLATION_LANGUAGES.find((item) => item.code === event.target.value);
                if (selected) setLanguage(selected.code);
                setTranslation("");
                setError("");
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
            >
              {TRANSLATION_LANGUAGES.map((item) => (
                <option key={item.code} value={item.code}>
                  {item.name}
                </option>
              ))}
            </select>
            <Button
              type="button"
              size="sm"
              onClick={translate}
              disabled={busy || !text.trim() || text.length > MAX_TRANSLATION_LENGTH}
            >
              {busy ? "Translating…" : "Translate"}
            </Button>
            <button
              type="button"
              className="cursor-pointer text-sm font-medium text-slate-600 hover:text-slate-900"
              onClick={() => {
                setExpanded(false);
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
          <p className="text-xs text-slate-500">
            Text is sent to Google Gemini for translation. The original message won&apos;t change.
          </p>
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {translation && (
        <p aria-live="polite" className="whitespace-pre-line rounded-lg bg-slate-50 p-3 text-sm leading-[22px] text-slate-700">
          {translation}
        </p>
      )}
      {text.length > MAX_TRANSLATION_LENGTH && expanded && (
        <p className="text-sm text-red-700">Text is too long to translate (limit: {MAX_TRANSLATION_LENGTH} characters).</p>
      )}
    </div>
  );
}
