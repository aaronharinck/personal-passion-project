<script setup lang="ts">
const matchTableCards = [
  { suit: "♣", value: "7" },
  { suit: "♠", value: "7" },
] as const;

const matchYourCards = [
  { suit: "♥", value: "9" },
  { suit: "♦", value: "9" },
] as const;

const wildcardTableCards = [
  { suit: "♣", value: "10" },
  { suit: "♥", value: "10" },
  { suit: "♠", value: "10" },
] as const;

const wildcardYourCards = [
  { suit: "♣", value: "J" },
  { suit: "♦", value: "J" },
  { suit: "♠", value: "2" },
] as const;

const resetWinnerCards = [
  { suit: "♠", value: "Q" },
  { suit: "♥", value: "Q" },
] as const;

const resetFreshTrickCards = [{ suit: "♣", value: "5" }] as const;

useSeoMeta({
  title: "Rules",
  description:
    "Learn the Cardjes rules: valid sets, wildcard 2, passing, trick resets, and multiplayer room limits.",
  robots: "index, follow",
  ogTitle: "Cardjes Rules | Play President Online",
  ogDescription:
    "Learn the Cardjes rules: valid sets, wildcard 2, passing, trick resets, and multiplayer room limits.",
  twitterTitle: "Cardjes Rules | Play President Online",
  twitterDescription:
    "Learn the Cardjes rules: valid sets, wildcard 2, passing, trick resets, and multiplayer room limits.",
});
</script>

