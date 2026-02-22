import type { NitroApp } from 'nitropack'
import { defineEventHandler } from 'h3'
import { Server as Engine } from 'engine.io'
import { Server, type Socket } from 'socket.io'
import {
  addBotsToRoom,
  createRoom,
  getPlacementsForRoom,
  getBotMove,
  getPlayerHand,
  getPresence,
  getRoomByUser,
  getRoomPublicById,
  isBotUser,
  joinRoom,
  leaveRoom,
  lobbySummary,
  playTurn,
  registerUser,
  removeUser,
  removePlayerFromRoom,
  returnRoomToLobby,
  startGame,
} from '../utils/game-engine'

declare global {
  // eslint-disable-next-line no-var
  var __cardjesIo: Server | undefined
  // eslint-disable-next-line no-var
  var __cardjesEngine: Engine | undefined
  // eslint-disable-next-line no-var
  var __cardjesUnhandledRejectionGuardInstalled: boolean | undefined
  // eslint-disable-next-line no-var
  var __cardjesUncaughtExceptionGuardInstalled: boolean | undefined
}

const isBenignDisconnectError = (reason: unknown) => {
  const seen = new Set<unknown>()
  const queue: unknown[] = [reason]
  const details: string[] = []

  while (queue.length > 0) {
    const current = queue.shift()
    if (current == null || seen.has(current)) {
      continue
    }

    seen.add(current)

    if (typeof current === 'string') {
      details.push(current)
      continue
    }

    if (typeof current !== 'object') {
      details.push(String(current))
      continue
    }

    const candidate = current as Record<string, unknown>
    const values = [
      candidate.code,
      candidate.errno,
      candidate.message,
      candidate.stack,
      candidate.name,
      candidate.syscall,
    ]

    values.forEach((value) => {
      if (typeof value === 'string') {
        details.push(value)
      } else if (typeof value === 'number') {
        details.push(String(value))
      }
    })

    if (Array.isArray(candidate.errors)) {
      queue.push(...candidate.errors)
    }

    if (candidate.cause) {
      queue.push(candidate.cause)
    }

    if (candidate.error) {
      queue.push(candidate.error)
    }

    if (candidate.reason) {
      queue.push(candidate.reason)
    }
  }

  const toText = (value: unknown) => {
    if (typeof value === 'string') {
      return value
    }

    try {
      return JSON.stringify(value)
    } catch {
      return String(value)
    }
  }

  const normalized = `${details.join(' ')} ${toText(reason)}`.toUpperCase()

  return normalized.includes('ECONNRESET')
    || normalized.includes('EPIPE')
    || normalized.includes('SOCKET HANG UP')
    || normalized.includes('UND_ERR_SOCKET')
    || normalized.includes('OTHER SIDE CLOSED')
    || normalized.includes('PREMATURE CLOSE')
    || normalized.includes('CONNECTION CLOSED')
}

const logSocketError = (scope: string, error: unknown, context?: Record<string, unknown>) => {
  if (context) {
    console.error(`[socket:${scope}]`, context, error)
    return
  }

  console.error(`[socket:${scope}]`, error)
}

const emitServerError = (socket: Socket, message = 'Unexpected server error. Please retry.') => {
  socket.emit('server:error', message)
}

const runSocketEvent = (
  socket: Socket,
  eventName: string,
  handler: () => void,
  payload?: unknown,
  notifyClient = true,
) => {
  try {
    handler()
  } catch (error) {
    logSocketError(`event:${eventName}`, error, { socketId: socket.id, payload })
    if (notifyClient) {
      emitServerError(socket)
    }
  }
}

type EngineRequest = Parameters<Engine['handleRequest']>[0] & { _query?: Record<string, string> }

const parseQueryFromRequestUrl = (url: string | undefined) => {
  if (!url) {
    return {}
  }

  try {
    return Object.fromEntries(new URL(url, 'http://localhost').searchParams.entries())
  } catch (error) {
    logSocketError('query:parse', error, { url })
    return {}
  }
}

const ensureEngineQuery = (req: EngineRequest) => {
  if (req._query && Object.keys(req._query).length > 0) {
    return
  }

  req._query = parseQueryFromRequestUrl(req.url)
}

