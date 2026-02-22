import { nanoid } from 'nanoid'
import type { Card, CardSuit, CardValue, LobbyRoomSummary, PlayedCombo, RoomPublic, TaxNotice, UserPublic } from '~~/shared/types/game'

const SUITS: CardSuit[] = ['♠', '♣', '♦', '♥']
const VALUES: CardValue[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']

const ROOM_NAME_PARTS = [
  'Washington', 'Adams', 'Jefferson', 'Lincoln', 'Roosevelt', 'Kennedy', 'Reagan', 'Obama', 'Biden', 'Grant', 'Madison', 'Monroe', 'Nixon',
]

const CARD_STRENGTH: Record<CardValue, number> = {
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
  '10': 10,
  J: 11,
  Q: 12,
  K: 13,
  A: 14,
  '2': 15,
}

type UserState = {
  id: string
  username: string
  isBot: boolean
  hand: Card[]
  roomId: string | null
  finishedAt: number | null
}

type RoomState = {
  id: string
  name: string
  hostId: string
  userIds: string[]
  status: 'lobby' | 'playing' | 'finished'
  minPlayers: number
  maxPlayers: number
  currentTurnId: string | null
  tableCombo: PlayedCombo | null
  passedThisTrick: string[]
  passStreak: number
  placements: string[]
  previousPlacements: string[]
}

type PlayValidation = {
  ok: boolean
  message?: string
  effectiveValue?: CardValue
}

const users = new Map<string, UserState>()
const rooms = new Map<string, RoomState>()
let botCounter = 1

const sortCards = (cards: Card[]) => {
  cards.sort((a, b) => {
    if (CARD_STRENGTH[a.value] === CARD_STRENGTH[b.value]) {
      return a.suit.localeCompare(b.suit)
    }

    return CARD_STRENGTH[a.value] - CARD_STRENGTH[b.value]
  })
}

const createDeck = (): Card[] => {
  const cards = SUITS.flatMap((suit) => VALUES.map((value) => ({ suit, value })))

  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    const temp = cards[i]
    const target = cards[j]
    if (!temp || !target) {
      continue
    }

    cards[i] = target
    cards[j] = temp
  }

  return cards
}

const splitDeck = (deck: Card[], amount: number): Card[][] => {
  const result: Card[][] = Array.from({ length: amount }, () => [])

  for (let index = 0; index < deck.length; index += 1) {
    const hand = result[index % amount]
    const card = deck[index]
    if (!hand || !card) {
      continue
    }

    hand.push(card)
  }

  result.forEach(sortCards)
  return result
}

const takeBestCards = (cards: Card[], amount: number): Card[] => {
  const sorted = [...cards].sort((a, b) => CARD_STRENGTH[b.value] - CARD_STRENGTH[a.value])
  const selection = sorted.slice(0, amount)

  selection.forEach((pickedCard) => {
    const index = cards.findIndex((card) => card.suit === pickedCard.suit && card.value === pickedCard.value)
    if (index >= 0) {
      cards.splice(index, 1)
    }
  })

  return selection
}

const takeWorstCards = (cards: Card[], amount: number): Card[] => {
  const sorted = [...cards].sort((a, b) => CARD_STRENGTH[a.value] - CARD_STRENGTH[b.value])
  const selection = sorted.slice(0, amount)

  selection.forEach((pickedCard) => {
    const index = cards.findIndex((card) => card.suit === pickedCard.suit && card.value === pickedCard.value)
    if (index >= 0) {
      cards.splice(index, 1)
    }
  })

  return selection
}

const cleanUsername = (raw: string): string => {
  const stripped = raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 20)
  return stripped
}

const randomRoomName = (): string => {
  const part = ROOM_NAME_PARTS[Math.floor(Math.random() * ROOM_NAME_PARTS.length)]
  return `${part}-${nanoid(4).toUpperCase()}`
}

const isUsernameAvailable = (username: string, exceptId?: string) => {
  for (const entry of users.values()) {
    if (entry.id === exceptId) {
      continue
    }

    if (entry.username.toLowerCase() === username.toLowerCase()) {
      return false
    }
  }

  return true
}

const getRoomByUser = (userId: string) => {
  const user = users.get(userId)
  if (!user?.roomId) {
    return null
  }

  return rooms.get(user.roomId) ?? null
}

