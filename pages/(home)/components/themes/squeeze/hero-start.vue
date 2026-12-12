<template>
  <!-- Decorative wordmark. The name is already in the nav and hero. -->
  <div ref="poster" class="sq-poster" :data-enter="entered || undefined" aria-hidden="true">
    <div
      v-for="(row, r) in rows"
      :key="r"
      class="sq-word"
      @pointermove="stretch($event, r)"
      @pointerdown="stretch($event, r)"
      @pointerleave="point = null"
      @pointercancel="point = null"
      @pointerup="point = null"
    >
      <div
        v-for="(item, i) in row"
        :key="i"
        class="sq-glyph"
        :style="{ flexGrow: item.width, transform: item.transform, '--beat': i + 6 * r }"
      >
        <svg v-if="item.path" viewBox="0 0 100 160" preserveAspectRatio="none" fill="currentColor">
          <path :d="item.path" fill-rule="evenodd" />
        </svg>
        <svg v-else viewBox="-80 -80 160 160" class="sq-flower">
          <g class="sq-petals">
            <ellipse v-for="n in 12" :key="n" :transform="`rotate(${n * 30})`" cy="-37" rx="16" ry="42" />
            <circle r="51" />
          </g>
          <g fill="currentColor" transform="rotate(-14)">
            <ellipse cx="-13" cy="-10" rx="5" ry="14" />
            <ellipse cx="13" cy="-10" rx="5" ry="14" />
            <path d="M-26 10C-19 35 19 35 26 10" stroke="currentColor" stroke-width="5" stroke-linecap="round" fill="none" />
          </g>
        </svg>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
// Drawn on a 100 × 160 em. Each counter can compress almost to a hairline
// without the adjacent letters touching.
const letters = {
  D: "M2 2H45Q98 2 98 65V95Q98 158 45 158H2ZM42 36V124H45Q57 124 57 103V57Q57 36 45 36Z",
  I: "M4 2H96V158H4Z",
  M: "M2 158V2H39L50 66L61 2H98V158H70V70L57 158H43L30 70V158Z",
  A: "M0 158L18 2H82L100 158H62L60 130H40L38 158ZM42 97H58L50 25Z",
  R: "M2 2H51Q97 2 97 48Q97 79 76 88Q94 93 95 119L98 158H57L55 119Q54 103 42 103V158H2ZM42 34V72H45Q57 72 57 52Q57 34 45 34Z",
  H: "M2 2H42V60H58V2H98V158H58V97H42V158H2Z",
  N: "M2 2H40L64 81V2H98V158H60L36 79V158H2Z",
  U: "M2 2H42V109Q42 126 50 126T58 109V2H98V108Q98 160 50 160T2 108Z",
  G: "M98 60H57V49Q57 34 50 34T43 49V112Q43 127 51 127T59 112V100H49V70H98V108Q98 160 50 160T2 108V52Q2 0 50 0T98 52Z",
  flower: "",
};
const sizes: Partial<Record<keyof typeof letters, number>> = { I: 0.43, M: 1.33, flower: 1.65 };
const words = [
  typeset(["D", "I", "M", "A", "R", "flower"]),
  typeset(["H", "A", "N", "U", "N", "G"]),
];

function typeset(word: (keyof typeof letters)[]) {
  let total = 0;
  const glyphs = word.map((ch) => {
    const width = sizes[ch] ?? 1;
    const center = total + width / 2;
    total += width;
    return { path: letters[ch], width, center };
  });
  return { glyphs, total };
}

const poster = ref<HTMLElement>();
const entered = ref(false);
const motion = usePreferredReducedMotion();
const point = ref<{ row: number; x: number } | null>(null);

function stretch(event: PointerEvent, row: number) {
  if (motion.value === "reduce") return;
  const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
  point.value = { row, x: (event.clientX - rect.left) / rect.width };
}

// Redistribute a word's fixed width about the pointer. Only transforms
// change, so the page and even the flex boxes stay perfectly still.
const rows = computed(() =>
  words.map(({ glyphs, total }, row) => {
    const focus = motion.value !== "reduce" && point.value?.row === row ? point.value.x * total : null;
    const weights = glyphs.map(({ width, center }) =>
      focus === null ? width : width * (1 + 1.8 * Math.exp(-2.8 * (center - focus) ** 2)),
    );
    const scale = total / weights.reduce((a, b) => a + b);
    let shift = 0;
    return glyphs.map(({ width, path }, i) => {
      const next = weights[i]! * scale;
      const transform = `translateX(${(100 * shift) / width}%) scaleX(${next / width})`;
      shift += next - width;
      return { path, width, transform };
    });
  }),
);

// The switcher pins the selected thumbnail. Save the entrance until the
// visitor scrolls back to the name, instead of playing it off screen.
const { stop } = useIntersectionObserver(poster, ([entry]) => {
  if (entry?.isIntersecting) {
    entered.value = true;
    stop();
  }
}, { threshold: 0.3 });
</script>
