<template>
  <!-- Mouse Swarm: the build. data-state is the build state; swarm.css hides
       the pieces after this element while it is "pending". While the build
       runs, the overlay (over the whole page, so it scrolls with it) holds
       each cursor with its name tag, selection box and text caret.
       Decorative: the content is all in the page, and a key press skips the
       build. -->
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
// ten cursors build it. They fly to a piece, select it, and the piece
// appears: text types in a few words at a time, a box drops into place.
//
// The build follows the visitor down the page (PM, 2026-11-29: scrolling
// must not end it). What is on screen is built first, and every other piece
// is built when it scrolls into view. A piece that scrolls out of view
// before a cursor gets to it just appears, so nothing is left empty behind
// the visitor. A cursor with nothing to do fades out where it is and comes
// back for the next piece. The build ends when every piece is built; a
// click, a key press (other than the scroll keys) or the nav button
// (nav-actions.vue) skips to the finished page, and the button replays it.
//
// Only transforms and opacity move: hidden pieces keep their space
// (visibility: hidden), text is hidden with a CSS highlight instead of being
// split into spans, so Vue's DOM is never touched. The overlay lies over the
// whole page, so cursors and selections scroll with what they work on. When
// the build ends or is skipped, every animation is cancelled, the overlay is
// removed and the observer, timers and listeners go.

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

// Pace. The PM found the first version too fast (2026-11-29); these are
// about twice its timings, so the first screen takes about 7s.
const ENTER_MS = 1400; // a flight in from the edge, or back from a fade
const ENTER_STAGGER_MS = 180;
const FLY_MS = 1000;
const FLY_EASING = "cubic-bezier(0.45, 0, 0.2, 1)";
const SELECT_MS = 280;
const HOLD_MS = 220; // the piece stays selected this long before it appears
const DESELECT_MS = 260;
const DROP_PX = 16;
const DROP_MS = 800;
const DROP_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const WORDS_PER_STEP = 2;
const MAX_TYPE_STEPS = 16;
const TYPE_STEP_MS = 160;
const LEAVE_MS = 400;
// A cursor with nothing to do fades out after this long.
const IDLE_MS = 900;
const FADE_MS = 300;
// With more than this many pieces waiting per cursor (a fast scroll into a
// full screen), the swarm works faster, up to MAX_SPEED.
const PIECES_PER_CURSOR = 2.5;
const MAX_SPEED = 1.8;
// swarm.css shows every pending piece after this long (animation-delay), in
// case this script fails or loads late. A first load that hydrates close to
// it leaves the page as it is instead of hiding it again.
const FAILSAFE_MS = 2500;
const FAILSAFE_MARGIN_MS = 300;
// Space kept between a name tag and the right edge of the screen.
const TAG_EDGE_PX = 8;
// CSS highlight that paints text not typed yet transparent (swarm.css).
const HIGHLIGHT = "swarm-untyped";
// Keys that scroll the page leave the build running, like the wheel does.
const SCROLL_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "PageUp", "PageDown", "Home", "End", " "]);
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Fn"]);

interface Piece {
  el: HTMLElement;
  kind: PieceKind;
  order: number; // reading order on the page
}

interface Cursor {
  el: HTMLElement;
  selection: HTMLElement;
  caret: HTMLElement;
  tag: HTMLElement | null;
  // Room the name tag needs to the right of the point, and its width.
  tagReach: number;
  tagWidth: number;
  // Position in overlay (page) coordinates.
  x: number;
  y: number;
  faded: boolean;
  idle: ReturnType<typeof setTimeout> | undefined;
}

