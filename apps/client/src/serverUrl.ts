/** Game server addresses: the one a build uses, and what people paste in. Pure, so it can be tested. */

/** The server this build was made for (`VITE_SERVER_URL`), or a local one in development. */
export function builtServerUrl(): string {
  const built = import.meta.env.VITE_SERVER_URL as string | undefined;
  if (built) return built;
  return typeof location !== "undefined" && (location.hostname === "localhost" || location.hostname === "127.0.0.1") ? "ws://localhost:8080/ws" : "";
}

/**
 * Accept what people tend to paste: a bare host, an http(s) address or a
 * ws(s) address, with or without the /ws path.
 */
export function normalizeServerUrl(input: string): string {
  let url = input.trim();
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) url = url.replace(/^http/i, "ws");
  else if (!/^wss?:\/\//i.test(url)) {
    const local = /^(localhost|127\.0\.0\.1)(:|\/|$)/.test(url);
    url = `${local ? "ws" : "wss"}://${url}`;
  }
  try {
    const parsed = new URL(url);
    if (parsed.pathname === "/" || parsed.pathname === "") parsed.pathname = "/ws";
    return parsed.toString();
  } catch {
    return url;
  }
}
