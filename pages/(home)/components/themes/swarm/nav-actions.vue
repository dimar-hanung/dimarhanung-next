<template>
  <!-- Mouse Swarm: the canvas's top bar shows who is in the file (the first
       three of the crew and a count, as Figma does) and the build button:
       Skip while the swarm builds, Replay after. Styled in swarm.css. -->
  <div class="swarm-presence">
    <span class="swarm-avatars" aria-hidden="true">
      <span
        v-for="(member, index) in crew.slice(0, 3)"
        :key="index"
        :class="['swarm-avatar', member.bot && 'is-bot']"
        :style="{ '--c': SWARM_COLORS[index]?.fill, '--c-ink': SWARM_COLORS[index]?.ink }"
        >{{ member.name.charAt(0) }}</span
      >
      <span class="swarm-avatar is-more">+{{ crew.length - 3 }}</span>
    </span>

    <button
      type="button"
      data-swarm-control
      class="swarm-control"
      :aria-label="running ? copy.skipLabel : copy.replayLabel"
      @click="toggle"
    >
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path v-if="running" d="M1.5 1.5v9l6-4.5zM8.5 1.5h2v9h-2z" />
        <path v-else d="M2.5 1.25v9.5L10.5 6z" />
      </svg>
      <!-- Both words share one cell, so the button keeps its width when the
           label changes and nothing next to it moves. -->
      <span class="swarm-control-text">
        <span :class="{ 'is-off': running }">{{ copy.replay }}</span>
        <span :class="{ 'is-off': !running }">{{ copy.skip }}</span>
      </span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { SWARM_COLORS, SWARM_TOGGLE_EVENT, useSwarmBuildState } from "./swarm";

const { t } = useHomeI18n();
const state = useSwarmBuildState();

const copy = computed(() => t.value.themes.extras.swarm);
const crew = computed(() => copy.value.crew);
// "pending" is the moment before the build starts, so it already offers Skip.
const running = computed(() => state.value !== "idle");

// page-start.vue listens on the page root: it skips a running build or
// replays a finished one.
function toggle(event: MouseEvent) {
  (event.currentTarget as HTMLElement).dispatchEvent(new CustomEvent(SWARM_TOGGLE_EVENT, { bubbles: true }));
}
</script>
