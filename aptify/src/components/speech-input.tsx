"use client";

import { LoaderCircle, Mic, Square } from "lucide-react";
import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui/button";
import { transcribeOnDevice, type LocalModelProgress } from "@/lib/local-ai";

const SAMPLE_RATE = 16_000;
const MAX_RECORDING_MS = 45_000;

type Phase = "idle" | "recording" | "transcribing";

function resampleAudio(audio: AudioBuffer) {
  const sampleCount = Math.ceil((audio.length * SAMPLE_RATE) / audio.sampleRate);
  const samples = new Float32Array(sampleCount);
  const channels = Array.from({ length: audio.numberOfChannels }, (_, i) => audio.getChannelData(i));

  for (let i = 0; i < sampleCount; i++) {
    const position = (i * audio.sampleRate) / SAMPLE_RATE;
    const left = Math.floor(position);
    const right = Math.min(left + 1, audio.length - 1);
    const fraction = position - left;
    let sample = 0;
    for (const channel of channels) {
      sample += channel[left] * (1 - fraction) + channel[right] * fraction;
    }
    samples[i] = sample / channels.length;
  }

  return samples;
}

export function SpeechInput({
  value,
  onChange,
  maxLength,
  disabled = false,
  multiline = false,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  disabled?: boolean;
  multiline?: boolean;
  children: ReactNode;
}) {
  const toast = useToast();
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState<LocalModelProgress | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const timer = useRef<number | null>(null);
  const cancelled = useRef(false);
  const requestController = useRef<AbortController | null>(null);

  useEffect(() => {
    cancelled.current = false;
    return () => {
      cancelled.current = true;
      if (timer.current !== null) window.clearTimeout(timer.current);
      requestController.current?.abort();
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);

  async function transcribe(chunks: Blob[], mimeType: string) {
    setPhase("transcribing");
    setProgress(null);
    let audioContext: AudioContext | null = null;
    try {
      const recording = new Blob(chunks, { type: mimeType });
      audioContext = new AudioContext();
      const decoded = await audioContext.decodeAudioData(await recording.arrayBuffer());
      const samples = resampleAudio(decoded);
      if (samples.byteLength === 0 || samples.byteLength > 4 * 1024 * 1024) {
        toast("err", "That recording is too large. Please record a shorter message.");
        return;
      }

      const controller = new AbortController();
      requestController.current = controller;
      const transcript = await transcribeOnDevice(
        samples,
        setProgress,
        controller.signal
      );
      requestController.current = null;

      if (!transcript.trim()) {
        toast("err", "No speech was detected. Please try again.");
        return;
      }

      const prefix = value.trimEnd();
      const separator = prefix ? " " : "";
      const available = maxLength - prefix.length - separator.length;
      if (available <= 0) {
        toast("err", "This field has reached its character limit.");
        return;
      }
      const trimmedTranscript = transcript.trim();
      if (trimmedTranscript.length > available) {
        toast("info", "Some words were omitted because this field reached its character limit.");
      }
      onChange(`${prefix}${separator}${trimmedTranscript.slice(0, available)}`);
    } catch (error) {
      if (!cancelled.current) {
        console.error("On-device speech transcription failed.", error);
        toast("err", "Couldn't transcribe your recording. Check your connection and try again.");
      }
    } finally {
      if (audioContext && audioContext.state !== "closed") {
        await audioContext.close().catch((error: unknown) => {
          console.error("Could not close the audio context.", error);
        });
      }
      if (!cancelled.current) {
        setPhase("idle");
        setProgress(null);
      }
    }
  }

  async function startRecording() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      toast("err", "Microphone recording isn't supported in this browser.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      let activeRecorder: MediaRecorder;
      try {
        activeRecorder = new MediaRecorder(stream);
      } catch {
        stream.getTracks().forEach((track) => track.stop());
        toast("err", "Couldn't start microphone recording in this browser.");
        return;
      }
      recorder.current = activeRecorder;
      activeRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunks.push(event.data);
      };
      activeRecorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        if (timer.current !== null) window.clearTimeout(timer.current);
        timer.current = null;
        recorder.current = null;
        if (!cancelled.current && chunks.length > 0) void transcribe(chunks, activeRecorder.mimeType);
        else if (!cancelled.current) setPhase("idle");
      };
      activeRecorder.start();
      setPhase("recording");
      timer.current = window.setTimeout(() => {
        if (activeRecorder.state === "recording") activeRecorder.stop();
      }, MAX_RECORDING_MS);
    } catch {
      toast("err", "Couldn't access your microphone. Check browser permissions and try again.");
    }
  }

  function stopRecording() {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    if (recorder.current?.state === "recording") recorder.current.stop();
  }

  return (
    <div className="flex w-full flex-col items-start gap-1">
      <div className="relative w-full">
        {children}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className={`absolute right-2 size-9 !p-0 ${multiline ? "bottom-2" : "bottom-1"}`}
          disabled={disabled || phase === "transcribing"}
          onClick={phase === "recording" ? stopRecording : startRecording}
          aria-label={
            phase === "recording"
              ? "Stop recording"
              : phase === "transcribing"
                ? "Transcribing speech"
                : "Dictate text"
          }
          title={
            phase === "recording"
              ? "Stop recording"
              : phase === "transcribing"
                ? "Transcribing speech"
                : "Dictate text"
          }
        >
          {phase === "recording" ? (
            <Square className="size-4" aria-hidden />
          ) : phase === "transcribing" ? (
            <LoaderCircle className="size-4 animate-spin" aria-hidden />
          ) : (
            <Mic className="size-4" aria-hidden />
          )}
        </Button>
      </div>
      <span className="self-end text-right text-[11px] text-slate-500" aria-live="polite">
        {phase === "recording"
          ? "Recording… select Stop recording when finished."
          : phase === "transcribing"
            ? progress?.status === "download"
              ? `Downloading the speech model${progress.percent === null ? "…" : `… ${progress.percent}%`}`
              : "Transcribing on this device…"
            : "Audio stays on this device. First use downloads a speech model."}
      </span>
    </div>
  );
}
