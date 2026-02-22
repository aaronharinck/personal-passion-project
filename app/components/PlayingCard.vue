<script setup lang="ts">
import type { Card } from '~~/shared/types/game'

const props = defineProps<{
  card: Card
  selected?: boolean
  small?: boolean
  disabled?: boolean
  taxType?: 'president' | 'vice-president' | 'vice-scum' | 'scum' | null
}>()

const isRed = computed(() => props.card.suit === '♥' || props.card.suit === '♦')
</script>

<template>
  <button
    class="playing-card"
    :class="[{ selected, small, red: isRed, invalid: disabled, president: taxType === 'president' || taxType === 'vice-president', scum: taxType === 'scum' || taxType === 'vice-scum' }]"
    type="button"
    :disabled="disabled"
  >
    <span v-if="taxType === 'president'" class="tax-pill tax-president">P</span>
    <span v-else-if="taxType === 'vice-president'" class="tax-pill tax-president">VP</span>
    <span v-else-if="taxType === 'vice-scum'" class="tax-pill tax-scum">VS</span>
    <span v-else-if="taxType === 'scum'" class="tax-pill tax-scum">S</span>
    <span class="value">{{ card.value }}</span>
    <span class="suit">{{ card.suit }}</span>
  </button>
</template>

<style scoped>
.playing-card {
  width: 84px;
  height: 118px;
  background:
    linear-gradient(180deg, #fffef8 0%, #f5ebce 100%);
  border: 2px solid #285d3c;
  border-radius: 13px;
  box-shadow: 0 2px 7px rgba(17, 52, 34, 0.16);
  display: grid;
  align-content: center;
  justify-items: center;
  gap: 0.1rem;
  cursor: pointer;
  transition: transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease;
  position: relative;
  overflow: hidden;
  font-family: 'Geist', sans-serif;
}

.playing-card::before {
  content: '';
  position: absolute;
  inset: 7px;
  border-radius: 8px;
  border: 1px dashed rgba(23, 61, 40, 0.2);
}

.playing-card:hover {
  transform: translateY(-3px) rotate(-1deg);
}

.playing-card.selected {
  transform: translateY(-13px) rotate(1.8deg);
  border-color: #18a654;
  box-shadow: 0 4px 10px rgba(20, 105, 58, 0.2);
}

.playing-card.small {
  width: 70px;
  height: 98px;
}

.value {
  position: relative;
  z-index: 1;
  font-size: 1.42rem;
  font-weight: 900;
}

.suit {
  position: relative;
  z-index: 1;
  font-size: 1.45rem;
  line-height: 1;
}

.playing-card.red {
  color: #d7463b;
}

.playing-card.president {
  border-color: #0d8e4a;
}

.playing-card.scum {
  border-color: #b23b2f;
}

.playing-card.invalid {
  opacity: 0.36;
  filter: saturate(0.25) brightness(0.95);
  box-shadow: none;
}

.playing-card:disabled {
  cursor: not-allowed;
}

.tax-pill {
  position: absolute;
  top: 6px;
  right: 6px;
  font-size: 0.67rem;
  line-height: 1;
  font-weight: 900;
  border-radius: 999px;
  padding: 0.18rem 0.34rem;
  color: #fff;
  z-index: 2;
  border: 1px solid rgba(255, 255, 255, 0.65);
}

.tax-president {
  background: #0f9e4f;
}

.tax-scum {
  background: #c3483d;
}

@media (max-width: 760px) {
  .playing-card {
    width: 74px;
    height: 104px;
  }

  .playing-card.small {
    width: 62px;
    height: 88px;
  }

  .value {
    font-size: 1.26rem;
  }

  .suit {
    font-size: 1.3rem;
  }
}
</style>