const emitGlobalState = (io: Server) => {
  io.emit('presence', getPresence())
  io.emit('lobby:rooms', lobbySummary())
}

const emitRoomState = (io: Server, roomId: string) => {
  const room = getRoomPublicById(roomId)
  if (!room) {
    return
  }

  io.to(roomId).emit('room:state', room)

  room.users.forEach((user) => {
    if (!user.isBot) {
      io.to(user.id).emit('game:hand', getPlayerHand(user.id))
    }
  })
}

const botTurnTimers = new Map<string, NodeJS.Timeout>()

const clearBotTimer = (roomId: string) => {
  const timer = botTurnTimers.get(roomId)
  if (timer) {
    clearTimeout(timer)
    botTurnTimers.delete(roomId)
  }
}

const scheduleBotTurn = (io: Server, roomId: string) => {
  clearBotTimer(roomId)

  const room = getRoomPublicById(roomId)
  if (!room || room.status !== 'playing' || !room.currentTurnId || !isBotUser(room.currentTurnId)) {
    return
  }

  const timer = setTimeout(() => {
    try {
      botTurnTimers.delete(roomId)

      const latestRoom = getRoomPublicById(roomId)
      if (!latestRoom || latestRoom.status !== 'playing' || !latestRoom.currentTurnId || !isBotUser(latestRoom.currentTurnId)) {
        return
      }

      const botId = latestRoom.currentTurnId
      const cards = getBotMove(roomId, botId)
      const result = playTurn(botId, roomId, cards)

      if (!result.ok) {
        return
      }

      emitRoomState(io, roomId)
      if (result.message) {
        io.to(roomId).emit('game:toast', { type: 'info', message: result.message })
      }

      const endedRoom = getRoomPublicById(roomId)
      if (endedRoom?.status === 'finished') {
        io.to(roomId).emit('game:ended', { placements: getPlacementsForRoom(roomId) })
        return
      }

      scheduleBotTurn(io, roomId)
    } catch (error) {
      logSocketError('bot:turn', error, { roomId })
      io.to(roomId).emit('game:toast', { type: 'error', message: 'An internal error happened during a bot turn.' })
    }
  }, 900)

  botTurnTimers.set(roomId, timer)
}

