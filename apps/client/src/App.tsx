import type { MapDefinition } from "@aoh/rules";
import { useState, type ReactNode } from "react";
import { useTurnAlert } from "./turnAlert";
import { useOnline } from "./online";
import { LobbyScreen } from "./screens/LobbyScreen";
import { SetupScreen } from "./screens/SetupScreen";
import { part } from "./parts";
import { RANDOM_MAP_ID, regenerateRandomMap } from "./randomMap";
import { useMusicScene } from "./music";
import { useSession } from "./session";
import { useEventSounds } from "./sfx";
import { ConfirmDialog } from "./ui/ConfirmDialog";
import { HelpButton, closeRulesGuide, useGuide } from "./ui/HelpButton";

// Everything but the menu and the lobby is downloaded on its own (parts.tsx).
const PlayScreen = part(() => import("./screens/PlayScreen").then((m) => m.PlayScreen));
const DraftScreen = part(() => import("./screens/DraftScreen").then((m) => m.DraftScreen));
const EditorScreen = part(() => import("./screens/EditorScreen").then((m) => m.EditorScreen));
const UnitGalleryScreen = part(() => import("./screens/UnitGalleryScreen").then((m) => m.UnitGalleryScreen));
const MapGalleryScreen = part(() => import("./screens/MapGalleryScreen").then((m) => m.MapGalleryScreen));
const RulesGuide = part(() => import("./ui/RulesGuide").then((m) => m.RulesGuide), { close: closeRulesGuide });
const CardGalleryScreen = part(() => import("./screens/CardGalleryScreen").then((m) => m.CardGalleryScreen));
const ModelGalleryScreen = part(() => import("./screens/ModelGalleryScreen").then((m) => m.ModelGalleryScreen));
const DiceShowScreen = part(() => import("./screens/DiceShowScreen").then((m) => m.DiceShowScreen));

/** What is fetched once the menu is up, in this order: a game first, then the menu's other choices. The design pages are not. */
export const LATER = [DraftScreen, PlayScreen, RulesGuide, UnitGalleryScreen, MapGalleryScreen, EditorScreen];

type View =
  | { name: "setup"; mapId?: string }
  | { name: "editor"; map: MapDefinition | null }
  | { name: "units" }
  /**
   * `random`: the random battlefield chosen on the setup screen, shown first in the gallery, and
   * the most players it is made for (Regenerate makes another for as many).
   */
  | { name: "maps"; mapId?: string; random?: { readonly map: MapDefinition; readonly players: number } };

export function App() {
  const session = useSession();
  const online = useOnline();
  const guide = useGuide();
  const [view, setView] = useState<View>({ name: "setup" });
  // Menu music everywhere outside a game; a game has its own, and its end has the victory music.
  useMusicScene(session?.state.phase === "gameOver" ? "victory" : session !== null ? "play" : "menu");
  // Online: tell this player when the game waits on them while its tab is in the background.
  useTurnAlert();
  useEventSounds(session?.lastEvents ?? null, session?.events.length ?? null);

  // The card and model galleries and the dice show are design pages, opened with ?cards, ?models or ?dice in the address.
  const query = new URLSearchParams(window.location.search);
  if (query.has("cards")) return <CardGalleryScreen />;
  if (query.has("models")) return <ModelGalleryScreen filter={query.get("models") ?? ""} />;
  if (query.has("dice")) return <DiceShowScreen />;
  return (
    <>
      {screen()}
      {guide.open && <RulesGuide />}
      <ConfirmDialog />
    </>
  );

  /** The screen in view. The menu, the lobby and the draft get the "?" button in the corner; the play screen has its own. */
  function screen() {
    const withHelp = (page: ReactNode) => (
      <>
        {page}
        <HelpButton floating />
      </>
    );
    if (session) {
      if (session.state.phase === "draft") return withHelp(<DraftScreen session={session} />);
      return <PlayScreen session={session} />;
    }
    if (online.status !== "idle") return withHelp(<LobbyScreen />);
    if (view.name === "editor") {
      return <EditorScreen initial={view.map} onDone={(mapId) => setView({ name: "setup", mapId })} />;
    }
    if (view.name === "units") return <UnitGalleryScreen onClose={() => setView({ name: "setup" })} />;
    if (view.name === "maps") {
      const random = view.random?.map;
      const players = view.random?.players ?? 2;
      return (
        <MapGalleryScreen
          initialMapId={random && view.mapId === RANDOM_MAP_ID ? random.id : view.mapId}
          random={random}
          onRegenerate={() => {
            const next = regenerateRandomMap(players);
            setView({ name: "maps", mapId: RANDOM_MAP_ID, random: { map: next, players } });
            return next;
          }}
          onChoose={(mapId) => setView({ name: "setup", mapId: mapId === random?.id ? RANDOM_MAP_ID : mapId })}
          onClose={() => setView({ name: "setup", mapId: view.mapId })}
        />
      );
    }
    return withHelp(
      <SetupScreen
        initialMapId={view.mapId}
        onOpenEditor={(map) => setView({ name: "editor", map })}
        onOpenUnits={() => setView({ name: "units" })}
        onOpenMaps={(mapId, random) => setView({ name: "maps", mapId, ...(random ? { random } : {}) })}
      />,
    );
  }
}