interface Run {
  page: HTMLElement;
  animations: Set<Animation>;
  // Aborting it removes the skip-on-input listeners.
  input: AbortController;
  // Watches the hidden pieces scroll into and out of view.
  observer: IntersectionObserver;
  // Hidden pieces not in view yet.
  waiting: Map<Element, Piece>;
  // Pieces in view, waiting for a cursor, in reading order.
  queue: Piece[];
  // Pieces not shown yet (waiting, queued or being built).
  remaining: number;
  cursors: Cursor[];
  // Cursors waiting for work; called when a piece is queued or the run ends.
  waiters: (() => void)[];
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

// Starts a build, replacing one that is running. If anything in it fails,
// the page shows at once.
async function start() {
  try {
    await build();
  } catch (error) {
    stop();
    console.error("Mouse Swarm build failed", error);
  }
}

async function build() {
  stop();
  const page = marker.value?.parentElement;
  const pieces = page && !reducedMotion() ? piecesOf(page) : [];
  if (!page || pieces.length === 0) {
    state.value = "idle";
    return;
  }

  const current: Run = {
    page,
    animations: new Set(),
    input: new AbortController(),
    observer: new IntersectionObserver((entries) => {
      try {
        onView(current, entries);
      } catch (error) {
        stop();
        console.error("Mouse Swarm build failed", error);
      }
    }),
    waiting: new Map(pieces.map((piece) => [piece.el, piece])),
    queue: [],
    remaining: pieces.length,
    cursors: [],
    waiters: [],
  };
  run = current;
  played.value = "1";
  for (const piece of pieces) piece.el.setAttribute("data-swarm-hidden", "");
  crewSize.value = window.innerWidth < 640 ? CREW_NARROW : CREW_WIDE;
  state.value = "running";
  skipOnInput(current);
  if (canType()) CSS.highlights.set(HIGHLIGHT, new Highlight());

  await nextTick();
  if (run !== current) return;
  if (!overlay.value) {
    stop();
    return;
  }

  current.cursors = placeCursors(overlay.value);
  // Its first report queues the pieces on screen now.
  for (const piece of pieces) current.observer.observe(piece.el);
  await Promise.all(current.cursors.map((cursor, index) => work(current, cursor, index * ENTER_STAGGER_MS)));
  if (run !== current) return;

  await Promise.all(
    current.cursors.map((cursor) =>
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
  current.input.abort();
  current.observer.disconnect();
  for (const cursor of current.cursors) clearTimeout(cursor.idle);
  for (const animation of current.animations) animation.cancel();
  for (const el of current.page.querySelectorAll("[data-swarm-hidden]")) el.removeAttribute("data-swarm-hidden");
  if (canType()) CSS.highlights.delete(HIGHLIGHT);
  wake(current);
}

// A click or a key press by the visitor skips; scrolling (wheel, touch,
// scrollbar, scroll keys) does not. The nav button's own click (and the
// Enter or Space that makes it) is left to its handler, which skips too;
// otherwise the skip would land first and the button would replay.
function skipOnInput(current: Run) {
  const options = { capture: true, passive: true, signal: current.input.signal };
  const onButton = (event: Event) => event.target instanceof Element && !!event.target.closest("[data-swarm-control]");
  window.addEventListener(
    "click",
    (event) => {
      if (!onButton(event)) stop();
    },
    options,
  );
  window.addEventListener(
    "keydown",
    (event) => {
      if (SCROLL_KEYS.has(event.key) || MODIFIER_KEYS.has(event.key)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return; // browser shortcuts
      if (onButton(event) && event.key === "Enter") return;
      stop();
    },
    options,
  );
}

// A hidden piece came into view: queue it for the swarm. One that leaves
// the view before a cursor takes it just appears.
function onView(current: Run, entries: IntersectionObserverEntry[]) {
  if (run !== current) return;
  let queued = false;
  for (const entry of entries) {
    if (entry.isIntersecting) {
      const piece = current.waiting.get(entry.target);
      if (!piece) continue;
      current.waiting.delete(entry.target);
      const index = current.queue.findIndex((other) => other.order > piece.order);
      current.queue.splice(index < 0 ? current.queue.length : index, 0, piece);
      queued = true;
    } else {
      const index = current.queue.findIndex((piece) => piece.el === entry.target);
      if (index < 0) continue;
      const [piece] = current.queue.splice(index, 1);
      piece!.el.removeAttribute("data-swarm-hidden");
      shown(current, piece!);
    }
  }
  if (queued) wake(current);
}

// A piece is on the page for good.
function shown(current: Run, piece: Piece) {
  current.observer.unobserve(piece.el);
  current.remaining -= 1;
  if (current.remaining === 0) wake(current);
}

function wake(current: Run) {
  const waiters = current.waiters;
  current.waiters = [];
  for (const resume of waiters) resume();
}

// Every piece with a size (shown at this width), in reading order: the nav
// first, then top to bottom and left to right. The piece that holds focus
// stays visible: hiding it would drop keyboard focus.
function piecesOf(page: HTMLElement): Piece[] {
  const focused = document.activeElement !== document.body ? document.activeElement : null;
  const found: { el: HTMLElement; kind: PieceKind; row: number; left: number }[] = [];
  for (const [selector, kind] of PIECES) {
    for (const el of page.querySelectorAll<HTMLElement>(selector)) {
      if (focused && el.contains(focused)) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      // Off to the side in a sideways scroller (the stack row on phones):
      // page scrolling never brings it into view, so it is not built.
      if (rect.right <= 0 || rect.left >= window.innerWidth) continue;
      const row = el.closest('[data-part="nav"]') ? -1 : Math.round((rect.top + window.scrollY) / 40);
      found.push({ el, kind, row, left: rect.left });
    }
  }
  found.sort((a, b) => a.row - b.row || a.left - b.left);
  return found.map(({ el, kind }, order) => ({ el, kind, order }));
}

// Each cursor starts just outside the screen, spread around its edges, far
// enough out that its name tag (right of the arrow) is off screen too.
function placeCursors(root: HTMLElement): Cursor[] {
  const members = [...root.querySelectorAll<HTMLElement>(".swarm-member")];
  const halfWidth = window.innerWidth / 2;
  const halfHeight = window.innerHeight / 2;
  const at = origin();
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
    const screenX = halfWidth + Math.cos(angle) * reach;
    const screenY = halfHeight + Math.sin(angle) * reach;
    const cursor: Cursor = {
      el,
      selection: member.querySelector<HTMLElement>(".swarm-selection")!,
      caret: member.querySelector<HTMLElement>(".swarm-caret")!,
      tag,
      tagReach,
      tagWidth,
      x: screenX - at.left,
      y: screenY - at.top,
      faded: false,
      idle: undefined,
    };
    el.style.transform = `translate(${cursor.x}px, ${cursor.y}px)`;
    // Above or below the screen near its right edge: the tag starts on the
    // left, so it does not cross the edge on the way in.
    if (screenX <= window.innerWidth) el.classList.toggle("is-flipped", tagFlips(cursor, screenX));
    return cursor;
  });
}

// A cursor takes the next piece in view until every piece is shown. With
// nothing in view to build, it waits (and fades out) for the next one.
async function work(current: Run, cursor: Cursor, delay: number) {
  let flight = ENTER_MS;
  while (run === current) {
    const piece = current.queue.shift();
    if (!piece) {
      if (current.remaining === 0) return;
      rest(current, cursor);
      await new Promise<void>((resume) => current.waiters.push(resume));
      continue;
    }
    if (cursor.faded) flight = ENTER_MS;
    comeBack(current, cursor);
    current.observer.unobserve(piece.el);
    const speed = Math.min(MAX_SPEED, Math.max(1, (current.queue.length + 1) / (current.cursors.length * PIECES_PER_CURSOR)));
    if (!(await buildPiece(current, cursor, piece, flight, delay, speed))) return;
    shown(current, piece);
    flight = FLY_MS;
    delay = 0;
  }
}

// Nothing to do: after a moment the cursor fades out where it is.
function rest(current: Run, cursor: Cursor) {
  clearTimeout(cursor.idle);
  cursor.idle = setTimeout(() => {
    if (run !== current || cursor.faded) return;
    cursor.faded = true;
    cursor.el.style.opacity = "0";
    void play(current, cursor.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: "ease-in" }));
  }, IDLE_MS);
}