const setupSocketServer = (io: Server) => {
  io.on('connection', (socket) => {
    runSocketEvent(socket, 'connection:init', () => {
      socket.emit('presence', getPresence())
      socket.emit('lobby:rooms', lobbySummary())
    }, undefined, false)

    socket.on('auth:register', (payload: { username?: string }) => {
      runSocketEvent(socket, 'auth:register', () => {
        const result = registerUser(socket.id, payload?.username ?? '')

        if (!result.ok) {
          socket.emit('server:error', result.message)
          return
        }

        socket.emit('auth:ok', { username: result.username })
        emitGlobalState(io)

        const existingRoom = getRoomByUser(socket.id)
        if (existingRoom) {
          socket.join(existingRoom.id)
          socket.emit('room:joined', { roomId: existingRoom.id })
          emitRoomState(io, existingRoom.id)
        }
      }, payload)
    })

    socket.on('room:create', () => {
      runSocketEvent(socket, 'room:create', () => {
        const previousRoomId = getRoomByUser(socket.id)?.id
        const result = createRoom(socket.id)

        if (!result.ok || !result.room) {
          socket.emit('server:error', result.message)
          return
        }

        if (previousRoomId && previousRoomId !== result.room.id) {
          socket.leave(previousRoomId)
          emitRoomState(io, previousRoomId)
        }

        socket.join(result.room.id)
        socket.emit('room:joined', { roomId: result.room.id })
        emitGlobalState(io)
        emitRoomState(io, result.room.id)
      })
    })

    socket.on('room:join', (payload: { roomId?: string }) => {
      runSocketEvent(socket, 'room:join', () => {
        if (!payload?.roomId) {
          socket.emit('server:error', 'Room id is missing.')
          return
        }

        const previousRoomId = getRoomByUser(socket.id)?.id
        const result = joinRoom(socket.id, payload.roomId)

        if (!result.ok || !result.room) {
          socket.emit('server:error', result.message)
          return
        }

        if (previousRoomId && previousRoomId !== result.room.id) {
          socket.leave(previousRoomId)
          emitRoomState(io, previousRoomId)
        }

        socket.join(result.room.id)
        socket.emit('room:joined', { roomId: result.room.id })
        emitGlobalState(io)
        emitRoomState(io, result.room.id)
      }, payload)
    })

    socket.on('room:leave', () => {
      runSocketEvent(socket, 'room:leave', () => {
        const room = getRoomByUser(socket.id)
        const roomId = room?.id

        if (roomId) {
          socket.leave(roomId)
        }

        leaveRoom(socket.id)
        emitGlobalState(io)

        if (roomId) {
          emitRoomState(io, roomId)
          clearBotTimer(roomId)
        }
      })
    })

    socket.on('room:get', (payload: { roomId?: string }) => {
      runSocketEvent(socket, 'room:get', () => {
        if (!payload?.roomId) {
          return
        }

        const room = getRoomPublicById(payload.roomId)
        if (!room) {
          socket.emit('server:error', 'Room not found.')
          return
        }

        const userRoomId = getRoomByUser(socket.id)?.id
        if (userRoomId === payload.roomId) {
          socket.join(payload.roomId)
        }

        socket.emit('room:state', room)
        if (userRoomId === payload.roomId) {
          socket.emit('game:hand', getPlayerHand(socket.id))
        }

        socket.emit('lobby:rooms', lobbySummary())
      }, payload)
    })

    socket.on('room:add-bots', (payload: { roomId?: string, amount?: number }) => {
      runSocketEvent(socket, 'room:add-bots', () => {
        if (!payload?.roomId) {
          socket.emit('server:error', 'Room id is missing.')
          return
        }

        const result = addBotsToRoom(payload.roomId, socket.id, payload.amount ?? 1)
        if (!result.ok) {
          socket.emit('server:error', result.message)
          return
        }

        emitGlobalState(io)
        emitRoomState(io, payload.roomId)
        io.to(payload.roomId).emit('game:toast', { type: 'success', message: `${result.added} bot(s) added.` })
      }, payload)
    })

    socket.on('room:return-to-lobby', (payload: { roomId?: string }) => {
      runSocketEvent(socket, 'room:return-to-lobby', () => {
        if (!payload?.roomId) {
          socket.emit('server:error', 'Room id is missing.')
          return
        }

        const result = returnRoomToLobby(payload.roomId, socket.id)
        if (!result.ok) {
          socket.emit('server:error', result.message)
          return
        }

        clearBotTimer(payload.roomId)
        emitGlobalState(io)
        emitRoomState(io, payload.roomId)
        io.to(payload.roomId).emit('game:toast', { type: 'info', message: 'Everyone was sent back to the lobby.' })
      }, payload)
    })

    socket.on('room:kick', (payload: { roomId?: string, targetUserId?: string }) => {
      runSocketEvent(socket, 'room:kick', () => {
        if (!payload?.roomId || !payload?.targetUserId) {
          socket.emit('server:error', 'Room id or player id is missing.')
          return
        }

        const result = removePlayerFromRoom(payload.roomId, socket.id, payload.targetUserId)
        if (!result.ok) {
          socket.emit('server:error', result.message)
          return
        }

        const targetSocket = io.sockets.sockets.get(payload.targetUserId)
        if (targetSocket) {
          targetSocket.leave(payload.roomId)
          targetSocket.emit('room:kicked', {
            roomId: payload.roomId,
            message: `You were removed from room ${payload.roomId} by the host.`,
          })
        }

        emitGlobalState(io)
        emitRoomState(io, payload.roomId)
        io.to(payload.roomId).emit('game:toast', {
          type: 'warning',
          message: `${result.removedUsername} was removed from the room.`,
        })
      }, payload)
    })

    socket.on('game:start', (payload: { roomId?: string }) => {
      runSocketEvent(socket, 'game:start', () => {
        if (!payload?.roomId) {
          socket.emit('server:error', 'Room id is missing.')
          return
        }

        const result = startGame(payload.roomId, socket.id)
        if (!result.ok) {
          socket.emit('server:error', result.message)
          return
        }

        emitGlobalState(io)
        emitRoomState(io, payload.roomId)
        scheduleBotTurn(io, payload.roomId)
        if (result.taxNotices) {
          Object.entries(result.taxNotices).forEach(([userId, notice]) => {
            io.to(userId).emit('game:tax', notice)
          })
        }
        io.to(payload.roomId).emit('game:toast', { type: 'success', message: 'Game started. Good luck.' })
      }, payload)
    })

    socket.on('game:play', (payload: {
      roomId?: string,
      cards?: Array<{
        suit: '♠' | '♣' | '♦' | '♥',
        value: '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A'
      }>
    }) => {
      runSocketEvent(socket, 'game:play', () => {
        if (!payload?.roomId) {
          socket.emit('server:error', 'Room id is missing.')
          return
        }

        const result = playTurn(socket.id, payload.roomId, payload.cards ?? [])

        if (!result.ok) {
          socket.emit('server:error', result.message)
          return
        }

        emitRoomState(io, payload.roomId)

        if (result.message) {
          io.to(payload.roomId).emit('game:toast', { type: 'info', message: result.message })
        }

        const room = getRoomPublicById(payload.roomId)
        if (room?.status === 'finished') {
          io.to(payload.roomId).emit('game:ended', { placements: getPlacementsForRoom(payload.roomId) })
          clearBotTimer(payload.roomId)
          return
        }

        scheduleBotTurn(io, payload.roomId)
      }, payload)
    })

    socket.on('disconnect', () => {
      runSocketEvent(socket, 'disconnect', () => {
        const roomId = getRoomByUser(socket.id)?.id
        if (roomId) {
          io.to(roomId).emit('game:toast', { type: 'warning', message: 'A player left the room.' })
        }

        removeUser(socket.id)
        emitGlobalState(io)
        if (roomId) {
          emitRoomState(io, roomId)
          clearBotTimer(roomId)
        }
      }, undefined, false)
    })
  })
}

