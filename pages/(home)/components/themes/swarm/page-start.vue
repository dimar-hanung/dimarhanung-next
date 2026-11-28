<template>
  <!-- Mouse Swarm: the build. data-state is the build state; swarm.css hides
       the pieces after this element while it is "pending". While the build
       runs, the overlay holds each cursor with its name tag, selection box
       and text caret. Decorative: the content is all in the page, and any
       key press skips the build. -->
  <div ref="marker" data-swarm-build :data-state="state" aria-hidden="true">
    <div v-if="state === 'running'" ref="overlay" class="swarm-overlay">
      <div
        v-for="(member, index) in crew"
        :key="index"
        class="swarm-member"
        :style="{ '--c': SWARM_COLORS[index]?.fill, '--c-ink': SWARM_COLORS[index]?.ink }"
      >
        <div class="swarm-selection" />
        <span class="swarm-caret" />
        <div class="swarm-cursor">
          <svg class="swarm-arrow" width="20" height="20" viewBox="0 0 20 20">
            <path d="M3 2.4 17.6 8.6 10.9 10.6 8.4 17.5Z" />
          </svg>
          <span class="swarm-tag">
            <svg v-if="member.bot" class="swarm-bot" width="12" height="12" viewBox="0 0 12 12">
              <path
                fill-rule="evenodd"
                d="M5.25 1h1.5v2H9a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 9 10H3a1.5 1.5 0 0 1-1.5-1.5v-4A1.5 1.5 0 0 1 3 3h2.25zM4.25 5.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2m3.5 0a1 1 0 1 0 0 2 1 1 0 0 0 0-2"
              />
            </svg>
            {{ member.name }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { SWARM_COLORS, SWARM_PLAYED_COOKIE, SWARM_TOGGLE_EVENT, useSwarmBuildState } from "./swarm";

// The build: when the page opens in this theme (first time in a browser
// session) or the visitor switches to it, the page starts empty and up to
// ten cursors build what is on screen. They fly to a piece, select it, and
// the piece appears: text types in a few words at a time, a box drops into
// place. Any click, key press or scroll skips to the finished page, and the
// nav button (nav-actions.vue) skips or replays it.
//
// Only transforms and opacity move: hidden pieces keep their space
// (visibility: hidden), text is hidden with a CSS highlight instead of being
// split into spans, so Vue's DOM is never touched. When the build ends or is
// skipped, every animation is cancelled, the overlay is removed and the
// listeners go.

type PieceKind = "type" | "drop";

// What the swarm builds, as data-part hooks. Keep in step with the "pending"
// rule in public/home/themes/swarm.css, which hides the same pieces before
// the build starts. No piece may sit inside another.
const PIECES: [selector: string, kind: PieceKind][] = [
  ['[data-part="nav-brand"]', "drop"],
  ['[data-part="nav-links"]', "drop"],
  ['[data-part="nav-lang"]', "drop"],
  ['[data-part="nav-cta"]', "drop"],
  ['[data-part="hero-id"]', "drop"],
  ['[data-part="hero-intro"]', "type"],
  ['[data-part="hero-title"]', "type"],
  ['[data-part="hero-lead"]', "type"],
  ['[data-part="hero-actions"] > *', "drop"],
  ['[data-part="hero-meta-item"]', "drop"],
  ['[data-part="hero-figure"]', "drop"],
  ['[data-part="proof-item"]', "drop"],
  ['[data-part="section-title"]', "type"],
  ['[data-part="section-sub"]', "type"],
  ['[data-part="theme-option"]', "drop"],
  ['[data-part="work-filters"]', "drop"],
  ['[data-part="work-card"]', "drop"],
  ['[data-part="work-see-all"]', "drop"],
  ['[data-part="service-card"]', "drop"],
  ['[data-part="services-price"]', "type"],
  ['[data-part="step"]', "drop"],
  ['[data-part="contact-lead"]', "type"],
  ['[data-part="contact-email"]', "drop"],
  ['[data-part="contact-actions"]', "drop"],
  ['[data-part="contact-facts"]', "drop"],
  ['[data-part="form-card"]', "drop"],
  ['[data-part="more-title"]', "type"],
  ['[data-part="more-item"]', "drop"],
  ['[data-part="footer"] > div', "drop"],
];

const CREW_WIDE = 10;
const CREW_NARROW = 6; // phones, under 640px
const ENTER_MS = 700; // first flight, in from the edge of the screen
const ENTER_STAGGER_MS = 80;
const FLY_MS = 460;
const FLY_EASING = "cubic-bezier(0.45, 0, 0.2, 1)";
const SELECT_MS = 140;
const DESELECT_MS = 160;
const DROP_PX = 16;
const DROP_MS = 380;
const DROP_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const WORDS_PER_STEP = 2;
const MAX_TYPE_STEPS = 10;
const TYPE_STEP_MS = 65;
const LEAVE_MS = 260;
// Space kept between a name tag and the right edge of the screen.
const TAG_EDGE_PX = 8;
// About this many pieces per cursor at full speed: with more on screen, the
// whole build speeds up so it stays around 3-4s.
const PIECES_PER_CURSOR = 2.5;
// Hard stop: whatever is left appears at once.
const MAX_BUILD_MS = 5500;
// swarm.css shows every pending piece after this long (animation-delay), in
// case this script fails or loads late. A first load that hydrates close to
// it leaves the page as it is instead of hiding it again.
const FAILSAFE_MS = 2500;
const FAILSAFE_MARGIN_MS = 300;
// CSS highlight that paints text not typed yet transparent (swarm.css).
const HIGHLIGHT = "swarm-untyped";

interface Piece {
  el: HTMLElement;
  kind: PieceKind;
}

interface Cursor {
  el: HTMLElement;
  selection: HTMLElement;
  caret: HTMLElement;
  tag: HTMLElement | null;
  // Room the name tag needs to the right of the point, and its width.
  tagReach: number;
  tagWidth: number;
  x: number;
  y: number;
}

interface Run {
  page: HTMLElement;
  animations: Set<Animation>;
  // Aborting it removes the skip-on-input listeners.
  input: AbortController;
  timer: ReturnType<typeof setTimeout>;
}

interface Word {
  node: Text;
  start: number;
  end: number;
}

const { t } = useHomeI18n();
const { themeId } = useHomeTheme();
const state = useSwarmBuildState();
const played = useCookie<string | null>(SWARM_PLAYED_COOKIE, { sameSite: "lax", path: "/" });
const hydrating = useNuxtApp().isHydrating;

// The server renders "pending" unless the build already played in this
// session. A switch to this theme mounts the component fresh, and leaving the
// theme clears the cookie, so a switch starts "pending" too.
state.value = played.value ? "idle" : "pending";

const marker = ref<HTMLElement | null>(null);
const overlay = ref<HTMLElement | null>(null);
const crewSize = ref(CREW_WIDE);
const crew = computed(() => t.value.themes.extras.swarm.crew.slice(0, crewSize.value));

let run: Run | null = null;
let startFrame = 0;

onMounted(() => {
  if (state.value !== "pending") return;
  if (reducedMotion() || (hydrating && performance.now() > FAILSAFE_MS - FAILSAFE_MARGIN_MS)) {
    state.value = "idle";
    return;
  }
  // One frame later, so a theme switch has settled the scroll position. The
  // page stays "pending" (empty) until then.
  startFrame = requestAnimationFrame(() => start());
});

onBeforeUnmount(() => {
  stop();
  // The visitor switched to another theme: switching back builds again.
  if (themeId.value !== "swarm") played.value = null;
});

// The nav button: skip a running build, replay a finished one.
useEventListener(() => marker.value?.parentElement, SWARM_TOGGLE_EVENT, () => {
  if (run || state.value === "pending") {
    stop();
    return;
  }
  start();
});

// Starts a build of what is on screen, replacing one that is running.
async function start() {
  stop();
  const page = marker.value?.parentElement;
  const pieces = page && !reducedMotion() ? piecesOnScreen(page) : [];
  if (!page || pieces.length === 0) {
    state.value = "idle";
    return;
  }

  const current: Run = {
    page,
    animations: new Set(),
    input: new AbortController(),
    timer: setTimeout(stop, MAX_BUILD_MS),
  };
  run = current;
  played.value = "1";
  for (const piece of pieces) piece.el.setAttribute("data-swarm-hidden", "");
  crewSize.value = Math.min(pieces.length, window.innerWidth < 640 ? CREW_NARROW : CREW_WIDE);
  state.value = "running";
  skipOnInput(current);
  if (canType()) CSS.highlights.set(HIGHLIGHT, new Highlight());

  await nextTick();
  if (run !== current) return;
  if (!overlay.value) {
    stop();
    return;
  }

  const cursors = placeCursors(overlay.value);
  const queue = [...pieces];
  const speed = Math.max(1, pieces.length / (cursors.length * PIECES_PER_CURSOR));
  await Promise.all(cursors.map((cursor, index) => work(current, cursor, queue, index * ENTER_STAGGER_MS, speed)));
  if (run !== current) return;

  await Promise.all(
    cursors.map((cursor) =>
      play(
        current,
        cursor.el.animate([{}, { opacity: 0, translate: "8px 12px" }], {
          duration: LEAVE_MS,
          easing: "ease-in",
          fill: "forwards",
        }),
      ),
    ),
  );
  if (run === current) stop();
}

// Ends the build at once: the remaining pieces show, the overlay goes.
function stop() {
  cancelAnimationFrame(startFrame);
  const current = run;
  run = null;
  state.value = "idle";
  if (!current) return;
  clearTimeout(current.timer);
  current.input.abort();
  for (const animation of current.animations) animation.cancel();
  for (const el of current.page.querySelectorAll("[data-swarm-hidden]")) el.removeAttribute("data-swarm-hidden");
  if (canType()) CSS.highlights.delete(HIGHLIGHT);
}

// Any click, key press or scroll by the visitor skips. A press on the nav
// button (pointer, Enter or Space) is left to its click handler, which skips
// too; otherwise the click would arrive after the skip and replay.
function skipOnInput(current: Run) {
  const options = { capture: true, passive: true, signal: current.input.signal };
  const skip = (event: Event) => {
    const onButton = event.target instanceof Element && event.target.closest("[data-swarm-control]");
    const presses = event.type === "pointerdown" || (event instanceof KeyboardEvent && [" ", "Enter"].includes(event.key));
    if (onButton && presses) return;
    stop();
  };
  for (const type of ["pointerdown", "keydown", "wheel", "touchmove"]) {
    window.addEventListener(type, skip, options);
  }
  // Scrollbar drags send no pointer events. A small drift is the theme
  // switch keeping the clicked thumbnail in place, not the visitor.
  const startY = window.scrollY;
  window.addEventListener(
    "scroll",
    () => {
      if (Math.abs(window.scrollY - startY) > window.innerHeight / 4) stop();
    },
    options,
  );
}

// The pieces on screen (not under the sticky nav), top to bottom and then
// left to right, so the page builds the way it reads. The piece that holds
// focus stays visible: hiding it would drop keyboard focus.
function piecesOnScreen(page: HTMLElement) {
  const focused = document.activeElement !== document.body ? document.activeElement : null;
  const navBottom = page.querySelector('[data-part="nav"]')?.getBoundingClientRect().bottom ?? 0;
  const found: (Piece & { row: number; left: number })[] = [];
  for (const [selector, kind] of PIECES) {
    for (const el of page.querySelectorAll<HTMLElement>(selector)) {
      if (focused && el.contains(focused)) continue;
      const rect = el.getBoundingClientRect();
      // Zero size: not shown at this width (display: none).
      if (rect.width === 0 || rect.height === 0) continue;
      const top = el.closest('[data-part="nav"]') ? 0 : navBottom;
      if (rect.bottom <= top || rect.top >= window.innerHeight) continue;
      found.push({ el, kind, row: Math.round(rect.top / 40), left: rect.left });
    }
  }
  return found.sort((a, b) => a.row - b.row || a.left - b.left);
}

// Each cursor starts just outside the screen, spread around its edges, far
// enough out that its name tag (right of the arrow) is off screen too.
function placeCursors(root: HTMLElement): Cursor[] {
  const members = [...root.querySelectorAll<HTMLElement>(".swarm-member")];
  const halfWidth = window.innerWidth / 2;
  const halfHeight = window.innerHeight / 2;
  return members.map((member, index) => {
    const el = member.querySelector<HTMLElement>(".swarm-cursor")!;
    const tag = el.querySelector<HTMLElement>(".swarm-tag");
    el.classList.remove("is-flipped"); // measure the tag on its usual side
    const tagWidth = tag?.offsetWidth ?? 0;
    const tagReach = tag ? tag.offsetLeft + tagWidth + TAG_EDGE_PX : 0;
    const angle = (index / members.length) * Math.PI * 2 + random(-0.3, 0.3);
    const reach = Math.min(
      (halfWidth + 40 + tagReach) / Math.abs(Math.cos(angle)),
      (halfHeight + 40) / Math.abs(Math.sin(angle)),
    );
    const x = halfWidth + Math.cos(angle) * reach;
    const y = halfHeight + Math.sin(angle) * reach;
    el.style.transform = `translate(${x}px, ${y}px)`;
    const cursor = {
      el,
      selection: member.querySelector<HTMLElement>(".swarm-selection")!,
      caret: member.querySelector<HTMLElement>(".swarm-caret")!,
      tag,
      tagReach,
      tagWidth,
      x,
      y,
    };
    // Above or below the screen near its right edge: the tag starts on the
    // left, so it does not cross the edge on the way in.
    if (x <= window.innerWidth) el.classList.toggle("is-flipped", tagFlips(cursor, x));
    return cursor;
  });
}

// A cursor takes the next piece from the shared queue until it is empty.
async function work(current: Run, cursor: Cursor, queue: Piece[], delay: number, speed: number) {
  let flight = ENTER_MS;
  for (let piece = queue.shift(); piece; piece = queue.shift()) {
    if (!(await build(current, cursor, piece, flight, delay, speed))) return;
    flight = FLY_MS / speed;
    delay = 0;
  }
}

async function build(current: Run, cursor: Cursor, piece: Piece, flight: number, delay: number, speed: number) {
  const rect = piece.el.getBoundingClientRect();
  const words = piece.kind === "type" && canType() ? wordsOf(piece.el) : [];
  const first = words[0] ? wordRect(words[0]) : null;
  // Text: the cursor clicks where the first word starts. A box: it grabs a
  // spot inside it, a little above where the box lands.
  const x = first ? first.left : rect.left + rect.width * random(0.3, 0.7);
  const y = first ? first.top + first.height * 0.6 : rect.top + rect.height * random(0.35, 0.65) - DROP_PX;
  if (!(await moveCursor(current, cursor, x, y, { duration: flight, easing: FLY_EASING, delay }))) return false;
  if (!(await select(current, cursor, rect))) return false;
  const placed = first ? await typeIn(current, cursor, piece.el, words, speed) : await drop(current, cursor, piece.el, speed);
  if (placed) deselect(current, cursor);
  return placed;
}

function select(current: Run, cursor: Cursor, rect: DOMRect) {
  const box = cursor.selection;
  box.style.width = `${rect.width}px`;
  box.style.height = `${rect.height}px`;
  box.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
  // Shown under the box, the way Figma labels a selection.
  box.dataset.size = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
  box.style.opacity = "1";
  return play(current, box.animate([{ opacity: 0 }, {}], { duration: SELECT_MS, easing: "ease-out" }));
}

function deselect(current: Run, cursor: Cursor) {
  cursor.selection.style.opacity = "0";
  void play(current, cursor.selection.animate([{ opacity: 1 }, {}], { duration: DESELECT_MS, easing: "ease-in" }));
}

// The box drops into place, and the cursor comes down with it, as if it
// dragged the box there.
async function drop(current: Run, cursor: Cursor, el: HTMLElement, speed: number) {
  const options = { duration: DROP_MS / speed, easing: DROP_EASING };
  el.removeAttribute("data-swarm-hidden");
  const landed = await Promise.all([
    play(current, el.animate([{ opacity: 0, translate: `0 ${-DROP_PX}px` }, {}], options)),
    moveCursor(current, cursor, cursor.x, cursor.y + DROP_PX, options),
  ]);
  return landed.every(Boolean);
}

// The text shows up a few words at a time behind the cursor's caret. The
// arrow stays where it clicked, as a collaborator's does while they type.
async function typeIn(current: Run, cursor: Cursor, el: HTMLElement, words: Word[], speed: number) {
  const untyped = document.createRange();
  untyped.selectNodeContents(el);
  CSS.highlights.get(HIGHLIGHT)?.add(untyped);
  el.removeAttribute("data-swarm-hidden");

  const caret = cursor.caret;
  const first = wordRect(words[0]!);
  caret.style.height = `${first.height}px`;
  caret.style.transform = `translate(${first.left}px, ${first.top}px)`;
  caret.style.opacity = "1";

  const step = Math.max(WORDS_PER_STEP, Math.ceil(words.length / MAX_TYPE_STEPS));
  for (let index = step - 1; index < words.length + step - 1; index += step) {
    const word = words[Math.min(index, words.length - 1)]!;
    untyped.setStart(word.node, word.end);
    const rect = wordRect(word);
    const from = caret.style.transform;
    const to = `translate(${rect.right}px, ${rect.top}px)`;
    caret.style.height = `${rect.height}px`;
    caret.style.transform = to;
    const moved = caret.animate([{ transform: from }, { transform: to }], {
      duration: TYPE_STEP_MS / speed,
      easing: "linear",
    });
    if (!(await play(current, moved))) return false;
  }

  CSS.highlights.get(HIGHLIGHT)?.delete(untyped);
  caret.style.opacity = "0";
  return true;
}

function moveCursor(current: Run, cursor: Cursor, x: number, y: number, options: KeyframeAnimationOptions) {
  const from = `translate(${cursor.x}px, ${cursor.y}px)`;
  const to = `translate(${x}px, ${y}px)`;
  cursor.x = x;
  cursor.y = y;
  cursor.el.style.transform = to;
  flipTag(current, cursor, x, options);
  return play(current, cursor.el.animate([{ transform: from }, { transform: to }], { ...options, fill: "backwards" }));
}

// Near the right edge of the screen the name tag hangs to the left of the
// arrow, so it is not cut off. When it changes sides it glides across with
// the cursor's flight (same timing), so a tag that fits at both ends of the
// flight stays on screen all the way.
function flipTag(current: Run, cursor: Cursor, x: number, options: KeyframeAnimationOptions) {
  const tag = cursor.tag;
  if (!tag) return;
  const flip = tagFlips(cursor, x);
  if (flip === cursor.el.classList.contains("is-flipped")) return;
  const before = tag.offsetLeft;
  cursor.el.classList.toggle("is-flipped", flip);
  const shift = before - tag.offsetLeft;
  void play(current, tag.animate([{ translate: `${shift}px 0` }, { translate: "0 0" }], { ...options, fill: "backwards" }));
}

// Whether a cursor's tag hangs left of its arrow at x: when it would pass
// the right edge of the screen, and it fits on the left.
function tagFlips(cursor: Cursor, x: number) {
  return x + cursor.tagReach > window.innerWidth && x >= cursor.tagWidth + TAG_EDGE_PX;
}

// Keeps the animation so stop() can cancel it. Resolves to whether this run
// is still the live one when the animation ends (false once it was skipped).
async function play(current: Run, animation: Animation) {
  current.animations.add(animation);
  const finished = await animation.finished.then(
    () => true,
    () => false,
  );
  current.animations.delete(animation);
  return finished && run === current;
}

function wordsOf(el: HTMLElement) {
  const words: Word[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node as Text;
    for (const match of text.data.matchAll(/\S+/g)) {
      const start = match.index ?? 0;
      words.push({ node: text, start, end: start + match[0].length });
    }
  }
  return words;
}

function wordRect(word: Word) {
  const range = document.createRange();
  range.setStart(word.node, word.start);
  range.setEnd(word.node, word.end);
  return range.getBoundingClientRect();
}

// The CSS Custom Highlight API (Chrome 105, Safari 17.2, Firefox 140).
// Without it, text pieces drop in like boxes.
function canType() {
  return typeof Highlight === "function" && "highlights" in CSS;
}

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function random(min: number, max: number) {
  return min + Math.random() * (max - min);
}
</script>