function comeBack(current: Run, cursor: Cursor) {
  clearTimeout(cursor.idle);
  if (!cursor.faded) return;
  cursor.faded = false;
  cursor.el.style.opacity = "";
  void play(current, cursor.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_MS, easing: "ease-out" }));
}

async function buildPiece(current: Run, cursor: Cursor, piece: Piece, flight: number, delay: number, speed: number) {
  const rect = local(piece.el.getBoundingClientRect());
  const words = piece.kind === "type" && canType() ? wordsOf(piece.el) : [];
  const first = words[0] ? local(wordRect(words[0])) : null;
  // Text: the cursor clicks where the first word starts. A box: it grabs a
  // spot inside it, a little above where the box lands.
  const x = first ? first.left : rect.left + rect.width * random(0.3, 0.7);
  const y = first ? first.top + first.height * 0.6 : rect.top + rect.height * random(0.35, 0.65) - DROP_PX;
  const fly = { duration: flight / speed, easing: FLY_EASING, delay };
  if (!(await moveCursor(current, cursor, x, y, fly))) return false;
  if (!(await select(current, cursor, piece.el, speed))) return false;
  const placed = words.length
    ? await typeIn(current, cursor, piece.el, words, speed)
    : await drop(current, cursor, piece.el, speed);
  if (placed) deselect(current, cursor, speed);
  return placed;
}

