import { findFigure, unitCard } from "@aoh/rules";
import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motionReduced } from "../motion";
import { useSession, type Session } from "../session";
import { openRulesGuide } from "../ui/RulesGuide";
import { ADVANCED } from "./advanced";
import { LESSONS } from "./lessons";
import { hexOf } from "./maps";
import { pointLevel, type Point } from "./scenes";
import { boardSpots } from "./TutorialBoard";
import { checkStep, foldTip, hintFor, isTask, leaveTutorial, nextAdvanced, nextStep, sceneOf, startLesson, stepOf, useFinishedLessons, useScreenFacts, useTutorial, type Tutorial } from "./tutorial";
import "../ui/sheet.css";
import "./tutorial.css";

/** **Bold** and [Key] in a tip's words. */
export function marked(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\])/).map((part, i) =>
    part.startsWith("**") ? <b key={i}>{part.slice(2, -2)}</b> : part.startsWith("[") ? <kbd key={i}>{part.slice(1, -1)}</kbd> : part,
  );
}

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

/** Room between the tip and what it points at, and between it and the window's edges, in pixels. */
const GAP = 18;
const EDGE = 10;
/** Where a tip that points at nothing stands: under the round bar (on the draft, in the bottom left corner, off the filters). */
const DOCK_TOP = 78;
/** A part of the screen this near the top, the round bar, has its tip below it. */
const TOP_BAR = 90;

/** The part of the page a tip points at: a button, or a hex or figure on the board. Null if it is not in view. */
function boxOf(point: Point | undefined, session: Session): { box: Box; beside: Box; element: Element | null } | null {
  if (!point) return null;
  if ("ui" in point) {
    for (const selector of point.ui) {
      const element = document.querySelector(selector);
      const r = element?.getBoundingClientRect();
      if (!element || !r || r.width <= 0) continue;
      // The tip stands beside the whole panel a button is in, so it covers none of its other buttons.
      const panel = element.closest(".panel")?.getBoundingClientRect() ?? r;
      return { box: r, beside: { left: panel.left, right: panel.right, top: r.top, bottom: r.bottom }, element };
    }
    return null;
  }
  let hex, low: number, high: number;
  if ("hex" in point) {
    hex = hexOf(point.hex);
    low = pointLevel(point, session.ctx);
    high = low + (point.door ?? 0);
  } else {
    const found = findFigure(session.state, point.figure);
    if (!found?.figure.position) return null;
    hex = found.figure.position.hex;
    low = found.figure.position.elevation;
    high = low + unitCard(found.unit, session.ctx)!.height;
  }
  const spot = boardSpots();
  const feet = spot?.(hex, low);
  const head = spot?.(hex, high);
  if (!feet || !head) return null;
  const box = { left: Math.min(feet.x, head.x) - 22, right: Math.max(feet.x, head.x) + 22, top: Math.min(feet.y, head.y) - 14, bottom: Math.max(feet.y, head.y) + 14 };
  const seen = box.right > 0 && box.left < window.innerWidth && box.bottom > 0 && box.top < window.innerHeight;
  return seen ? { box, beside: box, element: null } : null;
}

type Side = "right" | "left" | "above" | "below";

/** Where a tip of this size goes beside a box, and the side of the box it is on. Board points prefer it above, so it covers little of the board in front. */
export function placeTip(box: Box, size: { width: number; height: number }, view: { width: number; height: number }, onBoard: boolean): { left: number; top: number; side: Side } {
  const midX = (box.left + box.right) / 2;
  const midY = (box.top + box.bottom) / 2;
  const room: Record<Side, boolean> = {
    right: box.right + GAP + size.width + EDGE <= view.width,
    left: box.left - GAP - size.width >= EDGE,
    above: box.top - GAP - size.height >= EDGE,
    below: box.bottom + GAP + size.height + EDGE <= view.height,
  };
  const beside: Side[] = midX < view.width / 2 ? ["right", "left"] : ["left", "right"];
  const order: Side[] = onBoard ? ["above", ...beside, "below"] : box.bottom < TOP_BAR ? ["below", ...beside, "above"] : [...beside, "above", "below"];
  const side = order.find((s) => room[s]) ?? "below";
  const at = {
    right: { left: box.right + GAP, top: midY - size.height / 2 },
    left: { left: box.left - GAP - size.width, top: midY - size.height / 2 },
    above: { left: midX - size.width / 2, top: box.top - GAP - size.height },
    below: { left: midX - size.width / 2, top: box.bottom + GAP },
  }[side];
  const clamp = (v: number, most: number) => Math.max(EDGE, Math.min(v, most));
  return { left: clamp(at.left, view.width - size.width - EDGE), top: clamp(at.top, view.height - size.height - EDGE), side };
}

/** The tutorial, drawn over the draft and play screens while a lesson is played: its tip, the ring round a button, and the panel at the lesson's end. */
export function TutorialGuide() {
  const tutorial = useTutorial();
  const session = useSession();
  if (!tutorial || !session?.practice) return null;
  return createPortal(tutorial.over ? <LessonOver tutorial={tutorial} /> : <Tip tutorial={tutorial} session={session} />, document.body);
}

