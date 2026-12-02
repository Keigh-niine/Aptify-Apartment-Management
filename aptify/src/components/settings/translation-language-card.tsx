"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import {
  isTranslationLanguageCode,
  TRANSLATION_LANGUAGES,
  type TranslationLanguageCode,
} from "@/lib/translation";
import { SettingsCard } from "./settings-card";

export function TranslationLanguageCard({
  userId,
  initialLanguage,
}: {
  userId: string;
  initialLanguage: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [language, setLanguage] = useState<TranslationLanguageCode>(
    isTranslationLanguageCode(initialLanguage) ? initialLanguage : "fil"
  );
  const [saving, setSaving] = useState(false);
  const hasUnsupportedSavedLanguage = !isTranslationLanguageCode(initialLanguage);

  async function saveLanguage() {
    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({ translation_language: language })
      .eq("id", userId);

    if (error) {
      toast("err", "Couldn't save your translation language. Please try again.");
      setSaving(false);
      return;
    }

    toast("ok", "Translation language saved.");
    setSaving(false);
    router.refresh();
  }

  return (
    <SettingsCard title="Language used for translation">
      <label htmlFor="translation-language" className="text-sm font-medium text-slate-700">
        Translate messages into
      </label>
      <select
        id="translation-language"
        value={language}
        onChange={(event) => {
          const selected = TRANSLATION_LANGUAGES.find((item) => item.code === event.target.value);
          if (selected) setLanguage(selected.code);
        }}
        className="w-full max-w-sm rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
      >
        {TRANSLATION_LANGUAGES.map((item) => (
          <option key={item.code} value={item.code}>
            {item.name}
          </option>
        ))}
      </select>
      {hasUnsupportedSavedLanguage && (
        <p className="text-sm text-amber-800">
          Your saved language isn&apos;t available for on-device translation. Choose English or Filipino and save.
        </p>
      )}
      <div>
        <Button
          type="button"
          onClick={saveLanguage}
          disabled={saving || (!hasUnsupportedSavedLanguage && language === initialLanguage)}
        >
          {saving ? "Saving…" : "Save changes"}
        </Button>
      </div>
    </SettingsCard>
  );
}
