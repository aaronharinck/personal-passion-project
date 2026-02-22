export type CardValue = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A'
export type CardSuit = '♠' | '♣' | '♦' | '♥'

export type Card = {
  suit: CardSuit
  value: CardValue
}

export type UserPublic = {
  id: string
  username: string
  isBot: boolean
  cardsLeft: number
  finishedAt: number | null
}

export type PlayedCombo = {
  cards: Card[]
  amount: number
  effectiveValue: CardValue
  playedBy: string
}

export type RoomPublic = {
  id: string
  name: string
  status: 'lobby' | 'playing' | 'finished'
  hostId: string
  users: UserPublic[]
  minPlayers: number
  maxPlayers: number
  currentTurnId: string | null
  tableCombo: PlayedCombo | null
  passedThisTrick: string[]
  placements: string[]
}

export type TaxNotice = {
  role: 'president' | 'vice-president' | 'vice-scum' | 'scum' | null
  received: Card[]
  given: Card[]
}

export type LobbyRoomSummary = {
  id: string
  name: string
  status: 'lobby' | 'playing' | 'finished'
  amount: number
  maxPlayers: number
}