const toPublicRoom = (room: RoomState): RoomPublic => {
  const usersInRoom: UserPublic[] = room.userIds
    .map((id) => users.get(id))
    .filter((entry): entry is UserState => Boolean(entry))
    .map((entry) => ({
      id: entry.id,
      username: entry.username,
      isBot: entry.isBot,
      cardsLeft: entry.hand.length,
      finishedAt: entry.finishedAt,
    }))

  return {
    id: room.id,
    name: room.name,
    status: room.status,
    hostId: room.hostId,
    users: usersInRoom,
    minPlayers: room.minPlayers,
    maxPlayers: room.maxPlayers,
    currentTurnId: room.currentTurnId,
    tableCombo: room.tableCombo,
    passedThisTrick: [...room.passedThisTrick],
    placements: [...room.placements],
  }
}

const lobbySummary = (): LobbyRoomSummary[] => {
  return [...rooms.values()].map((room) => ({
    id: room.id,
    name: room.name,
    status: room.status,
    amount: room.userIds.length,
    maxPlayers: room.maxPlayers,
  }))
}

const registerUser = (socketId: string, rawName: string) => {
  const username = cleanUsername(rawName)

  if (!username) {
    return { ok: false, message: 'Enter a valid name.' }
  }

  if (!isUsernameAvailable(username, socketId)) {
    return { ok: false, message: 'This name is already in use.' }
  }

  const current = users.get(socketId)
  users.set(socketId, {
    id: socketId,
    username,
    isBot: false,
    hand: current?.hand ?? [],
    roomId: current?.roomId ?? null,
    finishedAt: current?.finishedAt ?? null,
  })

  return { ok: true, username }
}

const createRoom = (socketId: string) => {
  const user = users.get(socketId)
  if (!user?.username) {
    return { ok: false, message: 'Sign in with a username first.' }
  }

  const existing = getRoomByUser(socketId)
  if (existing) {
    return { ok: true, room: existing }
  }

  let name = randomRoomName()
  while ([...rooms.values()].some((room) => room.name === name)) {
    name = randomRoomName()
  }

  const id = nanoid(8)
  const room: RoomState = {
    id,
    name,
    hostId: socketId,
    userIds: [socketId],
    status: 'lobby',
    minPlayers: 3,
    maxPlayers: 8,
    currentTurnId: null,
    tableCombo: null,
    passedThisTrick: [],
    passStreak: 0,
    placements: [],
    previousPlacements: [],
  }

  user.roomId = id
  rooms.set(id, room)

  return { ok: true, room }
}

const joinRoom = (socketId: string, roomId: string) => {
  const user = users.get(socketId)
  const room = rooms.get(roomId)

  if (!user?.username) {
    return { ok: false, message: 'Sign in with a username first.' }
  }

  if (!room) {
    return { ok: false, message: 'Room not found.' }
  }

  if (room.userIds.includes(socketId)) {
    return { ok: true, room }
  }

  if (room.status !== 'lobby') {
    return { ok: false, message: 'This room has already started.' }
  }

  if (room.userIds.length >= room.maxPlayers) {
    return { ok: false, message: 'Room is full.' }
  }

  const currentRoom = getRoomByUser(socketId)
  if (currentRoom) {
    leaveRoom(socketId)
  }

  room.userIds.push(socketId)
  user.roomId = room.id

  return { ok: true, room }
}

const leaveRoom = (socketId: string) => {
  const user = users.get(socketId)
  if (!user?.roomId) {
    return null
  }

  const room = rooms.get(user.roomId)
  user.roomId = null
  user.hand = []
  user.finishedAt = null

  if (!room) {
    return null
  }

  room.userIds = room.userIds.filter((id) => id !== socketId)
  room.passedThisTrick = room.passedThisTrick.filter((id) => id !== socketId)
  room.placements = room.placements.filter((id) => id !== socketId)
  room.previousPlacements = room.previousPlacements.filter((id) => id !== socketId)

  if (room.userIds.length === 0) {
    rooms.delete(room.id)
    return room.id
  }

  const hasHumanPlayer = room.userIds.some((id) => !users.get(id)?.isBot)
  if (!hasHumanPlayer) {
    room.userIds.forEach((id) => {
      users.delete(id)
    })
    rooms.delete(room.id)
    return room.id
  }

  if (room.hostId === socketId) {
    const nextHostId = room.userIds[0]
    if (nextHostId) {
      room.hostId = nextHostId
    }
  }

  if (room.currentTurnId === socketId) {
    room.currentTurnId = room.userIds.find((id) => !room.placements.includes(id)) ?? null
  }

  if (room.status !== 'lobby' && room.userIds.length < room.minPlayers) {
    room.status = 'finished'
  }

  return room.id
}

