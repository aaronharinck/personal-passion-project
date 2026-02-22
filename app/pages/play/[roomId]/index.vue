<script setup lang="ts">
import type { Card, CardValue } from "~~/shared/types/game";

const CARD_STRENGTH: Record<CardValue, number> = {
  "3": 3,
  "4": 4,
  "5": 5,
  "6": 6,
  "7": 7,
  "8": 8,
  "9": 9,
  "10": 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
  "2": 15,
};

type EffectiveValueResult = {
  ok: boolean;
  reason?: string;
  effectiveValue?: CardValue;
};

type SelectionValidationResult = {
  ok: boolean;
  reason?: string;
};

const route = useRoute();
const roomId = computed(() => String(route.params.roomId || ""));

const {
  connect,
  username,
  register,
  currentRoom,
  hand,
  selectedCards,
  receivedTaxCardKeys,
  taxRole,
  fetchRoom,
  joinRoom,
  returnRoomToLobby,
  startGame,
  addBots,
  kickFromRoom,
  toggleSelectedCard,
  isSelected,
  playSelected,
  passTurn,
  clearSelection,
  showToast,
} = useGameSocket();

const enteredName = ref("");
const pendingJoinAfterLogin = ref(false);

onMounted(() => {
  connect();
  if (roomId.value) {
    fetchRoom(roomId.value);
  }
});

watch(roomId, (newRoomId) => {
  if (newRoomId) {
    fetchRoom(newRoomId);
  }
});

watch(username, (name) => {
  if (!name || !pendingJoinAfterLogin.value || !roomId.value) {
    return;
  }

  pendingJoinAfterLogin.value = false;
  joinRoom(roomId.value);
});

const myId = computed(
  () =>
    currentRoom.value?.users.find(
      (player) => player.username === username.value,
    )?.id ?? null,
);
const isHost = computed(() =>
  Boolean(
    currentRoom.value && myId.value && currentRoom.value.hostId === myId.value,
  ),
);
const isMyTurn = computed(() =>
  Boolean(
    currentRoom.value?.currentTurnId &&
      myId.value === currentRoom.value.currentTurnId,
  ),
);

const playersStillNeeded = computed(() => {
  if (!currentRoom.value) {
    return 0;
  }

  return Math.max(
    currentRoom.value.minPlayers - currentRoom.value.users.length,
    0,
  );
});
const botsInRoom = computed(
  () => currentRoom.value?.users.filter((player) => player.isBot).length ?? 0,
);

const lobbyStartMessage = computed(() => {
  if (!currentRoom.value || currentRoom.value.status !== "lobby") {
    return "";
  }

  if (playersStillNeeded.value === 0) {
    return "Ready to start.";
  }

  if (playersStillNeeded.value === 1) {
    return `Need 1 more player (min ${currentRoom.value.minPlayers}).`;
  }

  return `Need ${playersStillNeeded.value} more players (min ${currentRoom.value.minPlayers}).`;
});

const roomSeoTitle = computed(() => {
  const roomName = currentRoom.value?.name || roomId.value || "Room";

  if (!currentRoom.value) {
    return roomId.value ? `Room ${roomName}` : "Room";
  }

  if (currentRoom.value.status === "lobby") {
    return `${roomName} Lobby`;
  }

  if (currentRoom.value.status === "playing") {
    return `${roomName} In Progress`;
  }

  return `${roomName} Results`;
});

const roomSeoDescription = computed(() => {
  const roomName = currentRoom.value?.name || roomId.value || "this room";

  if (!currentRoom.value) {
    return `Cardjes room ${roomName}. Join the room to play President online.`;
  }

  if (currentRoom.value.status === "lobby") {
    return `${roomName} is waiting in the lobby. ${lobbyStartMessage.value || "Players are joining before the game starts."}`;
  }

  if (currentRoom.value.status === "playing") {
    return `${roomName} is currently in progress. Follow turns, table cards, and player standings live.`;
  }

  return `${roomName} has finished. View placements and start a new round in Cardjes.`;
});

useSeoMeta({
  title: () => roomSeoTitle.value,
  description: () => roomSeoDescription.value,
  robots: "noindex, nofollow, noarchive",
  ogTitle: () => `${roomSeoTitle.value} | Cardjes`,
  ogDescription: () => roomSeoDescription.value,
  twitterTitle: () => `${roomSeoTitle.value} | Cardjes`,
  twitterDescription: () => roomSeoDescription.value,
});

