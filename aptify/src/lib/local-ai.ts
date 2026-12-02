import type { TranslationLanguageCode } from "@/lib/translation";

export type LocalModelProgress = {
  status: "download" | "inference";
  percent: number | null;
};

type WorkerTask =
  | { task: "translate"; text: string; source: TranslationLanguageCode; target: TranslationLanguageCode }
  | { task: "transcribe"; audio: Float32Array };

type WorkerResponse =
  | { id: number; type: "progress"; status: "download" | "inference"; percent: number | null }
  | { id: number; type: "result"; text: string }
  | { id: number; type: "error"; message: string };

type PendingRequest = {
  resolve: (text: string) => void;
  reject: (error: Error) => void;
  onProgress?: (progress: LocalModelProgress) => void;
  signal?: AbortSignal;
  abort?: () => void;
};

let worker: Worker | null = null;
let nextRequestId = 0;
const pendingRequests = new Map<number, PendingRequest>();

function failPendingRequests(error: Error) {
  for (const [id, request] of pendingRequests) {
    request.signal?.removeEventListener("abort", request.abort!);
    request.reject(error);
    pendingRequests.delete(id);
  }
}

function getWorker() {
  if (worker) return worker;

  worker = new Worker(new URL("./local-ai.worker.ts", import.meta.url), { type: "module" });
  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const response = event.data;
    const request = pendingRequests.get(response.id);
    if (!request) return;

    if (response.type === "progress") {
      request.onProgress?.({ status: response.status, percent: response.percent });
      return;
    }

    request.signal?.removeEventListener("abort", request.abort!);
    pendingRequests.delete(response.id);
    if (response.type === "result") request.resolve(response.text);
    else request.reject(new Error(response.message));
  };
  worker.onerror = (event) => {
    const error = new Error(event.message || "The local AI worker failed.");
    failPendingRequests(error);
    worker?.terminate();
    worker = null;
  };

  return worker;
}

function runWorkerTask(
  request: WorkerTask,
  options: {
    onProgress?: (progress: LocalModelProgress) => void;
    signal?: AbortSignal;
    transfer?: Transferable[];
  } = {}
) {
  const id = ++nextRequestId;
  const activeWorker = getWorker();

  return new Promise<string>((resolve, reject) => {
    const pending: PendingRequest = {
      resolve,
      reject,
      onProgress: options.onProgress,
      signal: options.signal,
    };

    if (options.signal?.aborted) {
      reject(new DOMException("The operation was aborted.", "AbortError"));
      return;
    }
    if (options.signal) {
      pending.abort = () => {
        pendingRequests.delete(id);
        reject(new DOMException("The operation was aborted.", "AbortError"));
      };
      options.signal.addEventListener("abort", pending.abort, { once: true });
    }
    pendingRequests.set(id, pending);
    try {
      activeWorker.postMessage({ ...request, id }, options.transfer ?? []);
    } catch (error) {
      pendingRequests.delete(id);
      options.signal?.removeEventListener("abort", pending.abort!);
      reject(error instanceof Error ? error : new Error("Could not send the request to the local AI worker."));
    }
  });
}

export function translateOnDevice(
  text: string,
  source: TranslationLanguageCode,
  target: TranslationLanguageCode,
  onProgress?: (progress: LocalModelProgress) => void,
  signal?: AbortSignal
) {
  return runWorkerTask({ task: "translate", text, source, target }, { onProgress, signal });
}

export function transcribeOnDevice(
  audio: Float32Array,
  onProgress?: (progress: LocalModelProgress) => void,
  signal?: AbortSignal
) {
  return runWorkerTask(
    { task: "transcribe", audio },
    { onProgress, signal, transfer: [audio.buffer] }
  );
}