const getActiveUserIds = (room: RoomState) => room.userIds.filter((id) => !room.placements.includes(id))

const getEligibleUserIds = (room: RoomState) => {
  const active = getActiveUserIds(room)
  if (!room.tableCombo) {
    return active
  }

  return active.filter((id) => !room.passedThisTrick.includes(id))
}

const isBotUser = (userId: string) => {
  return users.get(userId)?.isBot === true
}

const finalizeIfOnlyBotsRemain = (room: RoomState) => {
  const active = getActiveUserIds(room)
  if (active.length === 0 || !active.every((id) => isBotUser(id))) {
    return false
  }

  const rankedBots = [...active].sort((a, b) => {
    const cardsDiff = (users.get(a)?.hand.length ?? 99) - (users.get(b)?.hand.length ?? 99)
    if (cardsDiff !== 0) {
      return cardsDiff
    }

    // Tie-break: bots later in turn order rank ahead of earlier ones.
    return room.userIds.indexOf(b) - room.userIds.indexOf(a)
  })

  rankedBots.forEach((botId) => {
    if (room.placements.includes(botId)) {
      return
    }

    room.placements.push(botId)
    const botUser = users.get(botId)
    if (botUser) {
      botUser.finishedAt = room.placements.length
    }
  })

  room.status = 'finished'
  room.currentTurnId = null
  room.previousPlacements = [...room.placements]
  return true
}

const setNextTurn = (room: RoomState, fromId?: string | null) => {
  const eligible = new Set(getEligibleUserIds(room))
  if (eligible.size === 0) {
    room.currentTurnId = null
    return
  }

  const orderedIds = room.userIds
  const startFrom = fromId ?? room.currentTurnId
  const startIndex = startFrom ? orderedIds.indexOf(startFrom) : -1

  if (startIndex === -1) {
    room.currentTurnId = orderedIds.find((id) => eligible.has(id)) ?? null
    return
  }

  for (let step = 1; step <= orderedIds.length; step += 1) {
    const candidate = orderedIds[(startIndex + step) % orderedIds.length]
    if (!candidate) {
      continue
    }

    if (eligible.has(candidate)) {
      room.currentTurnId = candidate
      return
    }
  }

  room.currentTurnId = null
}

const parseEffectiveValue = (cards: Card[]): PlayValidation => {
  if (cards.length === 0) {
    return { ok: false, message: 'You must play at least 1 card.' }
  }

  const nonTwos = cards.filter((card) => card.value !== '2')

  if (nonTwos.length === 0) {
    return { ok: true, effectiveValue: '2' }
  }

  const [firstNonTwo] = nonTwos
  if (!firstNonTwo) {
    return { ok: false, message: 'You must play at least 1 non-2 card.' }
  }

  const baseline = firstNonTwo.value
  const mixed = nonTwos.some((card) => card.value !== baseline)

  if (mixed) {
    return { ok: false, message: 'You can only play cards with the same value together.' }
  }

  return { ok: true, effectiveValue: baseline }
}

const validatePlay = (room: RoomState, cards: Card[]) => {
  const parsed = parseEffectiveValue(cards)
  if (!parsed.ok || !parsed.effectiveValue) {
    return parsed
  }

  const table = room.tableCombo
  if (!table) {
    return { ok: true, effectiveValue: parsed.effectiveValue }
  }

  if (cards.length < table.amount) {
    return { ok: false, message: `You must play at least ${table.amount} cards.` }
  }

  if (parsed.effectiveValue === '2') {
    return { ok: true, effectiveValue: parsed.effectiveValue }
  }

  if (table.effectiveValue === '2') {
    return { ok: true, effectiveValue: parsed.effectiveValue }
  }

  if (CARD_STRENGTH[parsed.effectiveValue] < CARD_STRENGTH[table.effectiveValue]) {
    return { ok: false, message: 'Your cards are too low for the current table.' }
  }

  return { ok: true, effectiveValue: parsed.effectiveValue }
}