const turnLabel = computed(() => {
  const room = currentRoom.value;
  if (!room?.currentTurnId) {
    return "No active turn";
  }

  const player = room.users.find((entry) => entry.id === room.currentTurnId);
  if (!player) {
    return "Turn syncing...";
  }

  return isMyTurn.value ? "Your turn" : `${player.username}'s turn`;
});

const finishedRanking = computed(() => {
  if (!currentRoom.value) {
    return [];
  }

  return currentRoom.value.placements.map((playerId, index) => ({
    playerId,
    place: index + 1,
    username:
      currentRoom.value?.users.find((entry) => entry.id === playerId)
        ?.username ?? playerId,
  }));
});

const winnerName = computed(() => finishedRanking.value[0]?.username ?? null);

const tableCards = computed<Card[]>(
  () => currentRoom.value?.tableCombo?.cards ?? [],
);
const passedThisTrick = computed(
  () => currentRoom.value?.passedThisTrick ?? [],
);
const requiredAmount = computed(
  () => currentRoom.value?.tableCombo?.amount ?? 1,
);
const requiredValue = computed<CardValue | null>(
  () => currentRoom.value?.tableCombo?.effectiveValue ?? null,
);
const iPassedThisTrick = computed(() =>
  Boolean(myId.value && passedThisTrick.value.includes(myId.value)),
);

const countByValue = computed(() => {
  const map = new Map<CardValue, number>();

  hand.value.forEach((card) => {
    map.set(card.value, (map.get(card.value) ?? 0) + 1);
  });

  return map;
});

const getEffectiveValue = (cards: Card[]): EffectiveValueResult => {
  if (cards.length === 0) {
    return { ok: false, reason: "Select at least 1 card." };
  }

  const nonTwos = cards.filter((card) => card.value !== "2");
  if (nonTwos.length === 0) {
    return { ok: true, effectiveValue: "2" };
  }

  const [firstNonTwo] = nonTwos;
  if (!firstNonTwo) {
    return { ok: false, reason: "Select at least 1 non-2 card." };
  }

  const baseline = firstNonTwo.value;
  const mixed = nonTwos.some((card) => card.value !== baseline);

  if (mixed) {
    return { ok: false, reason: "All non-2 cards must have the same value." };
  }

  return { ok: true, effectiveValue: baseline };
};

const beatsTable = (effectiveValue: CardValue) => {
  if (!requiredValue.value) {
    return true;
  }

  if (effectiveValue === "2") {
    return true;
  }

  if (requiredValue.value === "2") {
    return true;
  }

  return CARD_STRENGTH[effectiveValue] >= CARD_STRENGTH[requiredValue.value];
};

const validateFinalSelection = (cards: Card[]): SelectionValidationResult => {
  const parsed = getEffectiveValue(cards);
  if (!parsed.ok || !parsed.effectiveValue) {
    return {
      ok: false,
      reason: parsed.reason ?? "Select a valid set.",
    };
  }
  const effectiveValue = parsed.effectiveValue;

  if (cards.length < requiredAmount.value) {
    return {
      ok: false,
      reason: `You must play at least ${requiredAmount.value} card(s).`,
    };
  }

  if (!beatsTable(effectiveValue)) {
    return {
      ok: false,
      reason: "This selection is too low for the current table.",
    };
  }

  return { ok: true };
};

const canCardStartAnyMove = (card: Card) => {
  const twos = countByValue.value.get("2") ?? 0;

  if (!requiredValue.value) {
    return true;
  }

  if (card.value === "2") {
    return twos >= requiredAmount.value;
  }

  const sameValue = countByValue.value.get(card.value) ?? 0;
  const maxStack = sameValue + twos;

  return maxStack >= requiredAmount.value && beatsTable(card.value);
};

const canExtendSelection = (cards: Card[]) => {
  const parsed = getEffectiveValue(cards);
  if (!parsed.ok || !parsed.effectiveValue) {
    return false;
  }
  const effectiveValue = parsed.effectiveValue;

  if (!beatsTable(effectiveValue)) {
    return false;
  }

  const twos = countByValue.value.get("2") ?? 0;

  if (effectiveValue === "2") {
    return twos >= requiredAmount.value;
  }

  const sameValue = countByValue.value.get(effectiveValue) ?? 0;
  const maxStack = sameValue + twos;

  return maxStack >= requiredAmount.value && cards.length <= maxStack;
};

