import { CPU_ARMIES, CPU_STYLES, SURPRISE, type CpuWish } from "@aoh/content";
import type { CpuArmy } from "@aoh/rules";

/** The two choices for a seat the CPU plays, on the menu and in the online lobby: what it drafts and how it behaves. */
export function CpuSelects({ who, wish, onChange, className }: { who: string; wish: CpuWish; onChange: (next: CpuWish) => void; className?: string }) {
  return (
    <>
      <select
        className={className}
        aria-label={`${who} CPU army`}
        title={CPU_ARMIES.find((a) => a.id === wish.army)?.text}
        value={wish.army}
        onChange={(e) => onChange({ army: e.target.value as CpuArmy, style: wish.style })}
      >
        {CPU_ARMIES.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
      <select
        className={className}
        aria-label={`${who} CPU behavior`}
        title={CPU_STYLES.find((b) => b.id === wish.style)?.text ?? SURPRISE.text}
        value={wish.style}
        onChange={(e) => onChange({ army: wish.army, style: e.target.value as CpuWish["style"] })}
      >
        {[SURPRISE, ...CPU_STYLES].map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
    </>
  );
}
