import { NetworkError } from "@/lib/api-error";
import { SessionEndedError } from "@/session/session-store";
import { createSseParser } from "./sse-parser";
import { runTabEvents } from "./tab-events";

describe("sse-parser", () => {
  const parse = (...chunks: string[]) => {
    const p = createSseParser();
    return chunks.flatMap((c) => p(c));
  };
  test("evento partido entre pedaços", () => {
    expect(parse("event: tab.op", 'ened\ndata: {"a"', ":1}\n", "\n")).toEqual([{ event: "tab.opened", data: '{"a":1}' }]);
  });
  test("comentário não vira evento", () => expect(parse(": heartbeat\n\n")).toEqual([]));
  test("vários eventos no mesmo pedaço", () => {
    expect(parse("data: 1\n\ndata: 2\n\n")).toEqual([{ event: "message", data: "1" }, { event: "message", data: "2" }]);
  });
  test("aceita \\r\\n, inclusive partido no meio", () => {
    expect(parse("data: 1\r", "\n\r", "\ndata: 2\r\n\r\n").map((e) => e.data)).toEqual(["1", "2"]);
  });
  test("junta várias linhas de data", () => expect(parse("data: a\ndata: b\n\n")[0].data).toBe("a\nb"));
});

describe("runTabEvents", () => {
  const event = 'event: tab.closed\ndata: {"type":"tab.closed","tabId":"t1","at":"2026-01-01T00:00:00Z"}\n\n';
  function stream() {
    let ctrl!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({ start: (c) => void (ctrl = c) });
    return { res: new Response(body), push: (s: string) => ctrl.enqueue(new TextEncoder().encode(s)), close: () => ctrl.close() };
  }
  function start(fetcher: (r: Request) => Promise<Response>) {
    const abort = new AbortController();
    const h = { onConnected: vi.fn(), onEvent: vi.fn(), onStatus: vi.fn() };
    const mock = vi.fn(fetcher);
    void runTabEvents({ fetcher: mock, signal: abort.signal, ...h });
    return { ...h, mock, abort };
  }
  const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms);
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  test("entrega eventos e avisa ao conectar", async () => {
    const s = stream();
    const r = start(async () => s.res);
    await tick();
    expect(r.onConnected).toHaveBeenCalledOnce();
    s.push(event);
    await tick();
    expect(r.onEvent).toHaveBeenCalledWith(expect.objectContaining({ type: "tab.closed", tabId: "t1" }));
    r.abort.abort();
  });

  test("dado inválido não derruba a conexão", async () => {
    const s = stream();
    const r = start(async () => s.res);
    await tick();
    s.push("data: {quebrado\n\n" + event);
    await tick();
    expect(r.onEvent).toHaveBeenCalledOnce();
    expect(r.mock).toHaveBeenCalledOnce();
    r.abort.abort();
  });

  test("servidor encerra (token expirou): reconecta e avisa para recarregar", async () => {
    const [a, b] = [stream(), stream()];
    const queue = [a.res, b.res];
    const r = start(async () => queue.shift()!);
    await tick();
    a.push(": heartbeat\n\n");
    a.close();
    await tick(1000);
    expect(r.mock).toHaveBeenCalledTimes(2);
    expect(r.onConnected).toHaveBeenCalledTimes(2);
    r.abort.abort();
  });

  test("falhas seguidas esperam 1, 2, 4... até 30 s", async () => {
    const r = start(async () => { throw new NetworkError(); });
    await tick();
    expect(r.onStatus).toHaveBeenLastCalledWith("offline");
    for (const [wait, calls] of [[1000, 2], [2000, 3], [4000, 4], [8000, 5], [16000, 6], [30000, 7], [30000, 8]]) {
      await tick(wait - 1);
      expect(r.mock).toHaveBeenCalledTimes(calls - 1);
      await tick(1);
      expect(r.mock).toHaveBeenCalledTimes(calls);
    }
    r.abort.abort();
  });

  test("60 s em silêncio: considera caída e reconecta", async () => {
    const streams = [stream(), stream()];
    let i = 0;
    const r = start(async () => streams[i++].res);
    await tick(40_000);
    streams[0].push(": heartbeat\n\n");
    await tick(40_000);
    expect(r.mock).toHaveBeenCalledTimes(1);
    await tick(21_000);
    expect(r.onStatus).toHaveBeenCalledWith("offline");
    await tick(1000);
    expect(r.mock).toHaveBeenCalledTimes(2);
    r.abort.abort();
  });

  test("para ao abortar e quando a sessão acaba", async () => {
    const r = start(async () => { throw new NetworkError(); });
    await tick();
    r.abort.abort();
    await tick(60_000);
    expect(r.mock).toHaveBeenCalledTimes(1);
    const ended = start(async () => { throw new SessionEndedError(); });
    await tick(60_000);
    expect(ended.mock).toHaveBeenCalledTimes(1);
  });
});
