<script setup lang="ts">
const { toasts } = useGameSocket()
</script>

<template>
  <div class="toast-stack">
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast"
        :class="`toast-${toast.type}`"
      >
        {{ toast.message }}
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  right: 1rem;
  bottom: 1rem;
  z-index: 50;
  display: grid;
  gap: 0.55rem;
}

.toast {
  min-width: 220px;
  max-width: min(86vw, 340px);
  color: #fff;
  padding: 0.62rem 0.88rem;
  border-radius: 14px;
  font-weight: 800;
  border: 2px solid rgba(255, 255, 255, 0.78);
  box-shadow: 0 6px 0 rgba(19, 39, 29, 0.45);
}

.toast-info {
  background: #1a9151;
}

.toast-success {
  background: #0fae62;
}

.toast-warning {
  background: #e39d2d;
}

.toast-error {
  background: #d45047;
}

.toast-enter-active,
.toast-leave-active {
  transition: all 230ms ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.98);
}
</style>
