import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { E2E, PLAY, plan } from "./affected.mjs";

const pick = (files) => {
  const { check, unit, e2e } = plan(files);
  return { check, unit, e2e };
};

describe("affected checks", () => {
  it("runs nothing for docs", () => {
    expect(pick(["docs/RULES.md", "README.md", "CLAUDE.md"])).toEqual({ check: false, unit: [], e2e: [] });
  });

  it("runs nothing for an empty change", () => {
    expect(pick([])).toEqual({ check: false, unit: [], e2e: [] });
  });

  it("runs the content tests and its dependents, but no browser tests, for unit stats", () => {
    expect(pick(["packages/content/src/cards/legends.json"])).toEqual({
      check: true,
      unit: ["packages/content", "packages/protocol", "packages/cpu", "apps/server", "apps/client"],
      e2e: [],
    });
  });

  it("treats the card loader as code the browser runs", () => {
    expect(pick(["packages/content/src/cards.ts"]).e2e).toEqual(PLAY);
  });

  it("runs every browser test for a map change", () => {
    expect(pick(["packages/content/src/maps/the-mesa.json"]).e2e).toEqual(PLAY);
  });

  it("runs everything for an engine change", () => {
    expect(pick(["packages/rules/src/game/engine.ts"])).toEqual({ check: true, unit: "all", e2e: PLAY });
  });

  it("runs only the changed package's tests for a test-only change", () => {
    expect(pick(["packages/rules/test/hex.test.ts"])).toEqual({ check: true, unit: ["packages/rules"], e2e: [] });
  });

  it("runs the server and client tests and the online browser tests for a server change", () => {
    expect(pick(["apps/server/src/server.ts"])).toEqual({ check: true, unit: ["apps/server", "apps/client"], e2e: ["online", "online-cpu"] });
  });

  it("runs the protocol, server, saves and online tests for a protocol change", () => {
    expect(pick(["packages/protocol/src/index.ts"])).toEqual({
      check: true,
      unit: ["packages/protocol", "apps/server", "apps/client"],
      e2e: ["saves", "online", "online-cpu"],
    });
  });

  it("runs one browser test for a client file only it covers", () => {
    expect(pick(["apps/client/src/screens/EditorScreen.tsx"])).toEqual({ check: true, unit: ["apps/client"], e2e: ["editor"] });
  });

  it("runs every browser test for the rest of the client", () => {
    expect(pick(["apps/client/src/screens/PlayScreen.tsx"])).toEqual({ check: true, unit: ["apps/client"], e2e: PLAY });
  });

  it("runs the client tests and every browser test for a figure model, which the board draws", () => {
    expect(pick(["apps/client/src/models/units/concord.ts"])).toEqual({ check: true, unit: ["apps/client"], e2e: "all" });
  });

  it("runs the model page and gallery tests for the display board they share", () => {
    expect(pick(["apps/client/src/scene/standing.tsx"])).toEqual({ check: true, unit: ["apps/client"], e2e: ["models", "gallery"] });
  });

  it("runs only the model page test for the model page", () => {
    for (const f of ["apps/client/src/screens/ModelGalleryScreen.tsx", "apps/client/src/screens/model-gallery.css"]) {
      expect(pick([f])).toEqual({ check: true, unit: ["apps/client"], e2e: ["models"] });
    }
  });

  it("runs every browser test for the main menu, which every test starts from", () => {
    expect(pick(["apps/client/src/screens/menu/menu.css"]).e2e).toEqual(PLAY);
    expect(pick(["apps/client/e2e/menu.mjs"]).e2e).toEqual(["menu"]);
  });

  it("runs the menu and tutorial tests for the tutorial, which How to play and the menu open", () => {
    expect(pick(["apps/client/src/tutorial/lessons.ts"])).toEqual({ check: true, unit: ["apps/client"], e2e: ["menu", "tutorial", "advanced"] });
    expect(pick(["apps/client/e2e/tutorial.mjs"])).toEqual({ check: true, unit: [], e2e: ["tutorial"] });
    expect(pick(["apps/client/e2e/advanced.mjs"])).toEqual({ check: true, unit: [], e2e: ["advanced"] });
    expect(pick(["apps/client/e2e/lib/lessons.mjs"])).toEqual({ check: true, unit: [], e2e: ["tutorial", "advanced"] });
  });

  it("runs only the gallery test for the unit gallery", () => {
    for (const f of ["apps/client/src/screens/UnitGalleryScreen.tsx", "apps/client/src/screens/unit-gallery.css", "apps/client/e2e/gallery.mjs"]) {
      expect(pick([f]).e2e).toEqual(["gallery"]);
    }
  });

  it("runs only the gallery test for the map gallery, and only the menu test for the quick battle", () => {
    for (const f of ["apps/client/src/screens/MapGalleryScreen.tsx", "apps/client/src/screens/map-gallery.css"]) {
      expect(pick([f]).e2e).toEqual(["gallery"]);
    }
    expect(pick(["apps/client/src/quickBattle.ts"]).e2e).toEqual(["menu"]);
  });

  it("runs the CPU player's tests, the menu and the CPU browser test for the CPU player", () => {
    expect(pick(["packages/cpu/src/turn.ts"])).toEqual({ check: true, unit: ["packages/cpu", "apps/server", "apps/client"], e2e: ["online-cpu", "menu", "cpu", "tutorial", "advanced"] });
    expect(pick(["packages/cpu/test/cpu.test.ts"])).toEqual({ check: true, unit: ["packages/cpu"], e2e: [] });
    for (const f of ["apps/client/src/cpu/useCpu.ts", "apps/client/src/cpuSeats.ts", "apps/client/src/ui/CpuSelects.tsx"]) {
      expect(pick([f])).toEqual({ check: true, unit: ["apps/client"], e2e: ["online-cpu", "menu", "cpu", "tutorial", "advanced"] });
    }
    expect(pick(["apps/client/e2e/cpu.mjs"]).e2e).toEqual(["cpu"]);
    expect(pick(["apps/client/e2e/online-cpu.mjs"]).e2e).toEqual(["online-cpu"]);
  });

  it("runs only the client tests for a change to them", () => {
    expect(pick(["apps/client/test/models.test.ts"])).toEqual({ check: true, unit: ["apps/client"], e2e: [] });
  });

  it("runs a changed browser test script, with a build", () => {
    expect(pick(["apps/client/e2e/full-game.mjs"])).toEqual({
      check: true,
      unit: [],
      e2e: ["full-game"],
    });
  });

  it("runs the client tests and the online browser tests for the pings and the shared arrow", () => {
    for (const f of ["scene/Pings.tsx", "scene/pingMotion.ts", "scene/pingDrawing.ts", "screens/play/useChosenFigure.ts"]) {
      expect(pick([`apps/client/src/${f}`])).toEqual({ check: true, unit: ["apps/client"], e2e: ["online", "online-cpu"] });
    }
  });

  it("combines areas and keeps a stable order", () => {
    expect(pick(["apps/client/src/online.ts", "apps/client/src/screens/EditorScreen.tsx", "docs/PLAN.md"])).toEqual({
      check: true,
      unit: ["apps/client"],
      e2e: ["editor", "online", "online-cpu"],
    });
  });

  it("collapses to all when every browser test is picked", () => {
    expect(
      pick([
        "apps/client/e2e/full-game.mjs",
        "apps/client/e2e/editor.mjs",
        "apps/client/e2e/saves.mjs",
        "apps/client/e2e/online.mjs",
        "apps/client/e2e/online-cpu.mjs",
        "apps/client/e2e/models.mjs",
        "apps/client/e2e/gallery.mjs",
        "apps/client/e2e/menu.mjs",
        "apps/client/e2e/cpu.mjs",
        "apps/client/e2e/tutorial.mjs",
        "apps/client/e2e/advanced.mjs",
        "apps/client/e2e/graphics.mjs",
      ]).e2e,
    ).toBe("all");
  });

  it("runs the graphics test only for graphics code, the build setup and itself", () => {
    expect(PLAY).not.toContain("graphics");
    for (const f of ["apps/client/src/scene/lighting.tsx", "apps/client/src/scene/BoardScene.tsx", "apps/client/src/scene/tileArt.ts", "apps/client/src/scene/CastleMesh.tsx", "apps/client/src/scene/castleLayout.ts", "apps/client/src/scene/particles.ts", "apps/client/src/scene/reactions.ts", "apps/client/src/scene/shots.ts", "apps/client/src/scene/fightIcons.ts", "apps/client/src/scene/ShotFx.tsx", "apps/client/src/scene/Tavern.tsx", "apps/client/src/scene/FeltRoom.tsx", "apps/client/src/scene/BenchRoom.tsx", "apps/client/src/scene/RoomMeshes.tsx", "apps/client/src/scene/roomKit.ts", "apps/client/src/scene/PostEffects.tsx", "apps/client/src/scene/TileDecals.tsx", "apps/client/src/scene/tileDetail.ts", "apps/client/src/scene/glow.ts", "apps/client/src/settings.ts", "apps/client/src/models/units/hive.ts"]) {
      expect(pick([f]).e2e, f).toBe("all");
    }
    expect(pick(["apps/client/e2e/graphics.mjs"]).e2e).toEqual(["graphics"]);
    expect(pick(["apps/client/src/ui/Ledger.tsx"]).e2e).toEqual(PLAY);
  });

  it("runs everything for build setup and unknown files", () => {
    for (const f of ["pnpm-lock.yaml", ".github/workflows/ci.yml", "scripts/affected.mjs", "somewhere/new.txt"]) {
      expect(pick([f])).toEqual({ check: true, unit: "all", e2e: "all" });
    }
  });

  it("knows every browser test the client package runs", () => {
    // A new browser test must be added to E2E and RULES too.
    const client = JSON.parse(readFileSync(new URL("../apps/client/package.json", import.meta.url), "utf8"));
    expect(Object.values(E2E).join(" && ")).toBe(client.scripts.e2e);
  });
});