<template>
  <section class="card rules fade-in">
    <p class="stamp-eyebrow">Classic mode</p>
    <h1>President Rules</h1>
    <p class="intro">Quick guide before you jump into a room.</p>

    <ul>
      <li>
        You play sets of equal value. The 2 works as a wildcard and can always
        be played.
      </li>
      <li>
        Your set must contain at least as many cards as the previous move on the
        table.
      </li>
      <li>
        When values are compared, your move must match or beat the current table
        value.
      </li>
      <li>If you cannot or do not want to play, pass your turn.</li>
      <li>
        Once everyone else has passed, the last successful player starts a fresh
        trick.
      </li>
      <li>Rooms support 3 to 8 players, including bots.</li>
    </ul>

    <div class="examples">
      <h2>Visual examples</h2>
      <div class="example-grid">
        <article class="example-card">
          <p class="example-title">Matching set size</p>
          <div class="example-lane">
            <p class="example-label">Table</p>
            <div class="card-fan compact-fan">
              <PlayingCard
                v-for="(card, index) in matchTableCards"
                :key="`match-table-${card.suit}${card.value}`"
                :card="card"
                small
                :style="{ animationDelay: `${index * 100}ms` }"
                class="preview-card"
              />
            </div>
          </div>
          <div class="example-lane">
            <p class="example-label">You</p>
            <div class="card-fan compact-fan">
              <PlayingCard
                v-for="(card, index) in matchYourCards"
                :key="`match-you-${card.suit}${card.value}`"
                :card="card"
                small
                :style="{ animationDelay: `${index * 100}ms` }"
                class="preview-card"
              />
            </div>
          </div>
          <p class="example-note">Valid: same number of cards, higher value.</p>
        </article>

        <article class="example-card">
          <p class="example-title">Wildcard 2 in a set</p>
          <div class="example-lane">
            <p class="example-label">Table</p>
            <div class="card-fan compact-fan">
              <PlayingCard
                v-for="(card, index) in wildcardTableCards"
                :key="`wild-table-${card.suit}${card.value}`"
                :card="card"
                small
                :style="{ animationDelay: `${index * 100}ms` }"
                class="preview-card"
              />
            </div>
          </div>
          <div class="example-lane">
            <p class="example-label">You</p>
            <div class="card-fan compact-fan">
              <PlayingCard
                v-for="(card, index) in wildcardYourCards"
                :key="`wild-you-${card.suit}${card.value}`"
                :card="card"
                small
                :style="{ animationDelay: `${index * 100}ms` }"
                class="preview-card"
              />
            </div>
          </div>
          <p class="example-note">
            Valid: the 2 can complete your three-card set.
          </p>
        </article>

        <article class="example-card reset-example">
          <p class="example-title">Passing and reset</p>
          <p class="reset-lead">
            When everyone else passes, the previous trick ends and the winner
            starts a brand-new trick.
          </p>
          <div class="reset-flow">
            <div class="flow-step">
              <p class="flow-kicker">Step 1</p>
              <p class="flow-tag">
                <strong>Player A</strong> plays <strong>Q Q</strong>.
              </p>
              <div class="table-strip">
                <span class="table-chip">Current table</span>
                <div class="card-fan compact-fan">
                  <PlayingCard
                    v-for="(card, index) in resetWinnerCards"
                    :key="`reset-winner-${card.suit}${card.value}`"
                    :card="card"
                    small
                    :style="{ animationDelay: `${index * 100}ms` }"
                    class="preview-card"
                  />
                </div>
              </div>
            </div>

            <span class="flow-arrow" aria-hidden="true">→</span>

            <div class="flow-step flow-step-pass">
              <p class="flow-kicker">Step 2</p>
              <p class="flow-tag">
                <strong>Players B, C, and D</strong> all pass.
              </p>
              <div class="pass-rows">
                <div class="pass-row">
                  <span class="pass-player">Player B</span>
                  <span class="pass-status">Pass</span>
                </div>
                <div class="pass-row">
                  <span class="pass-player">Player C</span>
                  <span class="pass-status">Pass</span>
                </div>
                <div class="pass-row">
                  <span class="pass-player">Player D</span>
                  <span class="pass-status">Pass</span>
                </div>
              </div>
            </div>

            <span class="flow-arrow" aria-hidden="true">→</span>

            <div class="flow-step flow-step-reset">
              <p class="flow-kicker">Step 3</p>
              <p class="flow-tag">
                Trick resets. The table clears and
                <strong>Player A leads again</strong>.
              </p>
              <div class="reset-state">
                <div class="table-strip">
                  <span class="table-chip">Table after reset</span>
                  <div class="card-fan compact-fan empty-table-fan">
                    <span class="table-empty">Empty</span>
                  </div>
                </div>
                <div class="lead-state">
                  <span class="new-trick-label">
                    Player A can open with any card:
                  </span>
                  <div class="card-fan restart-fan">
                    <PlayingCard
                      v-for="(card, index) in resetFreshTrickCards"
                      :key="`reset-fresh-${card.suit}${card.value}`"
                      :card="card"
                      small
                      :style="{ animationDelay: `${index * 100}ms` }"
                      class="preview-card"
                    />
                  </div>
                </div>
                <p class="step-note">
                  Even though <strong>5</strong> is lower than
                  <strong>Q</strong>, it is legal because the previous trick
                  ended.
                </p>
              </div>
            </div>
          </div>
        </article>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rules {
  padding: 1.2rem;
  display: grid;
  gap: 0.7rem;
  background: linear-gradient(
      155deg,
      rgba(228, 248, 215, 0.72),
      rgba(255, 255, 255, 0.65)
    ),
    var(--bg-elev);
}

h1 {
  font-size: clamp(1.8rem, 4vw, 2.35rem);
  color: #114629;
}

.intro {
  color: var(--ink-soft);
}

ul {
  margin: 0;
  padding-left: 1.1rem;
  display: grid;
  gap: 0.56rem;
}

li {
  color: #173d28;
  font-weight: 600;
}

.examples {
  margin-top: 0.4rem;
  display: grid;
  gap: 0.62rem;
}

h2 {
  font-size: clamp(1.05rem, 2.2vw, 1.35rem);
  color: #155433;
}

.example-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.62rem;
}

