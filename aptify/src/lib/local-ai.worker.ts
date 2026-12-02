import {
  pipeline,
  type ProgressInfo,
  type TranslationPipeline,
  type AutomaticSpeechRecognitionPipeline,
} from "@huggingface/transformers";
import type { TranslationLanguageCode } from "@/lib/translation";

const SPEECH_MODEL = "Xenova/whisper-tiny";
const SPEECH_MODEL_REVISION = "5332fcc35e32a33b86612b9a57a89be7906102b1";
const TRANSLATION_MODELS: Record<string, { id: string; revision: string }> = {
  "en-fil": {
    id: "HackitzLabs/opus-mt-en-tl",
    revision: "d41e954482d27dd129179d20ca680bcbae84866c",
  },
  "fil-en": {
    id: "HackitzLabs/opus-mt-tl-en",
    revision: "3cdff3d5ff100727b95c05c32dbcef8f2ef26507",
  },
};
const MAX_CHUNK_LENGTH = 800;

type WorkerRequest =
  | { id: number; task: "translate"; text: string; source: TranslationLanguageCode; target: TranslationLanguageCode }
  | { id: number; task: "transcribe"; audio: Float32Array };

type WorkerResponse =
  | { id: number; type: "progress"; status: "download" | "inference"; percent: number | null }
  | { id: number; type: "result"; text: string }
  | { id: number; type: "error"; message: string };

let speechPromise: Promise<AutomaticSpeechRecognitionPipeline> | null = null;
const translationPromises = new Map<string, Promise<TranslationPipeline>>();

function reportProgress(id: number, progress: ProgressInfo) {
  if (progress.status === "ready") {
    self.postMessage({ id, type: "progress", status: "inference", percent: null } satisfies WorkerResponse);
    return;
  }
  if (progress.status === "progress_total") {
    self.postMessage({
      id,
      type: "progress",
      status: "download",
      percent: Math.round(progress.progress),
    } satisfies WorkerResponse);
    return;
  }
  if (progress.status === "initiate" || progress.status === "download") {
    self.postMessage({ id, type: "progress", status: "download", percent: null } satisfies WorkerResponse);
  }
}

function loadSpeechModel(id: number) {
  if (!speechPromise) {
    speechPromise = pipeline("automatic-speech-recognition", SPEECH_MODEL, {
      revision: SPEECH_MODEL_REVISION,
      dtype: "q8",
      progress_callback: (progress) => reportProgress(id, progress),
    });
    speechPromise.catch(() => {
      speechPromise = null;
    });
  }
  return speechPromise;
}

function loadTranslationModel(source: TranslationLanguageCode, target: TranslationLanguageCode, id: number) {
  const key = `${source}-${target}`;
  let modelPromise = translationPromises.get(key);
  if (!modelPromise) {
    const model = TRANSLATION_MODELS[key];
    if (!model) throw new Error("This translation direction is not supported on this device.");
    modelPromise = pipeline("translation", model.id, {
      revision: model.revision,
      dtype: "q8",
      progress_callback: (progress) => reportProgress(id, progress),
    });
    translationPromises.set(key, modelPromise);
    modelPromise.catch(() => {
      translationPromises.delete(key);
    });
  }
  return modelPromise;
}

function chunkText(text: string) {
  const chunks: string[] = [];
  let remaining = text.trim();
  while (remaining.length > MAX_CHUNK_LENGTH) {
    let breakAt = remaining.lastIndexOf(" ", MAX_CHUNK_LENGTH);
    if (breakAt < MAX_CHUNK_LENGTH / 2) breakAt = MAX_CHUNK_LENGTH;
    chunks.push(remaining.slice(0, breakAt).trim());
    remaining = remaining.slice(breakAt).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function translate(
  id: number,
  text: string,
  source: TranslationLanguageCode,
  target: TranslationLanguageCode
) {
  const translator = await loadTranslationModel(source, target, id);
  const paragraphs = text.split(/(\n+)/);
  const translated: string[] = [];

  for (const paragraph of paragraphs) {
    if (!paragraph || /^\n+$/.test(paragraph)) {
      translated.push(paragraph);
      continue;
    }
    const chunks = chunkText(paragraph);
    const results: string[] = [];
    for (const chunk of chunks) {
      const output = await translator(chunk);
      const result = output[0]?.translation_text?.trim();
      if (!result) throw new Error("The translation model returned an empty result.");
      results.push(result);
    }
    translated.push(results.join(" "));
  }
  return translated.join("");
}

self.addEventListener("message", async (event: MessageEvent<WorkerRequest>) => {
  const { id } = event.data;
  try {
    let text: string;
    if (event.data.task === "transcribe") {
      const transcriber = await loadSpeechModel(id);
      reportProgress(id, { status: "ready", task: "automatic-speech-recognition", model: SPEECH_MODEL });
      const output = await transcriber(event.data.audio);
      text = output.text;
    } else {
      text = await translate(id, event.data.text, event.data.source, event.data.target);
    }
    self.postMessage({ id, type: "result", text } satisfies WorkerResponse);
  } catch (error) {
    console.error("Local AI inference failed.", error);
    self.postMessage({
      id,
      type: "error",
      message: "The on-device model couldn't complete this request. Check your connection and try again.",
    } satisfies WorkerResponse);
  }
});
