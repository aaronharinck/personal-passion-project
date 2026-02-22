<script setup lang="ts">
const {
  connect,
  connected,
  username,
  rooms,
  presence,
  errors,
  register,
  createRoom,
  joinRoom,
} = useGameSocket()

const enteredName = ref('')

onMounted(() => {
  connect()
})

const login = () => {
  register(enteredName.value)
}

useSeoMeta({
  title: 'Lobby',
  description:
    'Live Cardjes lobby where you can sign in, create a room, or join an existing room to start playing.',
  robots: 'noindex, nofollow, noarchive',
  ogTitle: 'Cardjes Lobby | Play President Online',
  ogDescription:
    'Live Cardjes lobby where you can sign in, create a room, or join an existing room to start playing.',
  twitterTitle: 'Cardjes Lobby | Play President Online',
  twitterDescription:
    'Live Cardjes lobby where you can sign in, create a room, or join an existing room to start playing.',
})
</script>

<template>
  <section class="lobby-view fade-in">
    <article class="card panel intro-panel">
      <p class="stamp-eyebrow">Live lobby</p>
      <h1>Find or create your next table</h1>
      <p class="muted">Status: <strong>{{ connected ? 'connected' : 'connecting...' }}</strong></p>

      <div v-if="!username" class="auth-box">
        <label for="username">Pick a player name</label>
        <input
          id="username"
          v-model="enteredName"
          class="input"
          maxlength="20"
          placeholder="e.g. Aaron"
          @keyup.enter="login"
        >
        <button class="btn btn-primary" type="button" @click="login">
          Sign in
        </button>
      </div>

      <div v-else class="auth-box auth-ok">
        <p>Signed in as <strong>{{ username }}</strong></p>
        <button class="btn btn-primary" type="button" @click="createRoom">
          Create room
        </button>
      </div>

      <div v-if="errors.length" class="error-list">
        <p v-for="error in errors" :key="error">{{ error }}</p>
      </div>
    </article>

    <article class="card panel rooms-panel">
      <div class="rooms-head">
        <h2>Open rooms</h2>
        <p class="muted">Players online: {{ presence.length }}</p>
      </div>

      <div v-if="rooms.length === 0" class="empty-room-state">No rooms yet. Create the first one.</div>
      <button
        v-for="room in rooms"
        v-else
        :key="room.id"
        class="room-item"
        type="button"
        @click="joinRoom(room.id)"
      >
        <div>
          <strong>{{ room.name }}</strong>
          <p>{{ room.status }}</p>
        </div>
        <span class="room-count">{{ room.amount }}/{{ room.maxPlayers }}</span>
      </button>
    </article>
  </section>

  <ToastStack />
</template>

<style scoped>
.lobby-view {
  display: grid;
  grid-template-columns: minmax(0, 0.95fr) minmax(0, 1.05fr);
  gap: 1rem;
}

.panel {
  padding: 1rem;
  display: grid;
  gap: 0.72rem;
}

.intro-panel {
  background:
    linear-gradient(145deg, rgba(240, 255, 230, 0.84), rgba(255, 255, 255, 0.7)),
    var(--bg-elev);
}

h1 {
  font-size: clamp(1.75rem, 4.2vw, 2.4rem);
  color: #10462b;
}

h2 {
  font-size: 1.6rem;
  color: #10462b;
}

.muted {
  color: var(--ink-soft);
}

.auth-box {
  display: grid;
  gap: 0.6rem;
}

.auth-box label {
  color: var(--ink-soft);
  font-weight: 700;
}

.auth-ok {
  border: 2px dashed #2f8f59;
  border-radius: 14px;
  padding: 0.75rem;
  background: #edffe6;
}

.error-list {
  margin-top: 0.2rem;
  color: #9f2525;
  font-weight: 800;
}

.rooms-panel {
  background:
    radial-gradient(140% 150% at 0% 100%, rgba(25, 165, 82, 0.2), transparent),
    var(--bg-elev);
}

.rooms-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 0.8rem;
  flex-wrap: wrap;
}

.empty-room-state {
  color: var(--ink-soft);
  padding: 0.9rem;
  border: 2px dashed rgba(47, 108, 71, 0.45);
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.46);
}

.room-item {
  width: 100%;
  margin-top: 0.4rem;
  border: 2px solid #2f6c47;
  border-radius: 15px;
  background: #fffbe9;
  padding: 0.72rem 0.82rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  cursor: pointer;
  transition: transform 150ms ease, box-shadow 150ms ease, background 150ms ease;
  text-align: left;
}

.room-item p {
  margin: 0;
  color: var(--ink-soft);
  text-transform: capitalize;
}

.room-count {
  border-radius: 999px;
  border: 2px solid #2f6c47;
  background: #dff9dd;
  padding: 0.15rem 0.52rem;
  font-weight: 800;
  font-size: 0.86rem;
}

.room-item:hover {
  transform: translateY(-2px);
  box-shadow: 0 7px 0 #205b37;
  background: #f4ffe9;
}

@media (max-width: 920px) {
  .lobby-view {
    grid-template-columns: 1fr;
  }
}
</style>
