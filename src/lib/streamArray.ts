/**
 * Reads a JSON array response element by element, as the bytes arrive, so a
 * long list can be shown while the rest is still on the wire.
 *
 * `onItems` gets each batch of complete elements, in order. Elements must be
 * objects or arrays. The splitter only tracks string, escape and nesting state
 * to find where each one ends; each element is then handed to JSON.parse whole.
 */
export async function streamJsonArray<T>(response: Response, onItems: (items: T[]) => void): Promise<T[]> {
  if (!response.body) {
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error("API did not return a list");
    onItems(data as T[]);
    return data as T[];
  }

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  const all: T[] = [];
  let buffer = "";
  let scan = 0; // where the scanner stopped in `buffer`
  let start = -1; // start of the element being read, or -1 between elements
  let depth = 0; // 0 outside the array, 1 inside it, more inside an element
  let inString = false;
  let escaped = false;
  let opened = false;
  let closed = false;

  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const batch: T[] = [];

    for (; scan < buffer.length; scan++) {
      const ch = buffer[scan];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === "\\") escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === " " || ch === "\n" || ch === "\r" || ch === "\t") continue;
      if (!opened) {
        if (ch !== "[") throw new Error("API did not return a list");
        opened = true;
        depth = 1;
        continue;
      }
      if (depth === 1 && start === -1) {
        if (ch === ",") continue;
        if (ch === "]") {
          closed = true;
          depth = 0;
          continue;
        }
        if (ch !== "{" && ch !== "[") throw new Error("Expected a list of objects");
        start = scan;
      }
      if (ch === '"') inString = true;
      else if (ch === "{" || ch === "[") depth++;
      else if (ch === "}" || ch === "]") {
        depth--;
        // Back at the array's own level: the element is complete.
        if (depth === 1 && start !== -1) {
          batch.push(JSON.parse(buffer.slice(start, scan + 1)) as T);
          start = -1;
        }
      }
    }

    // Drop what has been parsed so the buffer holds one element at most.
    const keep = start === -1 ? scan : start;
    buffer = buffer.slice(keep);
    scan -= keep;
    if (start !== -1) start = 0;

    if (batch.length) {
      for (const item of batch) all.push(item);
      onItems(batch);
    }
  }

  if (!opened || !closed) throw new Error("The plate list was cut off");
  return all;
}