const isCardCurrentlyInvalid = (card: Card) => {
  if (!isMyTurn.value) {
    return true;
  }

  if (isSelected(card)) {
    return false;
  }

  if (selectedCards.value.length === 0) {
    return !canCardStartAnyMove(card);
  }

  return !canExtendSelection([...selectedCards.value, card]);
};

const hasAnyPlayableMove = computed(() => {
  if (!isMyTurn.value) {
    return false;
  }

  return hand.value.some((card) => canCardStartAnyMove(card));
});

const selectedValidation = computed(() =>
  validateFinalSelection(selectedCards.value),
);
const canSubmitSelection = computed(
  () => isMyTurn.value && selectedCards.value.length > 0,
);
const selectionReadyToPlay = computed(
  () => canSubmitSelection.value && selectedValidation.value.ok,
);
const selectionNeedsMore = computed(
  () => canSubmitSelection.value && !selectedValidation.value.ok,
);
const mustPass = computed(() => isMyTurn.value && !hasAnyPlayableMove.value);
const handDensityClass = computed(() => {
  if (hand.value.length >= 15) {
    return "hand-compact-3";
  }

  if (hand.value.length >= 12) {
    return "hand-compact-2";
  }

  if (hand.value.length >= 9) {
    return "hand-compact-1";
  }

  return "";
});
const actionHint = computed(() => {
  if (!currentRoom.value || currentRoom.value.status !== "playing") {
    return null;
  }

  if (
    isMyTurn.value &&
    selectedCards.value.length > 0 &&
    !selectedValidation.value.ok
  ) {
    return selectedValidation.value.reason ?? "Select a valid set.";
  }

  if (iPassedThisTrick.value) {
    return "You already passed this trick. Wait for the next trick.";
  }

  if (mustPass.value) {
    return "No valid move available. Press Pass to continue.";
  }

  if (isMyTurn.value) {
    return "It is your turn. Play a valid set or pass.";
  }

  return `${turnLabel.value}. Get ready.`;
});

const taxHint = computed(() => {
  if (
    !currentRoom.value ||
    currentRoom.value.status !== "playing" ||
    receivedTaxCardKeys.value.length === 0
  ) {
    return null;
  }

  if (taxRole.value === "president") {
    return `President bonus: you received ${receivedTaxCardKeys.value.length} high card(s) from the last player.`;
  }

  if (taxRole.value === "vice-president") {
    return `Vice-president bonus: you received ${receivedTaxCardKeys.value.length} high card(s) from the vice scum.`;
  }

  if (taxRole.value === "vice-scum") {
    return `Vice-scum penalty: you received ${receivedTaxCardKeys.value.length} low card(s) from the vice president.`;
  }

  if (taxRole.value === "scum") {
    return `Scum penalty: you received ${receivedTaxCardKeys.value.length} low card(s) from the president.`;
  }

  return null;
});

const playInfoTone = computed(() => {
  if (!currentRoom.value || currentRoom.value.status !== "playing") {
    return "idle";
  }

  if (mustPass.value || iPassedThisTrick.value) {
    return "warn";
  }

  if (isMyTurn.value) {
    return "active";
  }

  if (taxHint.value) {
    return "bonus";
  }

  return "idle";
});
const hasPlayInfo = computed(() => Boolean(actionHint.value || taxHint.value));
const recentPassers = ref<string[]>([]);
const tablePlayedByOtherPulse = ref(false);

const turnPulse = ref(false);
watch(isMyTurn, (now, previous) => {
  if (now && !previous) {
    turnPulse.value = true;
    setTimeout(() => {
      turnPulse.value = false;
    }, 1400);
  }
});

watch(
  () => passedThisTrick.value.slice(),
  (next, previous) => {
    const newcomers = next.filter(
      (playerId) => !(previous || []).includes(playerId),
    );

    newcomers.forEach((playerId) => {
      recentPassers.value = [
        ...recentPassers.value.filter((id) => id !== playerId),
        playerId,
      ];
      setTimeout(() => {
        recentPassers.value = recentPassers.value.filter(
          (id) => id !== playerId,
        );
      }, 900);
    });
  },
);

watch(
  () =>
    currentRoom.value?.tableCombo
      ? `${
          currentRoom.value.tableCombo.playedBy
        }:${currentRoom.value.tableCombo.cards
          .map((card) => `${card.suit}${card.value}`)
          .join("|")}`
      : "",
  (signature, previousSignature) => {
    if (
      !signature ||
      signature === previousSignature ||
      !currentRoom.value?.tableCombo?.playedBy
    ) {
      return;
    }

    tablePlayedByOtherPulse.value = true;
    setTimeout(() => {
      tablePlayedByOtherPulse.value = false;
    }, 760);
  },
);