export default defineNitroPlugin((nitroApp: NitroApp) => {
  if (!globalThis.__cardjesUnhandledRejectionGuardInstalled) {
    process.on('unhandledRejection', (reason) => {
      if (isBenignDisconnectError(reason)) {
        return
      }

      console.error('[unhandledRejection]', reason)
    })

    globalThis.__cardjesUnhandledRejectionGuardInstalled = true
  }

  if (!globalThis.__cardjesUncaughtExceptionGuardInstalled) {
    process.on('uncaughtException', (error) => {
      if (isBenignDisconnectError(error)) {
        return
      }

      logSocketError('uncaughtException', error)
    })

    globalThis.__cardjesUncaughtExceptionGuardInstalled = true
  }

  if (globalThis.__cardjesIo && globalThis.__cardjesEngine) {
    return
  }

  try {
    const engine = new Engine()
    const io = new Server({ path: '/socket.io/' })

    io.bind(engine)
    setupSocketServer(io)

    globalThis.__cardjesEngine = engine
    globalThis.__cardjesIo = io

    nitroApp.router.use('/socket.io/', defineEventHandler({
      handler(event) {
        try {
          const req = event.node.req as EngineRequest
          ensureEngineQuery(req)
          engine.handleRequest(req, event.node.res)
          event._handled = true
        } catch (error) {
          logSocketError('http:handleRequest', error)
        }
      },
      websocket: {
        open(peer) {
          try {
            const req = (peer as any)?.ctx?.node?.req || (peer as any)?.request
            const websocket = (peer as any)?.ctx?.node?.ws || (peer as any)?.websocket

            if (!req || !websocket) {
              return
            }

            ensureEngineQuery(req as EngineRequest)

            // @ts-expect-error Engine private method
            engine.prepare(req)

            const rawSocket = req.socket
            rawSocket.once('error', (error: unknown) => {
              if (isBenignDisconnectError(error)) {
                return
              }

              logSocketError('raw-socket:error', error)
            })

            // @ts-expect-error Engine private method
            engine.onWebSocket(req, rawSocket, websocket)
          } catch (error) {
            logSocketError('websocket:open', error)
          }
        },
      },
    }))
  } catch (error) {
    logSocketError('plugin:init', error)
  }
})
