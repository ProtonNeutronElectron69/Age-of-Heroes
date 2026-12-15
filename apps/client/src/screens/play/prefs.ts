/** Keep the selected figure's unit card on screen (a viewer preference, kept in the browser). */
export const CARD_KEY = "age-of-heroes:show-card:v1";

export function readFlag(key: string, fallback: boolean): boolean {
  try {
    const v = localStorage.getItem(key);
    return v === null ? fallback : v === "1";
  } catch {
    return fallback;
  }
}

export function writeFlag(key: string, value: boolean): void {
  try {
    localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // Storage unavailable: the choice just lasts for this visit.
  }
}
