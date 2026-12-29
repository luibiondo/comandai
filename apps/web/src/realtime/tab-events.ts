import type { Schemas } from "@/api/types";
import { API_URL } from "@/lib/config";
import { toApiError } from "@/lib/api-error";
import { SessionEndedError } from "@/session/session-store";
import { createSseParser } from "./sse-parser";

export type TabEvent = Schemas["TabEvent"];
export type RealtimeStatus = "connecting" | "online" | "offline";

type Options = {
  fetcher: (request: Request) => Promise<Response>;
  signal: AbortSignal;
  /** A cada conexão: o que mudou enquanto estava fora não é reenviado, então recarregue. */
  onConnected: () => void;
  onEvent: (event: TabEvent) => void;
  onStatus: (status: RealtimeStatus) => void;
};

/** A API manda um heartbeat a cada 25 s; 60 s em silêncio é conexão morta. */
const SILENCE_MS = 60_000;
const MAX_WAIT_MS = 30_000;

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done);
  });

/** Mantém `GET /events` aberto até `signal` abortar ou a sessão acabar. */
export async function runTabEvents({ fetcher, signal, onConnected, onEvent, onStatus }: Options): Promise<void> {
  let failures = 0;
  while (!signal.aborted) {
    const connection = new AbortController();
    const stop = () => connection.abort();
    signal.addEventListener("abort", stop);
    let watchdog = setTimeout(stop, SILENCE_MS);
    try {
      const response = await fetcher(
        new Request(`${API_URL}/events`, { headers: { accept: "text/event-stream" }, signal: connection.signal }),
      );
      if (!response.ok || !response.body) throw toApiError(response.status, null);
      onStatus("online");
      onConnected();
      const reader = response.body.getReader();
      const aborted = new Promise<never>((_, reject) => {
        connection.signal.addEventListener("abort", () => reject(new Error("Conexão encerrada")));
      });
      aborted.catch(() => undefined);
      const decoder = new TextDecoder();
      const parse = createSseParser();
      for (;;) {
        const { done, value } = await Promise.race([reader.read(), aborted]);
        if (done) break;
        failures = 0;
        clearTimeout(watchdog);
        watchdog = setTimeout(stop, SILENCE_MS);
        for (const message of parse(decoder.decode(value, { stream: true }))) deliver(message.data, onEvent);
      }
    } catch (error) {
      if (error instanceof SessionEndedError) return;
      if (!signal.aborted) onStatus("offline");
    } finally {
      clearTimeout(watchdog);
      signal.removeEventListener("abort", stop);
      connection.abort();
    }
    if (!signal.aborted) await sleep(Math.min(1000 * 2 ** failures++, MAX_WAIT_MS), signal);
  }
}

function deliver(data: string, onEvent: (event: TabEvent) => void) {
  let event: TabEvent;
  try {
    event = JSON.parse(data) as TabEvent;
  } catch {
    return;
  }
  onEvent(event);
}
