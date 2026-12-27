declare global {
  interface Window {
    /** Set by the browser tests before the page loads; never by the game. */
    __aohTest?: boolean;
    /** Set by the graphics test with `__aohTest`: draw at high quality even in test mode. */
    __aohHighGraphics?: boolean;
    /** Set by the menu test with `__aohTest`: show the loading screen as players see it. */
    __aohSplash?: boolean;
    /** Set by the tutorial test with `__aohTest`: offer a new player the tutorial, as the menu does for players. */
    __aohOffer?: boolean;
  }
}

/**
 * True when a browser test runs the game (it sets `window.__aohTest` with
 * Playwright's `addInitScript`, before any of the game's code). Players never
 * have it. Under it the game draws a simpler gaming table, which is much
 * quicker without a graphics card, keeps the camera's narrower zoom limits, and
 * draws at low graphics quality (`useGraphics` in settings.ts) unless the test also
 * sets `__aohHighGraphics`. `index.html` takes the loading screen away before it
 * is seen, unless the test also sets `__aohSplash`, and a new player is not offered the
 * tutorial (`tutorial/useOffer.ts`) unless it sets `__aohOffer`.
 */
export const TEST_MODE = typeof window !== "undefined" && window.__aohTest === true;
