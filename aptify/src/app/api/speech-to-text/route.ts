import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

const MAX_AUDIO_BYTES = 4 * 1024 * 1024;
const MAX_TRANSCRIPT_LENGTH = 5_000;
const AI_TIMEOUT_MS = 60_000;
const RATE_LIMIT_MAX = 10;
const RATE_LIMIT_WINDOW_MS = 10 * 60_000;
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models";
const TRANSCRIPTION_INSTRUCTION =
  "Transcribe the audio exactly in the language spoken. Do not translate, summarize, or add words. Return only the spoken words.";

const recentRequests = new Map<string, number[]>();

function isRateLimited(userId: string) {
  const now = Date.now();
  const recent = (recentRequests.get(userId) ?? []).filter((time) => now - time < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX) {
    recentRequests.set(userId, recent);
    return true;
  }
  recent.push(now);
  recentRequests.set(userId, recent);
  if (recentRequests.size > 5_000) {
    for (const [id, times] of recentRequests) {
      if (times.every((time) => now - time >= RATE_LIMIT_WINDOW_MS)) recentRequests.delete(id);
    }
  }
  return false;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Please sign in to use speech-to-text." }, { status: 401 });
  }

  const [{ data: properties, error: propertyError }, { data: leases, error: leaseError }] =
    await Promise.all([
      supabase.from("properties").select("id").eq("owner_id", user.id).limit(1),
      supabase.from("leases").select("id").eq("tenant_id", user.id).eq("status", "active").limit(1),
    ]);

  if (propertyError || leaseError) {
    console.error("Could not verify speech-to-text access.", propertyError?.message ?? leaseError?.message);
    return NextResponse.json({ error: "Couldn't verify your account. Please try again." }, { status: 500 });
  }
  if (!properties?.length && !leases?.length) {
    return NextResponse.json({ error: "Join a unit or add a property to use speech-to-text." }, { status: 403 });
  }

  if (isRateLimited(user.id)) {
    return NextResponse.json(
      { error: "You've used speech-to-text a lot. Please wait a few minutes." },
      { status: 429 }
    );
  }

  if (Number(request.headers.get("content-length")) > MAX_AUDIO_BYTES + 100_000) {
    return NextResponse.json({ error: "The recording is too large. Please record a shorter message." }, { status: 413 });
  }

  let audio: FormDataEntryValue | null;
  try {
    audio = (await request.formData()).get("audio");
  } catch {
    return NextResponse.json({ error: "The audio upload is invalid. Please try again." }, { status: 400 });
  }
  if (!(audio instanceof File) || audio.type !== "audio/wav" || audio.size === 0 || audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: "Upload a WAV recording up to 4 MB." }, { status: 400 });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "Speech-to-text is not configured yet. Please try again later." },
      { status: 503 }
    );
  }

  const model = process.env.GEMINI_TRANSCRIPTION_MODEL ?? "gemini-3.5-transcribe";
  let aiResponse: Response;
  try {
    const data = Buffer.from(await audio.arrayBuffer()).toString("base64");
    aiResponse = await fetch(`${GEMINI_API_URL}/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              { text: TRANSCRIPTION_INSTRUCTION },
              { inlineData: { mimeType: "audio/wav", data } },
            ],
          },
        ],
        generationConfig: { temperature: 0, maxOutputTokens: 2048 },
      }),
      signal: AbortSignal.timeout(AI_TIMEOUT_MS),
    });
  } catch (error) {
    console.error("Gemini transcription request failed.", error);
    return NextResponse.json(
      { error: "Couldn't reach the transcription service. Please try again." },
      { status: 502 }
    );
  }

  if (!aiResponse.ok) {
    const detail = await aiResponse.text().catch(() => "");
    console.error(
      `Gemini returned an unsuccessful transcription response. status=${aiResponse.status} model=${model}`,
      detail.slice(0, 500)
    );
    return NextResponse.json(
      { error: "The transcription service couldn't transcribe this recording. Please try again." },
      { status: 502 }
    );
  }

  let completion: unknown;
  try {
    completion = await aiResponse.json();
  } catch {
    return NextResponse.json(
      { error: "The transcription service returned an invalid response. Please try again." },
      { status: 502 }
    );
  }

  const candidates =
    completion && typeof completion === "object" && "candidates" in completion
      ? completion.candidates
      : undefined;
  const firstCandidate = Array.isArray(candidates) ? candidates[0] : undefined;
  const content =
    firstCandidate && typeof firstCandidate === "object" && "content" in firstCandidate
      ? firstCandidate.content
      : undefined;
  const parts =
    content && typeof content === "object" && "parts" in content ? content.parts : undefined;
  const transcript =
    Array.isArray(parts)
      ? parts
          .map((part) =>
            part && typeof part === "object" && "text" in part && typeof part.text === "string"
              ? part.text
              : ""
          )
          .join("")
          .trim()
      : "";

  if (!transcript || transcript.length > MAX_TRANSCRIPT_LENGTH) {
    return NextResponse.json(
      { error: "The transcription service returned an unusable transcript. Please try again." },
      { status: 502 }
    );
  }

  return NextResponse.json({ transcript });
}