const chooseBotCards = (room: RoomState, hand: Card[]): Card[] => {
  const requiredAmount = room.tableCombo?.amount ?? 1
  const requiredValue = room.tableCombo?.effectiveValue ?? null
  const twos = hand.filter((card) => card.value === '2')
  const nonTwos = hand.filter((card) => card.value !== '2')

  const grouped = new Map<CardValue, Card[]>()
  nonTwos.forEach((card) => {
    const existing = grouped.get(card.value) ?? []
    existing.push(card)
    grouped.set(card.value, existing)
  })

  const beatsRequirement = (value: CardValue) => {
    if (!requiredValue) {
      return true
    }

    if (value === '2') {
      return true
    }

    if (requiredValue === '2') {
      return true
    }

    return CARD_STRENGTH[value] >= CARD_STRENGTH[requiredValue]
  }

  const candidateValues = [...grouped.keys()].sort((a, b) => CARD_STRENGTH[a] - CARD_STRENGTH[b])
  for (const value of candidateValues) {
    if (!beatsRequirement(value)) {
      continue
    }

    const sameValueCards = grouped.get(value) ?? []
    const maxCards = sameValueCards.length + twos.length
    if (maxCards < requiredAmount) {
      continue
    }

    const chosen: Card[] = [...sameValueCards.slice(0, requiredAmount)]
    if (chosen.length < requiredAmount) {
      chosen.push(...twos.slice(0, requiredAmount - chosen.length))
    }

    return chosen
  }

  if (twos.length >= requiredAmount && beatsRequirement('2')) {
    return twos.slice(0, requiredAmount)
  }

  return []
}

const startGame = (roomId: string, bySocketId: string) => {
  const room = rooms.get(roomId)
  if (!room) {
    return { ok: false, message: 'Room not found.' }
  }

  if (room.hostId !== bySocketId) {
    return { ok: false, message: 'Only the host can start the game.' }
  }

  if (room.userIds.length < room.minPlayers || room.userIds.length > room.maxPlayers) {
    return { ok: false, message: `You need ${room.minPlayers}-${room.maxPlayers} players.` }
  }

  const deck = createDeck()
  const split = splitDeck(deck, room.userIds.length)
  const taxNotices: Record<string, TaxNotice> = {}

  room.tableCombo = null
  room.passedThisTrick = []
  room.status = 'playing'
  room.passStreak = 0
  room.placements = []
  room.currentTurnId = room.userIds[0] ?? null

  room.userIds.forEach((id, index) => {
    const user = users.get(id)
    if (!user) {
      return
    }

    user.hand = split[index] ?? []
    user.finishedAt = null
    taxNotices[id] = {
      role: null,
      received: [],
      given: [],
    }
  })

  const canApplyTax =
    room.previousPlacements.length === room.userIds.length
    && room.previousPlacements.every((id) => room.userIds.includes(id))
    && room.userIds.length >= 3

  if (canApplyTax) {
    const presidentId = room.previousPlacements[0]
    const scumId = room.previousPlacements[room.previousPlacements.length - 1]
    if (presidentId && scumId) {
      const president = users.get(presidentId)
      const scum = users.get(scumId)

      if (president && scum && president.id !== scum.id) {
        const scumBestTwo = takeBestCards(scum.hand, 2)
        const presidentWorstTwo = takeWorstCards(president.hand, 2)

        president.hand.push(...scumBestTwo)
        scum.hand.push(...presidentWorstTwo)

        sortCards(president.hand)
        sortCards(scum.hand)

        taxNotices[president.id] = {
          role: 'president',
          received: scumBestTwo,
          given: presidentWorstTwo,
        }

        taxNotices[scum.id] = {
          role: 'scum',
          received: presidentWorstTwo,
          given: scumBestTwo,
        }
      }
    }

    if (room.userIds.length >= 4) {
      const vicePresidentId = room.previousPlacements[1]
      const viceScumId = room.previousPlacements[room.previousPlacements.length - 2]
      if (vicePresidentId && viceScumId) {
        const vicePresident = users.get(vicePresidentId)
        const viceScum = users.get(viceScumId)

        if (vicePresident && viceScum && vicePresident.id !== viceScum.id) {
          const viceScumBestOne = takeBestCards(viceScum.hand, 1)
          const vicePresidentWorstOne = takeWorstCards(vicePresident.hand, 1)

          vicePresident.hand.push(...viceScumBestOne)
          viceScum.hand.push(...vicePresidentWorstOne)

          sortCards(vicePresident.hand)
          sortCards(viceScum.hand)

          taxNotices[vicePresident.id] = {
            role: 'vice-president',
            received: viceScumBestOne,
            given: vicePresidentWorstOne,
          }

          taxNotices[viceScum.id] = {
            role: 'vice-scum',
            received: vicePresidentWorstOne,
            given: viceScumBestOne,
          }
        }
      }
    }
  }

  return { ok: true, room, taxNotices }
}