function Tip({ tutorial, session }: { tutorial: Tutorial; session: Session }) {
  const screen = useScreenFacts();
  const step = stepOf(tutorial);
  const hint = hintFor(tutorial, screen);
  const drafting = session.state.phase === "draft";
  // Out of the way while the last action or its dice are still being shown.
  const hidden = !drafting && (!screen?.quiet || screen.at !== session.commands.length || tutorial.acted) && !step.enemy;

  // A few times a second: some steps wait for things only the page or the camera knows.
  useEffect(() => {
    const timer = window.setInterval(checkStep, 150);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(checkStep, [screen, tutorial]);

  // The tip and the ring follow what they point at: a panel that opens, a hex as the camera turns.
  const tip = useRef<HTMLElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const place = useRef(() => {});
  place.current = () => {
    const el = tip.current;
    if (!el) return;
    const size = { width: el.offsetWidth, height: el.offsetHeight };
    const view = { width: window.innerWidth, height: window.innerHeight };
    const target = boxOf(hint.point, session);
    const at = target ? placeTip(target.beside, size, view, !target.element) : null;
    const { left, top } = at ?? (drafting ? { left: 16, top: view.height - size.height - 16 } : { left: (view.width - size.width) / 2, top: DOCK_TOP });
    el.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    if (target && at) {
      el.dataset.side = at.side;
      const along = at.side === "above" || at.side === "below" ? (target.box.left + target.box.right) / 2 - left : (target.box.top + target.box.bottom) / 2 - top;
      const most = (at.side === "above" || at.side === "below" ? size.width : size.height) - 20;
      el.style.setProperty("--arrow", `${Math.round(Math.max(20, Math.min(along, most)))}px`);
    } else delete el.dataset.side;
    const r = ring.current;
    if (!r) return;
    r.hidden = !target?.element;
    if (!target?.element) return;
    const { box } = target;
    r.style.transform = `translate(${box.left - 6}px, ${box.top - 6}px)`;
    r.style.width = `${box.right - box.left + 12}px`;
    r.style.height = `${box.bottom - box.top + 12}px`;
  };
  useLayoutEffect(() => place.current());
  useEffect(() => {
    let frame = 0;
    const loop = () => {
      place.current();
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);

  // Something else was tried: the tip shakes its head.
  useEffect(() => {
    if (tutorial.refused === 0 || motionReduced()) return;
    tip.current?.firstElementChild?.animate?.([0, -7, 7, -5, 5, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 320 });
  }, [tutorial.refused]);

  if (hidden) return null;
  const words = typeof step.text === "string" ? step.text : step.text(session);
  const { steps } = sceneOf(tutorial);
  const lesson = ADVANCED.includes(tutorial.lesson) ? tutorial.lesson.title : `Lesson ${LESSONS.indexOf(tutorial.lesson) + 1}`;
  // Scenes of one lesson count as one run of steps.
  const before = tutorial.lesson.scenes.slice(0, tutorial.scene).reduce((n, s) => n + s.steps.length, 0);
  const all = tutorial.lesson.scenes.reduce((n, s) => n + s.steps.length, 0);
  const last = tutorial.step === steps.length - 1 && tutorial.scene === tutorial.lesson.scenes.length - 1;
  if (tutorial.folded) {
    return (
      <section ref={tip} className="tutorial-tip folded" aria-label="Tutorial">
        <button type="button" className="tutorial-unfold" onClick={() => foldTip(false)}>
          Show tip: {step.title}
        </button>
      </section>
    );
  }
  return (
    <>
      <div ref={ring} className="tutorial-ring" aria-hidden="true" hidden />
      <section ref={tip} className="tutorial-tip" role="status" aria-label="Tutorial">
        <div className="panel sheet tutorial-box">
          <p className="tutorial-where">
            <span>
              {lesson} · {before + tutorial.step + 1} of {all}
            </span>
            <button type="button" className="tutorial-leave" onClick={leaveTutorial}>
              Leave
            </button>
          </p>
          <h2 className="sheet-title">{step.title}</h2>
          {hint.first && <p className="tutorial-first">{marked(hint.first)}</p>}
          <p>{marked(words)}</p>
          <div className="actions">
            {tutorial.refused > 0 && <span className="tutorial-refused">Follow the tip to go on.</span>}
            {sceneOf(tutorial).free && isTask(step) ? (
              <button type="button" className="primary" onClick={() => foldTip(true)}>
                Got it
              </button>
            ) : !isTask(step) ? (
              <button type="button" className="primary" onClick={nextStep}>
                {last ? "Finish" : "Next"}
              </button>
            ) : (
              step.until && (
                <button type="button" onClick={nextStep}>
                  Skip
                </button>
              )
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function LessonOver({ tutorial }: { tutorial: Tutorial }) {
  const { lesson } = tutorial;
  const done = useFinishedLessons();
  const advanced = ADVANCED.includes(lesson);
  const next = advanced ? nextAdvanced(done, lesson) : LESSONS[LESSONS.indexOf(lesson) + 1];
  // The tutorial's last lesson leads on to the advanced ones, which come in any order.
  const complete = !advanced && !next;
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);
  const all = () => {
    leaveTutorial();
    openRulesGuide("tutorial");
  };
  return (
    <div className="overlay page-overlay">
      <section className="panel sheet tutorial-over" role="dialog" aria-modal="true" aria-labelledby="tutorial-over-title">
        <p className="tutorial-tick" aria-hidden="true">
          ✓
        </p>
        <h2 id="tutorial-over-title" className="sheet-title">
          {complete ? "Tutorial complete" : "Lesson complete"}
        </h2>
        <p className="muted">{lesson.title}</p>
        <hr className="sheet-rule" />
        <ul>
          {lesson.learned.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
        <div className="actions">
          <button type="button" onClick={leaveTutorial}>
            Main menu
          </button>
          <button type="button" onClick={all} ref={next ? undefined : button} className={next ? undefined : "primary"}>
            {complete ? "Advanced lessons" : "All lessons"}
          </button>
          {next && (
            <button ref={button} type="button" className="primary" onClick={() => startLesson(next.id)}>
              Next: {next.title}
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
