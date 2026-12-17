/**
 * Đọc Server-Sent Events bằng fetch (không dùng EventSource vì cần header Bearer).
 * Định dạng theo api_spec mục "SSE và retry": mỗi event `snapshot` có `id` tăng dần và
 * `data` là JSON snapshot cùng schema với GET /query/{query_id}.
 */

export interface SseEvent {
  id: string | null;
  event: string;
  data: string;
}

/** Tách stream thành các event; gọi `onEvent` cho từng event hoàn chỉnh. */
export async function readSseStream(
  response: Response,
  onEvent: (event: SseEvent) => boolean | void,
  signal?: AbortSignal,
): Promise<void> {
  if (!response.body) return;
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let id: string | null = null;
  let eventName = "";
  let dataLines: string[] = [];

  const dispatch = (): boolean => {
    if (dataLines.length === 0) {
      eventName = "";
      return false;
    }
    const stop = onEvent({ id, event: eventName || "message", data: dataLines.join("\n") }) === true;
    eventName = "";
    dataLines = [];
    return stop;
  };

  const onAbort = () => {
    void reader.cancel().catch(() => {});
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += value;
      const lines = buffer.split(/\r\n|\r|\n/);
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        if (line === "") {
          if (dispatch()) {
            await reader.cancel().catch(() => {});
            return;
          }
          continue;
        }
        if (line.startsWith(":")) continue; // comment / heartbeat
        const colon = line.indexOf(":");
        const field = colon === -1 ? line : line.slice(0, colon);
        let fieldValue = colon === -1 ? "" : line.slice(colon + 1);
        if (fieldValue.startsWith(" ")) fieldValue = fieldValue.slice(1);
        if (field === "data") dataLines.push(fieldValue);
        else if (field === "event") eventName = fieldValue;
        else if (field === "id") id = fieldValue;
      }
    }
    dispatch();
  } finally {
    signal?.removeEventListener("abort", onAbort);
    reader.releaseLock();
  }
}