const returnRoomToLobby = (roomId: string, bySocketId: string) => {
  const room = rooms.get(roomId)
  if (!room) {
    return { ok: false, message: 'Room not found.' }
  }

  if (room.hostId !== bySocketId) {
    return { ok: false, message: 'Only the host can send everyone back to the lobby.' }
  }

  room.status = 'lobby'
  room.currentTurnId = null
  room.tableCombo = null
  room.passedThisTrick = []
  room.passStreak = 0
  room.placements = []

  room.userIds.forEach((id) => {
    const user = users.get(id)
    if (!user) {
      return
    }

    user.hand = []
    user.finishedAt = null
  })

  return { ok: true, room }
}

const addBotsToRoom = (roomId: string, bySocketId: string, requestedAmount: number) => {
  const room = rooms.get(roomId)
  if (!room) {
    return { ok: false, message: 'Room not found.' }
  }

  if (room.hostId !== bySocketId) {
    return { ok: false, message: 'Only the host can add bots.' }
  }

  if (room.status !== 'lobby') {
    return { ok: false, message: 'Bots can only be added in the lobby.' }
  }

  const amount = Math.max(0, Math.floor(requestedAmount))
  if (amount === 0) {
    return { ok: false, message: 'Bot count must be at least 1.' }
  }

  const capacity = room.maxPlayers - room.userIds.length
  const toAdd = Math.min(amount, capacity)
  if (toAdd <= 0) {
    return { ok: false, message: 'Room is full.' }
  }

  let added = 0
  for (let i = 0; i < toAdd; i += 1) {
    const botId = `bot_${nanoid(8)}`
    const botName = `CPU-${botCounter}`
    botCounter += 1

    users.set(botId, {
      id: botId,
      username: botName,
      isBot: true,
      hand: [],
      roomId: room.id,
      finishedAt: null,
    })

    room.userIds.push(botId)
    added += 1
  }

  return { ok: true, added }
}

const removePlayerFromRoom = (roomId: string, bySocketId: string, targetUserId: string) => {
  const room = rooms.get(roomId)
  if (!room) {
    return { ok: false, message: 'Room not found.' }
  }

  if (room.hostId !== bySocketId) {
    return { ok: false, message: 'Only the host can remove players.' }
  }

  if (room.status !== 'lobby') {
    return { ok: false, message: 'You can only remove players in the lobby.' }
  }

  if (!room.userIds.includes(targetUserId)) {
    return { ok: false, message: 'Player is not in this room.' }
  }

  if (targetUserId === room.hostId) {
    return { ok: false, message: 'The host cannot be removed.' }
  }

  const target = users.get(targetUserId)
  if (!target) {
    return { ok: false, message: 'Player not found.' }
  }

  leaveRoom(targetUserId)
  if (target.isBot) {
    users.delete(targetUserId)
  }

  return { ok: true, removedUserId: targetUserId, removedUsername: target.username, wasBot: target.isBot }
}

