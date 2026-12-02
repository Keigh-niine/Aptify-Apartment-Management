"use client";

import { Languages } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  isTranslationLanguageCode,
  MAX_TRANSLATION_LENGTH,
  TRANSLATION_LANGUAGES,
  type TranslationLanguageCode,
} from "@/lib/translation";
import { translateOnDevice, type LocalModelProgress } from "@/lib/local-ai";

export function TranslateText({ text }: { text: string }) {
  const [translation, setTranslation] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sourceLanguage, setSourceLanguage] = useState<TranslationLanguageCode>("en");
  const [progress, setProgress] = useState<LocalModelProgress | null>(null);

  async function translate() {
    setBusy(true);
    setError("");
    setTranslation("");
    setProgress(null);
    try {
      const supabase = createClient();
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();
      if (authError || !user) {
        throw new Error("Please sign in to translate text.");
      }

      const { data: profile, error: preferenceError } = await supabase
        .from("profiles")
        .select("translation_language")
        .eq("id", user.id)
        .single();
      if (preferenceError || !profile) {
        console.error("Could not load translation language preference:", preferenceError?.message ?? "Profile not found");
        throw new Error("Couldn't load your translation language. Please try again.");
      }
      if (!isTranslationLanguageCode(profile.translation_language)) {
        throw new Error("Choose English or Filipino for on-device translation in Settings.");
      }

      const translated =
        profile.translation_language === sourceLanguage
          ? text
          : await translateOnDevice(text, sourceLanguage, profile.translation_language, setProgress);

      if (!translated.trim() || translated.length > MAX_TRANSLATION_LENGTH * 3) {
        throw new Error("The on-device model returned an unusable translation. Please try again.");
      }
      setTranslation(translated.trim());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn't translate this text. Please try again.");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-xs text-slate-600">
          Text is in
          <select
            value={sourceLanguage}
            onChange={(event) => {
              if (isTranslationLanguageCode(event.target.value)) {
                setSourceLanguage(event.target.value);
              }
            }}
            disabled={busy}
            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-slate-900"
          >
            {TRANSLATION_LANGUAGES.map((language) => (
              <option key={language.code} value={language.code}>
                {language.name}
              </option>
            ))}
          </select>
        </label>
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
      </div>
      <p className="text-xs text-slate-500">
        Translated into your preferred language on this device. The original message won&apos;t change.
      </p>
      {busy && (
        <p aria-live="polite" className="text-xs text-slate-500">
          {progress?.status === "download"
            ? `Downloading the translation model${progress.percent === null ? "…" : `… ${progress.percent}%`}`
            : "Running the translation model on this device…"}
        </p>
      )}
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