.example-card {
  background: linear-gradient(160deg, #ffffff, #f3ffe8);
  border: 2px solid #2f6c47;
  border-radius: 14px;
  padding: 0.7rem;
  display: grid;
  gap: 0.45rem;
}

.reset-example {
  grid-column: 1 / -1;
}

.reset-lead {
  color: #2b5e43;
  font-size: 0.89rem;
  line-height: 1.35;
}

.example-title {
  font-weight: 800;
  color: #0f4a2c;
}

.example-lane {
  display: grid;
  gap: 0.24rem;
}

.example-label {
  color: var(--ink-soft);
  font-size: 0.82rem;
  font-weight: 700;
}

.card-fan {
  display: flex;
  gap: 0.3rem;
  align-items: center;
}

.compact-fan {
  min-height: 94px;
}

.preview-card {
  animation: cardPop 620ms cubic-bezier(0.2, 0.96, 0.2, 1) both;
}

.compact-fan .preview-card:nth-child(2) {
  transform: translateY(-8px) rotate(4deg);
}

.compact-fan .preview-card:nth-child(3) {
  transform: translateY(2px) rotate(9deg);
}

.reset-flow {
  display: grid;
  grid-template-columns: minmax(220px, 1fr) auto minmax(220px, 1fr) auto minmax(
      260px,
      1.25fr
    );
  gap: 0.5rem;
  align-items: start;
  margin-top: 0.5rem;
}

.flow-step {
  padding: 0.2rem 0.1rem;
  display: grid;
  gap: 0.35rem;
  align-content: start;
  min-width: 0;
}

.flow-step-pass,
.flow-step-reset {
  border-radius: 10px;
  padding: 0.45rem 0.5rem;
}

.flow-kicker {
  color: #1f6743;
  font-size: 0.7rem;
  font-weight: 800;
  letter-spacing: 0.09em;
  text-transform: uppercase;
}

.flow-tag {
  color: #174d31;
  font-size: 0.9rem;
  line-height: 1.3;
  font-weight: 800;
  margin: 0;
}

.flow-arrow {
  align-self: start;
  margin-top: 5rem;
  color: #2b744b;
  font-size: 1.22rem;
  font-weight: 900;
}

.pass-rows {
  display: grid;
  gap: 0.3rem;
}

.pass-row {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 0.4rem;
  padding: 0.3rem 0.36rem;
  background: rgba(255, 245, 230, 0.9);
  border-radius: 7px;
}

.pass-player {
  color: #6f331b;
  font-size: 0.8rem;
  font-weight: 700;
}

.pass-status {
  color: #8a3716;
  font-size: 0.76rem;
  font-weight: 800;
  border: 1px solid rgba(186, 93, 50, 0.55);
  border-radius: 999px;
  background: #ffe5c7;
  padding: 0.1rem 0.38rem;
}

.table-strip {
  display: grid;
  gap: 0.32rem;
  padding: 0.42rem;
  border: 1px solid rgba(47, 108, 71, 0.45);
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.72);
}

.table-chip {
  color: #31644b;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: uppercase;
}

.reset-state {
  display: grid;
  gap: 0.38rem;
}

.empty-table-fan {
  justify-content: center;
}

.table-empty {
  color: #1d5f3d;
  font-size: 0.82rem;
  font-weight: 800;
  border: 1px solid rgba(45, 115, 73, 0.5);
  border-radius: 999px;
  background: #dff8e2;
  padding: 0.18rem 0.5rem;
}

.lead-state {
  display: grid;
  gap: 0.22rem;
}

.restart-fan {
  justify-content: flex-start;
}

.new-trick-label {
  color: #1b5a39;
  font-size: 0.78rem;
  font-weight: 700;
  line-height: 1.25;
}

.step-note {
  margin: 0;
  color: #1d5c39;
  font-size: 0.8rem;
  font-weight: 600;
  line-height: 1.3;
}

.example-note {
  color: #1d5c39;
  font-size: 0.86rem;
  font-weight: 600;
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

@media (max-width: 920px) {
  .example-grid {
    grid-template-columns: 1fr;
  }

  .reset-flow {
    grid-template-columns: 1fr;
  }

  .flow-arrow {
    justify-self: center;
    align-self: center;
    margin-top: 0;
    transform: rotate(90deg);
  }
}
</style>
