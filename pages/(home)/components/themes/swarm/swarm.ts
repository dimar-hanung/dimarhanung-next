// Shared by the Mouse Swarm theme's slot components: page-start.vue (the
// build) and nav-actions.vue (who is on the canvas, and the Replay / Skip
// button).

// pending  the page renders empty (swarm.css hides the pieces); the build
//          starts once page-start.vue is mounted
// running  the swarm is building; pieces still to come carry data-swarm-hidden
// idle     nothing is hidden
export type SwarmBuildState = "pending" | "running" | "idle";

// Session cookie (no max-age), set when the build plays, so a reload in the
// same browser session opens on the finished page. It is cleared when the
// visitor switches to another theme, so switching back plays the build again.
// The server reads it to decide whether the page renders "pending".
export const SWARM_PLAYED_COOKIE = "dh_swarm";

// The nav button sends this event up to the page root; page-start.vue skips
// a running build or replays a finished one.
export const SWARM_TOGGLE_EVENT = "swarm-toggle";

// One color per cursor, in crew order (themes.extras.swarm.crew in the
// locales). `ink` is the name tag text, at least 4.5:1 on `fill`.
export const SWARM_COLORS = [
  { fill: "#f24e1e", ink: "#1e1e1e" },
  { fill: "#8a3ffc", ink: "#fff" },
  { fill: "#0acf83", ink: "#1e1e1e" },
  { fill: "#1abcfe", ink: "#1e1e1e" },
  { fill: "#ff7262", ink: "#1e1e1e" },
  { fill: "#ffc700", ink: "#1e1e1e" },
  { fill: "#5b5bd6", ink: "#fff" },
  { fill: "#ff5fb2", ink: "#1e1e1e" },
  { fill: "#c2410c", ink: "#fff" },
  { fill: "#00a3a3", ink: "#1e1e1e" },
];

export function useSwarmBuildState() {
  return useState<SwarmBuildState>("swarm-build", () => "idle");
}
