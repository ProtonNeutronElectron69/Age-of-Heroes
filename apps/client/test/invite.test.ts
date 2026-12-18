import { describe, expect, it } from "vitest";
import { inviteLink, parseInvite } from "../src/invite";
import { healthUrl } from "../src/serverStatus";

const BUILT = "wss://game-server.example/ws";

describe("invite links", () => {
  it("open the game page with the room code, keeping its path and dropping anything else", () => {
    const link = inviteLink("https://me.github.io/Age-of-Heroes/?cards#x", "ABCDE", BUILT, BUILT);
    expect(link).toBe("https://me.github.io/Age-of-Heroes/?join=ABCDE");
  });

  it("name the server only when it is not the build's own", () => {
    const link = inviteLink("http://localhost:4173/", "WXYZQ", "ws://localhost:8097/ws", BUILT);
    expect(parseInvite(new URL(link).search)).toEqual({ code: "WXYZQ", server: "ws://localhost:8097/ws" });
  });

  it("are read back from an address, whatever the code's case, and only with a room code", () => {
    expect(parseInvite("?join=abcde")).toEqual({ code: "ABCDE" });
    expect(parseInvite("?join=AB")).toBeNull();
    expect(parseInvite("?join=AB12C")).toBeNull();
    expect(parseInvite("?cards")).toBeNull();
    expect(parseInvite("")).toBeNull();
  });
});

describe("the server's health page", () => {
  it("is found from the game server's address, however it was typed", () => {
    expect(healthUrl("wss://Age-of-Heroes-server.onrender.com/ws")).toBe("https://age-of-heroes-server.onrender.com/health");
    expect(healthUrl("ws://localhost:8080/ws")).toBe("http://localhost:8080/health");
    expect(healthUrl("age-of-heroes-server.onrender.com")).toBe("https://age-of-heroes-server.onrender.com/health");
    expect(healthUrl("https://example.com/games/ws")).toBe("https://example.com/games/health");
  });

  it("is none without an address", () => {
    expect(healthUrl("")).toBeNull();
    expect(healthUrl("   ")).toBeNull();
  });
});
