<template>
  <div ref="scene" class="selat-scene" aria-hidden="true">
    <div class="selat-horizon">
      <div class="selat-sun" data-depth="0.04"></div>
      <img src="./art/sky.svg" class="selat-sky" alt="" data-depth="0.1" />
      <img src="./art/peaks.svg" class="selat-peaks" alt="" data-depth="0.2" />
      <img src="./art/sea.svg" class="selat-sea" alt="" data-depth="0.34" />
      <img src="./art/islands.svg" class="selat-islands" alt="" data-depth="0.43" />
      <img src="./art/pinisi.svg" class="selat-boat" alt="" data-depth="0.59" />
    </div>
    <img src="./art/shore.svg" class="selat-shore" alt="" data-depth="0.76" />
    <img src="./art/palms.svg" class="selat-palms" alt="" data-depth="0.92" />
    <img src="./art/leaves.svg" class="selat-leaves" alt="" data-depth="1" />
  </div>
</template>

<script setup lang="ts">
const scene = ref<HTMLElement>();
const motion = usePreferredReducedMotion();

// The paper cutouts bleed past the frame. Near planes follow the pointer
// further; distant ones hold their place longer as the page scrolls away.
onMounted(() => {
  const frame = scene.value!;
  const hero = frame.closest("section")!;
  const planes = Array.from(frame.querySelectorAll<HTMLElement>("[data-depth]"), (el) => ({
    el, depth: Number(el.dataset.depth),
  }));

  watch(motion, (preference, _, onCleanup) => {
    if (preference !== "no-preference") return;

    let raf = 0;
    let last = 0;
    let visible = false;
    let x = 0, y = 0, scroll = 0;
    let targetX = 0, targetY = 0;

    function draw(now: number) {
      raf = 0;
      const { width, height } = frame.getBoundingClientRect();
      const progress = Math.min(Math.max(window.scrollY, 0), height);
      const travel = Math.min(width * 0.025, 30);
      const ease = 1 - Math.exp(-Math.min(now - last, 48) / 90);
      last = now;
      x += (targetX - x) * ease;
      y += (targetY - y) * ease;
      scroll += (progress - scroll) * ease;
      const moving = Math.abs(targetX - x) + Math.abs(targetY - y) > 0.001 || Math.abs(progress - scroll) > 0.1;
      for (const { el, depth } of planes) {
        if (!moving && !targetX && !targetY && !progress) {
          el.style.removeProperty("transform");
          continue;
        }
        const dx = x * travel * depth;
        // The shoreline (0.76) stays with the lettering; palms pass it
        // while the sun and mountains recede more slowly.
        const dy = y * travel * 0.4 * depth + scroll * 0.32 * (0.76 - depth);
        el.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
      }
      if (moving) wake();
    }

    function wake() {
      if (visible && !raf) raf = requestAnimationFrame(draw);
    }

    function aim(event: PointerEvent) {
      targetX = 1 - 2 * event.clientX / window.innerWidth;
      targetY = 1 - 2 * event.clientY / window.innerHeight;
      wake();
    }

    function reset() {
      targetX = targetY = 0;
      wake();
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
      if (visible) {
        // The picker keeps its scroll position; unfold only once the coast is in view.
        frame.dataset.entered = "";
        wake();
      } else {
        reset();
      }
    });
    observer.observe(frame);
    const controller = new AbortController();
    const options = { signal: controller.signal, passive: true };
    window.addEventListener("scroll", wake, options);
    window.addEventListener("resize", wake, options);
    hero.addEventListener("pointermove", aim, options);
    hero.addEventListener("pointerdown", aim, options);
    hero.addEventListener("pointerleave", reset, options);
    hero.addEventListener("pointercancel", reset, options);
    onCleanup(() => {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(raf);
      for (const { el } of planes) el.style.removeProperty("transform");
    });
  }, { immediate: true });
});
</script>