const playSelection = () => {
  if (!roomId.value || !isMyTurn.value) {
    return;
  }

  if (selectedCards.value.length === 0) {
    showToast("Select at least 1 card before playing.", "warning");
    return;
  }

  if (!selectedValidation.value.ok) {
    showToast(selectedValidation.value.reason ?? "That play is not valid.", "warning");
    return;
  }

  playSelected(roomId.value);
};

const pass = () => {
  if (!roomId.value || !isMyTurn.value) {
    return;
  }

  clearSelection();
  passTurn(roomId.value);
};

const playAgain = () => {
  if (!roomId.value) {
    return;
  }

  startGame(roomId.value);
};

const goBackToLobby = () => {
  if (!roomId.value) {
    return;
  }

  returnRoomToLobby(roomId.value);
};

const fillWithBotsToMinimum = () => {
  if (!currentRoom.value || playersStillNeeded.value <= 0) {
    return;
  }

  addBots(currentRoom.value.id, playersStillNeeded.value);
};

const addSingleBot = () => {
  if (!currentRoom.value) {
    return;
  }

  addBots(currentRoom.value.id, 1);
};

const removePlayer = (playerId: string) => {
  if (!currentRoom.value || !isHost.value) {
    return;
  }

  kickFromRoom(currentRoom.value.id, playerId);
};

const registerAndJoin = () => {
  if (!roomId.value) {
    return;
  }

  pendingJoinAfterLogin.value = true;
  register(enteredName.value);
};

const shareUrl = computed(() => {
  if (!currentRoom.value) {
    return "";
  }

  if (!import.meta.client) {
    return `/play/${currentRoom.value.id}`;
  }

  return `${window.location.origin}/play/${currentRoom.value.id}`;
});

const copyButtonLabel = ref("Copy link");
const copyShareUrl = async () => {
  if (!shareUrl.value || !import.meta.client) {
    return;
  }

  try {
    await navigator.clipboard.writeText(shareUrl.value);
    copyButtonLabel.value = "Copied";
  } catch {
    copyButtonLabel.value = "Copy failed";
  }

  setTimeout(() => {
    copyButtonLabel.value = "Copy link";
  }, 1600);
};

const onCardClick = (card: Card) => {
  if (!isMyTurn.value) {
    return;
  }

  if (!isSelected(card) && isCardCurrentlyInvalid(card)) {
    return;
  }

  toggleSelectedCard(card);
};

const cardKey = (card: Card) => `${card.suit}${card.value}`;
const taxTypeForCard = (card: Card) => {
  if (!taxRole.value) {
    return null;
  }

  return receivedTaxCardKeys.value.includes(cardKey(card))
    ? taxRole.value
    : null;
};
</script>