// The selection box goes round the piece, then holds for a beat.
async function select(current: Run, cursor: Cursor, el: HTMLElement, speed: number) {
  const rect = local(el.getBoundingClientRect());
  const box = cursor.selection;
  box.style.width = `${rect.width}px`;
  box.style.height = `${rect.height}px`;
  box.style.transform = `translate(${rect.left}px, ${rect.top}px)`;
  // Shown under the box, the way Figma labels a selection.
  box.dataset.size = `${Math.round(rect.width)} × ${Math.round(rect.height)}`;
  box.style.opacity = "1";
  const appear = box.animate([{ opacity: 0 }, {}], { duration: SELECT_MS / speed, easing: "ease-out" });
  if (!(await play(current, appear))) return false;
  return wait(current, HOLD_MS / speed);
}

function deselect(current: Run, cursor: Cursor, speed: number) {
  cursor.selection.style.opacity = "0";
  void play(current, cursor.selection.animate([{ opacity: 1 }, {}], { duration: DESELECT_MS / speed, easing: "ease-in" }));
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
  const first = local(wordRect(words[0]!));
  caret.style.height = `${first.height}px`;
  caret.style.transform = `translate(${first.left}px, ${first.top}px)`;
  caret.style.opacity = "1";

  const step = Math.max(WORDS_PER_STEP, Math.ceil(words.length / MAX_TYPE_STEPS));
  for (let index = step - 1; index < words.length + step - 1; index += step) {
    const word = words[Math.min(index, words.length - 1)]!;
    untyped.setStart(word.node, word.end);
    const rect = local(wordRect(word));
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
  flipTag(current, cursor, x + origin().left, options);
  return play(current, cursor.el.animate([{ transform: from }, { transform: to }], { ...options, fill: "backwards" }));
}

// Near the right edge of the screen the name tag hangs to the left of the
// arrow, so it is not cut off. When it changes sides it glides across with
// the cursor's flight (same timing), so a tag that fits at both ends of the
// flight stays on screen all the way. screenX is the destination on screen.
function flipTag(current: Run, cursor: Cursor, screenX: number, options: KeyframeAnimationOptions) {
  const tag = cursor.tag;
  if (!tag) return;
  const flip = tagFlips(cursor, screenX);
  if (flip === cursor.el.classList.contains("is-flipped")) return;
  const before = tag.offsetLeft;
  cursor.el.classList.toggle("is-flipped", flip);
  const shift = before - tag.offsetLeft;
  void play(current, tag.animate([{ translate: `${shift}px 0` }, { translate: "0 0" }], { ...options, fill: "backwards" }));
}

// Whether a cursor's tag hangs left of its arrow at screenX: when it would
// pass the right edge of the screen, and it fits on the left.
function tagFlips(cursor: Cursor, screenX: number) {
  return screenX + cursor.tagReach > window.innerWidth && screenX >= cursor.tagWidth + TAG_EDGE_PX;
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

// A pause that a skip cuts short (an empty animation, so stop() cancels it).
function wait(current: Run, ms: number) {
  const pause = new Animation(new KeyframeEffect(null, [], ms));
  pause.play();
  return play(current, pause);
}

// The overlay's top-left corner on screen. Cursor, selection and caret
// positions are relative to it, so they scroll with the page.
function origin() {
  return overlay.value?.getBoundingClientRect() ?? new DOMRect();
}

// A rect on screen, moved into overlay coordinates.
function local(rect: DOMRect) {
  const at = origin();
  return new DOMRect(rect.left - at.left, rect.top - at.top, rect.width, rect.height);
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
