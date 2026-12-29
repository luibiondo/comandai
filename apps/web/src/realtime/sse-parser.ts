export type SseMessage = { event: string; data: string };

/** Lê um stream SSE em pedaços de qualquer tamanho. Comentários são ignorados. */
export function createSseParser(): (chunk: string) => SseMessage[] {
  let buffer = "";
  let event = "";
  let data: string[] = [];

  return (chunk) => {
    const messages: SseMessage[] = [];
    buffer += chunk;
    // Um "\r" no fim pode ser metade de "\r\n": espera o próximo pedaço.
    const usable = buffer.endsWith("\r") ? buffer.length - 1 : buffer.length;
    const lines = buffer.slice(0, usable).split(/\r\n|\r|\n/);
    buffer = lines.pop()! + buffer.slice(usable);
    for (const line of lines) {
      if (line === "") {
        if (data.length > 0) messages.push({ event: event || "message", data: data.join("\n") });
        event = "";
        data = [];
        continue;
      }
      const [, field, value] = /^([^:]*):? ?(.*)$/.exec(line)!;
      if (field === "event") event = value;
      else if (field === "data") data.push(value);
    }
    return messages;
  };
}
