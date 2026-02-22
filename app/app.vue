<script setup lang="ts">
const route = useRoute();
const inRoomRoute = computed(() => /^\/play\/[^/]+/.test(route.path));
const inPlayRoute = computed(() => /^\/play(\/|$)/.test(route.path));
const { currentRoom, leaveRoom } = useGameSocket();

const roomHeaderLabel = computed(() => {
  if (!inRoomRoute.value) {
    return "";
  }

  if (currentRoom.value?.name) {
    return currentRoom.value.name;
  }

  const routeRoomId = String(route.params.roomId ?? "").trim();
  return routeRoomId ? `Room ${routeRoomId}` : "Room";
});
</script>

<template>
  <div class="app-shell" :class="{ 'in-room-route': inRoomRoute }">
    <NuxtRouteAnnouncer />
    <NuxtLoadingIndicator color="#15944c" :height="4" />

    <header class="topbar" :class="{ 'topbar-play-gap': inPlayRoute }">
      <NuxtLink to="/" class="brand">
        <span class="brand-mark">♣</span>
        <span>
          Cardjes
          <span class="brand-sub">Play the President card game</span>
        </span>
      </NuxtLink>

      <nav v-if="!inRoomRoute" class="topnav">
        <!-- <NuxtLink to="/">Home</NuxtLink> -->
        <NuxtLink to="/rules">Rules</NuxtLink>
        <NuxtLink to="/play">Play</NuxtLink>
      </nav>

      <div v-else class="room-topbar-actions">
        <span class="room-topbar-name">{{ roomHeaderLabel }}</span>
        <button
          class="btn btn-danger room-topbar-leave"
          type="button"
          @click="leaveRoom"
        >
          Leave room
        </button>
      </div>
    </header>

    <main class="page-wrap">
      <NuxtPage />
    </main>
  </div>
</template>
