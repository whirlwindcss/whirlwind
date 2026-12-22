export type Work = { html: string; css: string; theme: string };

/** Far more than anyone types, and small enough that a hostile link cannot fill the memory. */
const MAX_BYTES = 200_000;

const toBase64Url = (bytes: Uint8Array): string =>
  btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

const fromBase64Url = (text: string): Uint8Array<ArrayBuffer> =>
  Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (char) => char.charCodeAt(0));

async function readAll(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (const reader = stream.getReader(); ; ) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_BYTES) {
      await reader.cancel();
      throw new Error("Too long");
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) {
    all.set(chunk, at);
    at += chunk.length;
  }
  return all;
}

/** Everything on the page, packed into the part of a link after `#`, which browsers never send to a server. */
export async function pack(work: Work): Promise<string> {
  const stream = new Blob([JSON.stringify(work)]).stream().pipeThrough(new CompressionStream("deflate-raw"));
  return toBase64Url(await readAll(stream));
}

/** The work in a link, or null when it is not one of ours. */
export async function unpack(hash: string): Promise<Work | null> {
  try {
    const stream = new Blob([fromBase64Url(hash.replace(/^#/, ""))]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    const value: unknown = JSON.parse(new TextDecoder().decode(await readAll(stream)));
    if (typeof value !== "object" || value === null) return null;
    const { html, css, theme } = value as Record<string, unknown>;
    return typeof html === "string" && typeof css === "string" && typeof theme === "string" ? { html, css, theme } : null;
  } catch {
    return null;
  }
}