const playTurn = (socketId: string, roomId: string, cards: Card[]) => {
  const room = rooms.get(roomId)
  const player = users.get(socketId)

  if (!room || !player) {
    return { ok: false, message: 'Room or player not found.' }
  }

  if (room.status !== 'playing') {
    return { ok: false, message: 'Game is not active.' }
  }

  if (room.currentTurnId !== socketId) {
    return { ok: false, message: 'It is not your turn.' }
  }

  if (room.tableCombo && room.passedThisTrick.includes(socketId)) {
    return { ok: false, message: 'You already passed this trick and must wait for the next one.' }
  }

  if (cards.length === 0) {
    if (!room.tableCombo) {
      return { ok: false, message: 'You cannot pass when the table is empty.' }
    }

    if (!room.passedThisTrick.includes(socketId)) {
      room.passedThisTrick.push(socketId)
    }

    room.passStreak += 1

    const eligibleAfterPass = getEligibleUserIds(room)
    if (room.tableCombo && eligibleAfterPass.length <= 1) {
      const fallbackStarter = getActiveUserIds(room)[0] ?? null
      const starter = eligibleAfterPass[0] ?? fallbackStarter
      room.tableCombo = null
      room.passedThisTrick = []
      room.passStreak = 0
      room.currentTurnId = starter
      return { ok: true, message: 'New trick: table has been cleared.', room, cleared: true }
    }

    if (finalizeIfOnlyBotsRemain(room)) {
      return { ok: true, room, message: 'Round finished: only bots remained.' }
    }

    setNextTurn(room, socketId)
    return { ok: true, message: `${player.username} passes.`, room }
  }

  const handCopy = [...player.hand]

  for (const card of cards) {
    const index = handCopy.findIndex((candidate) => candidate.suit === card.suit && candidate.value === card.value)

    if (index === -1) {
      return { ok: false, message: 'You tried to play a card you do not have.' }
    }

    handCopy.splice(index, 1)
  }

  const validation = validatePlay(room, cards)

  if (!validation.ok || !validation.effectiveValue) {
    return validation
  }

  player.hand = handCopy
  sortCards(player.hand)

  room.tableCombo = {
    cards,
    amount: cards.length,
    effectiveValue: validation.effectiveValue,
    playedBy: socketId,
  }

  room.passStreak = 0

  if (player.hand.length === 0 && !room.placements.includes(socketId)) {
    room.placements.push(socketId)
    player.finishedAt = room.placements.length
    room.passedThisTrick = room.passedThisTrick.filter((id) => id !== socketId)
  }

  if (finalizeIfOnlyBotsRemain(room)) {
    return { ok: true, room, message: 'Round finished: only bots remained.' }
  }

  const active = getActiveUserIds(room)
  if (active.length === 1) {
    const loser = active[0]
    if (loser && !room.placements.includes(loser)) {
      room.placements.push(loser)
      const loserUser = users.get(loser)
      if (loserUser) {
        loserUser.finishedAt = room.placements.length
      }
    }

    room.status = 'finished'
    room.currentTurnId = null
    room.previousPlacements = [...room.placements]
    return { ok: true, room, message: 'Round finished.' }
  }

  setNextTurn(room, socketId)
  return { ok: true, room, message: `${player.username} played ${cards.length} card(s).` }
}

const getBotMove = (roomId: string, botId: string): Card[] => {
  const room = rooms.get(roomId)
  const bot = users.get(botId)

  if (!room || !bot || !bot.isBot) {
    return []
  }

  return chooseBotCards(room, bot.hand)
}

const getPresence = () => {
  return [...users.values()].map((entry) => entry.username).filter(Boolean)
}

const getRoomPublicById = (roomId: string) => {
  const room = rooms.get(roomId)
  if (!room) {
    return null
  }

  return toPublicRoom(room)
}

const getPlayerHand = (socketId: string) => {
  return users.get(socketId)?.hand ?? []
}

const getPlacementsLabel = (room: RoomState) => {
  return room.placements.map((id) => users.get(id)?.username ?? id)
}

const getPlacementsForRoom = (roomId: string) => {
  const room = rooms.get(roomId)
  if (!room) {
    return []
  }

  return getPlacementsLabel(room)
}

const removeUser = (socketId: string) => {
  leaveRoom(socketId)
  users.delete(socketId)
}

export {
  createRoom,
  getPlacementsLabel,
  getPlacementsForRoom,
  getPlayerHand,
  getBotMove,
  getPresence,
  getRoomByUser,
  getRoomPublicById,
  isBotUser,
  joinRoom,
  addBotsToRoom,
  removePlayerFromRoom,
  leaveRoom,
  lobbySummary,
  playTurn,
  registerUser,
  removeUser,
  returnRoomToLobby,
  startGame,
}
