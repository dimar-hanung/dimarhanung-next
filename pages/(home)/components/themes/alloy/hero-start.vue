<template>
  <div
    ref="stage"
    data-alloy
    :data-live="live || undefined"
    aria-hidden="true"
    @pointerdown="grab"
    @pointermove="turn"
    @pointerup="release"
    @lostpointercapture="resetPointer"
    @pointerleave="resetPointer"
  >
    <!-- A transparent render of the assembled mesh, also used for reduced motion. -->
    <img src="./sculpture.webp" width="1280" height="1280" alt="" fetchpriority="high" draggable="false" />
    <canvas ref="canvas" @webglcontextlost.prevent="lost" @webglcontextrestored="restore" />
  </div>
</template>

<script setup lang="ts">
import {
  useDocumentVisibility,
  useEventListener,
  useIntersectionObserver,
  usePreferredReducedMotion,
  useResizeObserver,
} from "@vueuse/core";

type Sculpture = ReturnType<typeof import("./sculpture").createSculpture>;
const stage = ref<HTMLElement>();
const canvas = ref<HTMLCanvasElement>();
const live = ref(false);
const visible = ref(false);
const contextLost = ref(false);
const motion = usePreferredReducedMotion();
const tab = useDocumentVisibility();
const active = computed(
  () => visible.value && tab.value === "visible" && motion.value !== "reduce" && !contextLost.value,
);

let sculpture: Sculpture | undefined;
let context: WebGL2RenderingContext | null | undefined;
let loading = false;
let frame = 0;
let lastFrame = 0;
let elapsed = 0;
let size = 0;
let yaw = 0;
let pitch = 0;
let hoverX = 0;
let hoverY = 0;
let rotation = 0;
let drag: { id: number; x: number; angle: number } | undefined;

function grab(event: PointerEvent) {
  if (!stage.value || !live.value || !event.isPrimary || event.button !== 0) return;
  stage.value.setPointerCapture(event.pointerId);
  drag = { id: event.pointerId, x: event.clientX, angle: rotation + hoverX };
  rotation = drag.angle;
  hoverX = 0;
}

function turn(event: PointerEvent) {
  if (!stage.value || !live.value || !event.isPrimary || !size) return;
  const bounds = stage.value.getBoundingClientRect();
  if (drag) {
    rotation = drag.angle + ((event.clientX - drag.x) / size) * Math.PI * 1.65;
  } else {
    hoverX = ((event.clientX - bounds.left) / size - 0.5) * 1.1;
  }
  hoverY = ((event.clientY - bounds.top) / size - 0.5) * 0.4;
  wake();
}

function release(event: PointerEvent) {
  if (drag?.id !== event.pointerId) return;
  // A tap also turns the piece; a vertical swipe is left to native scrolling.
  if (Math.abs(event.clientX - drag.x) < 5) rotation += Math.PI / 2;
  resetPointer();
}

function resetPointer() {
  drag = undefined;
  hoverX = hoverY = 0;
  wake();
}

function wake() {
  if (active.value && sculpture && size && !frame) frame = requestAnimationFrame(draw);
}

function stop() {
  cancelAnimationFrame(frame);
  frame = lastFrame = 0;
}

function lost() {
  contextLost.value = true;
  live.value = false;
  stop();
}

function restore() {
  contextLost.value = false;
}

// Start and finish on the exact poster pose. Fan out to an edge-on view of
// the individual plates, then zip the helix together from the bottom up.
const OPEN = 0.46;
const DURATION = 1.56;
function draw(now: number) {
  frame = 0;
  if (!active.value || !sculpture || !size) return;
  const dt = lastFrame ? Math.min((now - lastFrame) / 1000, 0.06) : 1 / 60;
  lastFrame = now;
  elapsed = Math.min(DURATION, elapsed + dt);
  const t = elapsed < OPEN ? 1 - elapsed / OPEN : (elapsed - OPEN) / (DURATION - OPEN);
  const progress = t * t * (3 - 2 * t);
  const scroll = Math.min(1, Math.max(0, window.scrollY / size));
  const toYaw = rotation + hoverX + scroll * 1.7;
  const toPitch = hoverY - scroll * 0.32;
  const damping = 1 - Math.exp(-dt * (drag ? 25 : 10));
  yaw += (toYaw - yaw) * damping;
  pitch += (toPitch - pitch) * damping;
  const moving = Math.abs(toYaw - yaw) + Math.abs(toPitch - pitch) > 0.0005;
  const pixels = Math.min(1280, Math.round(size * Math.min(2, Math.max(1.5, window.devicePixelRatio))));
  sculpture.draw(pixels, progress, yaw, pitch);
  live.value = true;
  if (elapsed < DURATION || moving) wake();
  else lastFrame = 0;
}

useIntersectionObserver(stage, ([entry]) => {
  visible.value = !!entry?.isIntersecting;
});
useResizeObserver(stage, ([entry]) => {
  size = entry?.contentRect.width ?? 0;
  wake();
});
useEventListener("scroll", wake, { passive: true });

watch(active, async (enabled) => {
  if (!enabled) {
    stop();
    resetPointer();
    if (motion.value === "reduce") live.value = false;
    return;
  }
  if (sculpture) return wake();
  if (!canvas.value || loading || context === null) return;
  loading = true;
  try {
    // Probe the real canvas before requesting the Three.js chunk.
    context ??= canvas.value.getContext("webgl2", { alpha: true, antialias: true });
    if (!context) return;
    const { createSculpture } = await import("./sculpture");
    // A theme swap may have removed the slot during the chunk request.
    if (!canvas.value?.isConnected || !active.value) return;
    sculpture = createSculpture(canvas.value, context);
    wake();
  } catch {
    // Keep the poster if the chunk or the graphics driver is unavailable.
    live.value = false;
  } finally {
    loading = false;
  }
});

onBeforeUnmount(() => {
  stop();
  sculpture?.dispose();
  sculpture = undefined;
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  context = null;
});
</script>
