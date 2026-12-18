/**
 * Invite links for online rooms: the game's own address with `?join=CODE`, and `&server=...` when
 * the room is on another server than the one this build uses. Opening one goes to the Online panel
 * with the code filled in, so a friend only types their name and presses Join.
 */

export interface Invite {
  readonly code: string;
  /** The game server, when it is not the build's own. */
  readonly server?: string;
}

/** A link that opens the game at `page` (its address without a query) ready to join `code`. */
export function inviteLink(page: string, code: string, server: string, builtServer: string): string {
  const url = new URL(page);
  url.search = "";
  url.hash = "";
  url.searchParams.set("join", code);
  if (server && server !== builtServer) url.searchParams.set("server", server);
  return url.toString();
}

/** The invite in an address's query (`location.search`), if it holds one. */
export function parseInvite(search: string): Invite | null {
  const params = new URLSearchParams(search);
  const code = (params.get("join") ?? "").trim().toUpperCase();
  if (!/^[A-Z]{4,8}$/.test(code)) return null;
  const server = params.get("server")?.trim();
  return server ? { code, server } : { code };
}

/** The invite this page was opened with, read once at start; the query is then taken off the address bar. */
export const pageInvite: Invite | null = typeof location === "undefined" ? null : parseInvite(location.search);

if (pageInvite && typeof history !== "undefined") {
  const url = new URL(location.href);
  url.searchParams.delete("join");
  url.searchParams.delete("server");
  history.replaceState(history.state, "", url.toString());
}