<template>
  <section
    v-if="currentRoom"
    class="room-view fade-in"
    :class="{ 'room-view-playing': currentRoom.status === 'playing' }"
  >
    <section
      v-if="currentRoom.status === 'lobby'"
      class="card players-panel lobby-panel"
    >
      <div class="room-inline-actions">
        <button
          v-if="username && !myId"
          class="btn btn-secondary"
          type="button"
          @click="joinRoom(currentRoom.id)"
        >
          Join room
        </button>
      </div>

      <h2>Lobby</h2>
      <p class="lobby-status" :class="{ ready: playersStillNeeded === 0 }">
        {{ currentRoom.users.length }} / {{ currentRoom.minPlayers }} players.
        {{ lobbyStartMessage }}
        <span v-if="botsInRoom > 0">
          ({{ botsInRoom }} bot{{ botsInRoom > 1 ? "s" : "" }})</span
        >
        <span v-if="!isHost"> Only the host can start.</span>
      </p>

      <div v-if="isHost" class="start-game-row">
        <button
          class="btn btn-primary start-game-btn"
          type="button"
          :disabled="playersStillNeeded > 0"
          @click="startGame(currentRoom.id)"
        >
          Start game
        </button>
      </div>

      <div class="share-row">
        <label for="share-link">Share link</label>
        <div class="share-input-wrap">
          <input id="share-link" :value="shareUrl" readonly type="text" />
          <button class="btn btn-secondary" type="button" @click="copyShareUrl">
            {{ copyButtonLabel }}
          </button>
        </div>
      </div>

      <div v-if="!username" class="join-auth-box">
        <label for="join-username">Choose a username to join</label>
        <div class="share-input-wrap">
          <input
            id="join-username"
            v-model="enteredName"
            maxlength="20"
            placeholder="e.g. Aaron"
            type="text"
            @keyup.enter="registerAndJoin"
          />
          <button
            class="btn btn-primary"
            type="button"
            @click="registerAndJoin"
          >
            Register and join
          </button>
        </div>
      </div>

      <div v-if="isHost" class="bot-actions">
        <button
          class="btn btn-secondary"
          type="button"
          :disabled="playersStillNeeded <= 0"
          @click="fillWithBotsToMinimum"
        >
          Fill to minimum with bots
        </button>
        <button
          class="btn"
          type="button"
          :disabled="currentRoom.users.length >= currentRoom.maxPlayers"
          @click="addSingleBot"
        >
          Add 1 bot
        </button>
      </div>

      <ul class="lobby-player-list">
        <li
          v-for="player in currentRoom.users"
          :key="player.id"
          :class="{ self: player.id === myId }"
        >
          <div>
            <strong>{{ player.username }}</strong>
            <small v-if="player.id === currentRoom.hostId">host</small>
            <small v-if="player.isBot" class="bot-badge">bot</small>
          </div>
          <button
            v-if="isHost && player.id !== currentRoom.hostId"
            class="btn btn-danger"
            type="button"
            @click="removePlayer(player.id)"
          >
            Remove
          </button>
        </li>
      </ul>
    </section>

    <section
      v-if="currentRoom.status === 'finished'"
      class="card finished-panel"
    >
      <div class="finished-hero">
        <p class="eyebrow">Round complete</p>
        <h2>Game finished</h2>
        <p class="muted finished-subtitle">
          The table is closed. Choose what you want to do next.
        </p>
      </div>

      <div class="finished-body">
        <div v-if="isHost" class="room-inline-actions">
          <button class="btn btn-secondary" type="button" @click="goBackToLobby">
            Back to lobby
          </button>
          <button class="btn btn-primary" type="button" @click="playAgain">
            Play again
          </button>
        </div>

        <p v-if="winnerName" class="winner-line">
          Winner: <strong>{{ winnerName }}</strong>
        </p>

        <div
          v-if="finishedRanking.length"
          class="placements finished-placements"
        >
          <h3>Final ranking</h3>
          <ol class="finished-ranking-list">
            <li
              v-for="entry in finishedRanking"
              :key="entry.playerId"
              :class="{
                first: entry.place === 1,
                second: entry.place === 2,
                third: entry.place === 3,
              }"
            >
              <span class="rank-pill">#{{ entry.place }}</span>
              <strong>{{ entry.username }}</strong>
            </li>
          </ol>
        </div>
      </div>
    </section>

    <div v-if="currentRoom.status === 'playing'" class="layout-grid">
      <aside class="card players-panel">
        <h2>Players</h2>
        <p class="muted">{{ turnLabel }}</p>
        <ul>
          <li
            v-for="player in currentRoom.users"
            :key="player.id"
            :class="{
              active: currentRoom.currentTurnId === player.id,
              self: player.id === myId,
              selfturn:
                player.id === myId && currentRoom.currentTurnId === player.id,
              passed: passedThisTrick.includes(player.id),
              'just-passed': recentPassers.includes(player.id),
            }"
          >
            <div>
              <strong>{{ player.username }}</strong>
              <small v-if="player.id === currentRoom.hostId">host</small>
              <small v-if="player.isBot" class="bot-badge">bot</small>
              <small
                v-if="passedThisTrick.includes(player.id)"
                class="passed-badge"
                :class="{ flash: recentPassers.includes(player.id) }"
              >
                passed
              </small>
            </div>
            <span>{{ player.cardsLeft }} cards</span>
          </li>
        </ul>

        <div v-if="currentRoom.placements.length" class="placements">
          <h3>Ranking</h3>
          <ol>
            <li v-for="playerId in currentRoom.placements" :key="playerId">
              {{
                currentRoom.users.find((entry) => entry.id === playerId)
                  ?.username || playerId
              }}
            </li>
          </ol>
        </div>
      </aside>

      <section class="card board-panel play-panel">
        <div
          v-if="hasPlayInfo"
          class="play-info"
          :class="{
            pulse: turnPulse && isMyTurn,
            'tone-active': playInfoTone === 'active',
            'tone-warn': playInfoTone === 'warn',
            'tone-bonus': playInfoTone === 'bonus',
            'tone-idle': playInfoTone === 'idle',
          }"
        >
          <p v-if="actionHint">{{ actionHint }}</p>
          <p v-if="taxHint" class="play-info-tax">{{ taxHint }}</p>
        </div>

        <h2>Table</h2>
        <p class="muted">
          Play at least {{ requiredAmount }} card(s) and match or beat the
          table.
        </p>

        <TransitionGroup
          tag="div"
          name="table-card"
          class="table-cards"
          :class="{ 'table-played-other': tablePlayedByOtherPulse }"
        >
          <PlayingCard
            v-for="(card, index) in tableCards"
            :key="`${card.suit}${card.value}`"
            :card="card"
            small
            :style="{ '--table-stagger': `${index * 120}ms` }"
          />
        </TransitionGroup>
        <p v-if="tableCards.length === 0" class="muted table-empty">
          No cards on the table yet.
        </p>

        <div class="turn-actions" v-if="currentRoom.status === 'playing'">
          <button
            class="btn btn-primary play-selection-btn"
            :class="{
              'state-ready': selectionReadyToPlay,
              'state-pending': selectionNeedsMore,
            }"
            :disabled="!canSubmitSelection"
            type="button"
            @click="playSelection"
          >
            Play selection ({{ selectedCards.length }})
          </button>
          <button class="btn" :disabled="!isMyTurn" type="button" @click="pass">
            {{ mustPass ? "No move: pass" : "Pass turn" }}
          </button>
          <p v-if="mustPass" class="turn-actions-note">
            No valid move available.
          </p>
        </div>

        <div class="hand-section">
          <h2>Your hand</h2>
          <p class="muted">Unavailable cards are dimmed.</p>
          <div class="hand" :class="handDensityClass">
            <PlayingCard
              v-for="card in hand"
              :key="`${card.suit}${card.value}`"
              :card="card"
              :selected="isSelected(card)"
              :disabled="isCardCurrentlyInvalid(card)"
              :tax-type="taxTypeForCard(card)"
              @click="onCardClick(card)"
            />
          </div>
        </div>
      </section>
    </div>
  </section>

  <section v-else class="card fallback">
    <p>Loading room...</p>
    <NuxtLink class="btn btn-primary" to="/play">Back to lobby</NuxtLink>
  </section>

  <ToastStack />
