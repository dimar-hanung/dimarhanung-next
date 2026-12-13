<template>
  <section
    v-if="reel.length"
    class="film-gallery"
    :aria-label="labels.gallery"
    tabindex="0"
    @keydown.left.exact.prevent="advance(-1, $event)"
    @keydown.right.exact.prevent="advance(1, $event)"
  >
    <div
      ref="gate"
      class="film-gate"
      :data-threading="threading || undefined"
      :data-dragging="pull !== 0 || undefined"
      :style="{ '--pull': `${pull}px` }"
      @pointerdown="startDrag"
      @pointermove="drag"
      @pointerup="release"
      @lostpointercapture="cancelDrag"
      @pointercancel="cancelDrag"
    >
      <div
        v-for="{ index, offset, project } in frames"
        :key="index"
        class="film-frame"
        :data-offset="offset"
        :aria-hidden="offset !== 0"
        :style="{ '--offset': offset }"
      >
        <div class="film-edge" aria-hidden="true">
          <span>DH</span>
          <span>{{ numberOf(index) }}</span>
          <span class="film-code" />
        </div>
        <div class="film-window">
          <NuxtImg
            :src="project.image"
            :alt="t.work.screenshotAlt(project.home.title)"
            width="1280"
            height="720"
            sizes="90vw sm:80vw lg:64vw xl:900px"
            format="webp"
            :fetchpriority="offset === 0 ? 'high' : 'low'"
            :loading="Math.abs(offset) > 1 ? 'lazy' : 'eager'"
            decoding="async"
            draggable="false"
          />
        </div>
        <div class="film-edge" aria-hidden="true">
          <span>{{ numberOf(index) }}</span>
          <span class="film-code" />
          <span>{{ numberOf(index) }}A</span>
        </div>
      </div>
      <div class="film-register" aria-hidden="true" />
    </div>

    <div class="film-controls">
      <button type="button" :aria-label="labels.previous" @click="advance(-1)">
        <span class="film-arrow"><Icon name="mdi:arrow-left" aria-hidden="true" /></span>
        <span>{{ labels.previous }}</span>
      </button>
      <div class="film-caption" aria-live="polite" aria-atomic="true">
        <span class="film-counter">{{ numberOf(position) }} / {{ pad(reel.length) }}</span>
        <NuxtLink v-if="destination" :to="destination" :target="current.detailPath ? undefined : '_blank'">
          {{ current.home.title }}
          <Icon name="mdi:arrow-top-right" aria-hidden="true" />
        </NuxtLink>
        <span v-else>{{ current.home.title }}</span>
      </div>
      <button type="button" :aria-label="labels.next" @click="advance(1)">
        <span>{{ labels.next }}</span>
        <span class="film-arrow"><Icon name="mdi:arrow-right" aria-hidden="true" /></span>
      </button>
    </div>
  </section>
</template>

<script setup lang="ts">
import { projects, type Project } from "~/data/projects";

const { t } = useHomeI18n();
const labels = computed(() => t.value.themes.extras.filmstrip);
const reel = projects
  .filter((project): project is Project & { home: NonNullable<Project["home"]> } => !!project.home)
  .sort((a, b) => a.home.order - b.home.order);

// Key by physical position, wrapping only the data. The same frames travel
// through the gate even across the splice between the last and first project.
const position = ref(0);
const gate = ref<HTMLElement>();
const threading = ref(false);
const { stop } = useIntersectionObserver(gate, ([entry]) => {
  if (entry?.isIntersecting) {
    threading.value = true;
    stop();
  }
}, { threshold: 0.25 });

const wrap = (index: number) => ((index % reel.length) + reel.length) % reel.length;
const pad = (value: number) => String(value).padStart(2, "0");
const numberOf = (index: number) => pad(wrap(index) + 1);
const frames = computed(() =>
  [-2, -1, 0, 1, 2].map((offset) => {
    const index = position.value + offset;
    return { index, offset, project: reel[wrap(index)]! };
  }),
);
const current = computed(() => reel[wrap(position.value)]!);
const destination = computed(() => {
  const { detailPath, home, link } = current.value;
  return detailPath ?? (home.showLink ? link : undefined);
});

function advance(direction: -1 | 1, event?: KeyboardEvent) {
  if (event?.repeat) return;
  threading.value = false;
  position.value += direction;
  // The focused project link disappears on a frame with no public URL.
  if (event && !destination.value && event.target instanceof HTMLAnchorElement) {
    (event.currentTarget as HTMLElement).focus({ preventScroll: true });
  }
}

// Capture stays on the gate, not on a moving frame. Vertical scrolling and
// pinch zoom remain native and cancel the drag through pointercancel.
const pull = ref(0);
let start: { id: number; x: number; y: number; pitch: number; offset: number } | null = null;

function startDrag(event: PointerEvent) {
  if (!event.isPrimary || event.button !== 0 || start) return;
  threading.value = false;
  const gate = event.currentTarget as HTMLElement;
  const frame = (event.target as HTMLElement).closest<HTMLElement>(".film-frame");
  gate.setPointerCapture(event.pointerId);
  start = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    pitch: gate.offsetWidth,
    offset: Number(frame?.dataset.offset ?? 0),
  };
}

function drag(event: PointerEvent) {
  if (event.pointerId !== start?.id) return;
  const dx = event.clientX - start.x;
  if (!pull.value && Math.abs(dx) < 6) return;
  pull.value = Math.max(-start.pitch, Math.min(start.pitch, dx));
}

function release(event: PointerEvent) {
  if (event.pointerId !== start?.id) return;
  const dx = event.clientX - start.x;
  const dy = event.clientY - start.y;
  if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) >= Math.min(60, start.pitch * 0.14)) {
    advance(dx < 0 ? 1 : -1);
  } else if (start.offset && Math.hypot(dx, dy) < 6 && !pull.value) {
    advance(start.offset > 0 ? 1 : -1);
  }
  cancelDrag(event);
}

function cancelDrag(event: PointerEvent) {
  if (event.pointerId !== start?.id) return;
  start = null;
  pull.value = 0;
}
</script>
