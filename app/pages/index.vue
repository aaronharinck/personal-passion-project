<script setup lang="ts">
const previewCards = [
  { suit: "♣", value: "A" },
  { suit: "♥", value: "10" },
  { suit: "♦", value: "2" },
  { suit: "♠", value: "K" },
] as const;

const highlights = [
  {
    title: "Fast rounds",
    body: "Jump from lobby to live game in seconds with instant room links.",
  },
  {
    title: "Friendly chaos",
    body: "Wildcards, passes, and rank shifts keep each round unpredictable.",
  },
  {
    title: "Built for squads",
    body: "Play with friends or fill seats with bots to start immediately.",
  },
];

useSeoMeta({
  title: "Play President Online",
  description:
    "Cardjes is a fast online President card game. Create a room, invite friends, and climb to President.",
  robots: "index, follow",
  ogTitle: "Cardjes | Play President Online",
  ogDescription:
    "Cardjes is a fast online President card game. Create a room, invite friends, and climb to President.",
  twitterTitle: "Cardjes | Play President Online",
  twitterDescription:
    "Cardjes is a fast online President card game. Create a room, invite friends, and climb to President.",
});
</script>

<template>
  <section class="hero card fade-in">
    <div class="hero-copy">
      <p class="stamp-eyebrow">Play President Online</p>
      <h1>Who will become the next President?</h1>
      <p class="lead">Online card game made with socket.io, Vue/Nuxt & ❤️</p>
      <div class="cta-row">
        <NuxtLink to="/play" class="btn btn-primary">Enter lobby</NuxtLink>
        <NuxtLink to="/rules" class="btn btn-secondary">Read rules</NuxtLink>
      </div>
    </div>

    <div class="hero-table" aria-hidden="true">
      <p class="table-label">CARDJES</p>
      <!-- <div class="orbit-chip chip-a">+2</div> -->
      <!-- <div class="orbit-chip chip-b"></div> -->
      <div class="card-fan">
        <PlayingCard
          v-for="(card, index) in previewCards"
          :key="`${card.suit}${card.value}`"
          :card="card"
          :style="{ animationDelay: `${index * 110}ms` }"
          class="preview-card"
        />
      </div>
    </div>
  </section>

  <section class="highlights-grid fade-in" aria-label="Game highlights">
    <article
      v-for="item in highlights"
      :key="item.title"
      class="card highlight-tile"
    >
      <p class="stamp-eyebrow">Feature</p>
      <h2>{{ item.title }}</h2>
      <p>{{ item.body }}</p>
    </article>
  </section>
</template>

<style scoped>
.hero {
  padding: clamp(1.1rem, 3vw, 1.9rem);
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(250px, 0.8fr);
  gap: 1rem;
  align-items: center;
}

.hero-copy {
  display: grid;
  gap: 0.7rem;
}

h1 {
  font-size: clamp(2rem, 5vw, 3rem);
  line-height: 1.05;
  color: #0f3f27;
}

.lead {
  color: var(--ink-soft);
  max-width: 46ch;
}

.cta-row {
  margin-top: 0.6rem;
  display: flex;
  flex-wrap: wrap;
  gap: 0.65rem;
}

.hero-table {
  position: relative;
  background: #e6f8df;
  border: 3px solid #2d7349;
  border-radius: 24px;
  padding: 0.9rem;
  min-height: 240px;
  display: grid;
  align-content: center;
  justify-items: center;
  overflow: hidden;
}

/* .hero-table::before,
.hero-table::after {
  content: "";
  position: absolute;
  border-radius: 999px;
  border: 2px dashed rgba(20, 51, 37, 0.25);
}

.hero-table::before {
  width: 220px;
  height: 220px;
}

.hero-table::after {
  width: 160px;
  height: 160px;
  transform: rotate(-8deg);
} */

.table-label {
  position: absolute;
  top: 0.7rem;
  left: 0.75rem;
  font-family: "Geist", sans-serif;
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #25593a;
}

.card-fan {
  position: relative;
  display: flex;
  gap: 0.35rem;
  transform: rotate(-5deg);
  z-index: 1;
}

.preview-card {
  animation: cardPop 620ms cubic-bezier(0.2, 0.96, 0.2, 1) both;
}

.preview-card:nth-child(2) {
  transform: translateY(-15px) rotate(5deg);
}

.preview-card:nth-child(3) {
  transform: translateY(-2px) rotate(12deg);
}

.preview-card:nth-child(4) {
  transform: translateY(11px) rotate(17deg);
}

.orbit-chip {
  position: absolute;
  border-radius: 999px;
  border: 2px solid #2e6e47;
  padding: 0.28rem 0.62rem;
  font-weight: 800;
  font-size: 0.78rem;
  box-shadow: 0 4px 0 #2e6e47;
}

.chip-a {
  top: 1rem;
  right: 0.9rem;
  background: #ffdf70;
}

.chip-b {
  bottom: 1rem;
  left: 0.9rem;
  background: #fff4ca;
  font-size: 0.64rem;
  letter-spacing: 0.04em;
}

.highlights-grid {
  margin-top: 1rem;
  display: grid;
  gap: 0.9rem;
  grid-template-columns: repeat(3, minmax(0, 1fr));
}

.highlight-tile {
  padding: 1rem;
  display: grid;
  gap: 0.45rem;
}

.highlight-tile h2 {
  font-size: 1.5rem;
  color: #144329;
}

.highlight-tile p {
  color: var(--ink-soft);
}

@keyframes cardPop {
  from {
    opacity: 0;
    transform: translateY(16px) rotate(-6deg) scale(0.92);
  }

  to {
    opacity: 1;
    transform: translateY(0) rotate(0) scale(1);
  }
}

@media (max-width: 900px) {
  .hero {
    grid-template-columns: 1fr;
  }

  .hero-table {
    min-height: 210px;
  }

  .highlights-grid {
    grid-template-columns: 1fr;
  }
}
</style>