</template>

<style scoped>
.room-view {
  display: grid;
  gap: 1rem;
}

.muted {
  color: var(--ink-soft);
  margin: 0;
}

.room-inline-actions {
  display: flex;
  gap: 0.55rem;
  flex-wrap: wrap;
}

.start-game-row {
  display: flex;
}

.start-game-btn {
  width: 100%;
  min-height: 2.9rem;
  font-size: 1.02rem;
  font-weight: 800;
  box-shadow: 0 6px 0 #126637;
}

.lobby-status {
  margin: 0;
  padding: 0.72rem 0.9rem;
  border-radius: 13px;
  border: 2px solid #dc9a22;
  background: #fff1c5;
  color: #7c5307;
  font-weight: 800;
}

.lobby-status.ready {
  border-color: #1f9752;
  background: #e4ffdc;
  color: #1b653d;
}

.bot-actions {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.lobby-panel {
  display: grid;
  gap: 0.85rem;
  padding: 1rem;
}

.share-row,
.join-auth-box {
  display: grid;
  gap: 0.45rem;
}

.join-auth-box label,
.share-row label {
  font-weight: 800;
  color: var(--ink-soft);
}

.share-input-wrap {
  display: flex;
  gap: 0.5rem;
  flex-wrap: wrap;
}

.share-input-wrap input {
  flex: 1;
  min-width: 240px;
  border: 2px solid var(--stroke);
  border-radius: 12px;
  padding: 0.62rem 0.74rem;
  font-size: 0.94rem;
  color: var(--ink);
  background: #fffdf4;
  font-family: "Geist", sans-serif;
}

.lobby-player-list {
  margin: 0;
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.5rem;
}

.lobby-player-list li {
  border: 2px solid var(--stroke);
  border-radius: 13px;
  padding: 0.55rem 0.7rem;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #fffef6;
}

.lobby-player-list li.self {
  border-style: dashed;
  background: #efffe7;
}

@keyframes turnPulse {
  0% {
    transform: scale(1);
  }

  45% {
    transform: scale(1.015);
  }

  100% {
    transform: scale(1);
  }
}

.layout-grid {
  display: grid;
  grid-template-columns: 330px minmax(0, 1fr);
  gap: 1rem;
}

.room-view-playing .layout-grid {
  align-items: start;
}

.play-panel {
  display: grid;
  gap: 0.8rem;
}

.play-info {
  margin: 0;
  padding: 0.74rem 0.92rem;
  border-radius: 12px;
  border: 2px solid #2f6c47;
  color: #21583a;
  background: #eefee6;
  font-weight: 700;
}

.play-info.pulse {
  animation: turnPulse 620ms ease;
}

.play-info.tone-active {
  border-color: #178747;
  background: linear-gradient(90deg, #c7f8c2, #e8ffd4);
  color: #134e31;
  box-shadow: 0 6px 12px rgba(23, 135, 71, 0.16);
}

.play-info.tone-warn {
  border-color: #d19b26;
  background: #fff2cb;
  color: #7b540a;
}

.play-info.tone-bonus {
  border-color: #1f9651;
  background: #e9ffe4;
  color: #1f5f3c;
}

.play-info.tone-idle {
  border-color: #2f6c47;
  background: rgba(247, 249, 244, 0.85);
  color: #2f6c47;
  font-weight: 600;
}

.play-info-tax {
  margin-top: 0.35rem;
  font-size: 0.92rem;
  font-weight: 600;
}

.finished-panel {
  overflow: hidden;
  padding: 0;
}

.eyebrow {
  margin: 0;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: #214f35;
  font-family: "Geist", sans-serif;
  font-size: 0.72rem;
}

.finished-hero {
  padding: 1.1rem 1.2rem 0.95rem;
  background: radial-gradient(
      600px 160px at 0% 0%,
      rgba(28, 160, 78, 0.24),
      transparent
    ),
    radial-gradient(
      400px 140px at 100% 0%,
      rgba(246, 203, 71, 0.24),
      transparent
    ),
    var(--bg-elev);
  border-bottom: 2px solid rgba(47, 108, 71, 0.2);
  display: grid;
  gap: 0.4rem;
}

.finished-hero h2 {
  font-size: 2rem;
  color: #11492b;
}

.finished-subtitle {
  font-size: 0.96rem;
}

.finished-body {
  padding: 1rem 1.2rem 1.2rem;
  display: grid;
  gap: 0.85rem;
}

.winner-line {
  margin: 0;
  padding: 0.75rem 0.9rem;
  border-radius: 12px;
  border: 2px solid #1f9651;
  background: #e8ffe0;
  color: #1f5f3c;
  font-weight: 800;
}

.finished-placements {
  margin-top: 0.1rem;
}

.finished-ranking-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.45rem;
}

.finished-ranking-list li {
  border: 2px solid var(--stroke);
  border-radius: 12px;
  padding: 0.58rem 0.68rem;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  background: #fffef6;
}

.rank-pill {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 2.1rem;
  padding: 0.1rem 0.45rem;
  border-radius: 999px;
  border: 2px solid var(--stroke);
  background: #e8ffe4;
  color: #1f5e3b;
  font-size: 0.8rem;
  font-weight: 800;
}

.finished-ranking-list li.first {
  border-color: #da9724;
  background: #fff3cf;
}

.finished-ranking-list li.first .rank-pill {
  border-color: #da9724;
  background: #ffe791;
  color: #805807;
}

.finished-ranking-list li.second {
  border-color: #32925a;
  background: #f1ffeb;
}

.finished-ranking-list li.third {
  border-color: #66a680;
  background: #f8fff4;
}

.players-panel,
.board-panel,
.fallback {
  padding: 1rem;
}

.players-panel {
  background: linear-gradient(
      160deg,
      rgba(223, 255, 215, 0.62),
      rgba(255, 255, 255, 0.68)
    ),
    var(--bg-elev);
}

.players-panel h2,
.board-panel h2 {
  font-size: 1.52rem;
  color: #11472a;
}

.players-panel ul {
  padding: 0;
  list-style: none;
  display: grid;
  gap: 0.45rem;
}

.players-panel li {
  border: 2px solid var(--stroke);
  border-radius: 12px;
  padding: 0.56rem 0.68rem;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #fffeef;
}

.players-panel li.active {
  border-color: #1b9650;
  background: #e9ffe3;
}

.players-panel li.self {
  border-style: dashed;
}

.players-panel li.selfturn {
  border-color: #d19b26;
  background: #fff4cf;
}

.players-panel li.passed {
  opacity: 0.62;
  background: #faf6e7;
}

.players-panel li.just-passed {
  animation: passPop 520ms ease;
}

.players-panel small {
  margin-left: 0.34rem;
  color: #1f6b43;
  font-weight: 700;
}

.players-panel .passed-badge {
  color: #875c07;
  background: #ffe08e;
  border: 1px solid #d2991d;
  border-radius: 999px;
  padding: 0.08rem 0.4rem;
  font-size: 0.7rem;
}

.players-panel .passed-badge.flash {
  animation: passBadgeFlash 700ms ease;
}

.players-panel .bot-badge {
  color: #174e31;
  background: #d8ffd0;
  border: 1px solid #2a8e57;
  border-radius: 999px;
  padding: 0.08rem 0.4rem;
  font-size: 0.7rem;
}

.placements {
  margin-top: 0.9rem;
}

.board-panel {
  background: radial-gradient(
      150% 180% at 0% 0%,
      rgba(30, 156, 78, 0.18),
      transparent
    ),
    var(--bg-elev);
}

.table-cards {
  min-height: 126px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.42rem;
}

.table-cards.table-played-other {
  animation: tablePulse 900ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.table-empty {
  margin-top: 0.25rem;
}

.table-card-enter-active {
  transition: transform 620ms cubic-bezier(0.2, 0.85, 0.2, 1),
    opacity 480ms ease;
  transition-delay: var(--table-stagger, 0ms);
}

.table-card-enter-from {
  opacity: 0;
  transform: translateY(-22px) rotate(-9deg) scale(0.88);
}

.table-card-move {
  transition: transform 420ms cubic-bezier(0.2, 0.8, 0.2, 1);
}

.turn-actions {
  margin-top: 0.8rem;
  display: flex;
  gap: 0.48rem;
  flex-wrap: wrap;
  align-items: center;
}

.play-selection-btn.state-ready {
  --btn-shadow: #0f6537;
  background: linear-gradient(180deg, #30cc71, #16934d);
  border-color: #14673a;
}

.play-selection-btn.state-pending {
  --btn-shadow: #96690f;
  background: linear-gradient(180deg, #ffe07e, #f3bc39);
  border-color: #a26b12;
  color: #5d3c05;
}

.turn-actions-note {
  margin: 0;
  font-size: 0.9rem;
  color: #7b540a;
  font-weight: 700;
}

.hand-section {
  margin-top: 0.35rem;
  padding-top: 0.8rem;
  border-top: 2px dashed rgba(47, 108, 71, 0.3);
  display: grid;
  gap: 0.45rem;
}

.hand {
  display: flex;
  flex-wrap: wrap;
  gap: 0.42rem 0.32rem;
  padding: 0.95rem 0.15rem 0.15rem;
}

.hand :deep(.playing-card) {
  flex: 0 0 auto;
}

.hand.hand-compact-1 :deep(.playing-card) {
  width: 78px;
  height: 110px;
}

.hand.hand-compact-2 :deep(.playing-card) {
  width: 72px;
  height: 102px;
}

.hand.hand-compact-3 :deep(.playing-card) {
  width: 66px;
  height: 94px;
}

@keyframes tablePulse {
  0% {
    transform: scale(1);
  }

  40% {
    transform: scale(1.01);
  }

  100% {
    transform: scale(1);
  }
}

@keyframes passPop {
  0% {
    transform: scale(1);
  }

  45% {
    transform: scale(1.015);
  }

  100% {
    transform: scale(1);
  }
}

@keyframes passBadgeFlash {
  0% {
    transform: scale(1);
    background: #ffe08e;
  }

  40% {
    transform: scale(1.08);
    background: #ffd367;
  }

  100% {
    transform: scale(1);
    background: #ffe08e;
  }
}

.fallback {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  flex-wrap: wrap;
}

@media (max-width: 980px) {
  .layout-grid {
    grid-template-columns: 1fr;
  }

  .play-panel {
    order: 1;
  }

  .players-panel {
    order: 2;
  }

  .room-view-playing .layout-grid > .players-panel {
    max-height: min(30dvh, 320px);
    overflow-y: auto;
    overscroll-behavior: contain;
  }

  .hand {
    gap: 0.35rem 0.26rem;
    padding-top: 0.75rem;
  }

  .room-inline-actions .btn {
    padding: 0.4rem 0.66rem;
    font-size: 0.8rem;
  }
}
</style>
