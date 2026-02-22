# Cardjes - Personal Passion Project

Cardjes is a personal passion project focused on learning by building: creating a multiplayer web card game with Vue/Nuxt, from game rules to realtime gameplay.

This project started as a standalone Vue + Node setup and is now migrated to a full-stack **Nuxt** app.
The WebSocket server runs on the Nuxt server (Nitro) using Socket.IO.

## Why this project

The goal is to explore Vue deeply in a practical way and prove lifelong learning through a complete, functional product.
I enjoy playing card games with friends and family, often with unofficial "cafe rules", so this is a natural domain to build in.

Core question:
How well can Vue/Nuxt be used as the interface for an easily joinable multiplayer web card game?

## Goals

- Build a fluid multiplayer card game experience for browser users
- Keep the UI reactive and state-driven
- Make joining and playing simple through shareable room URLs
- Support multiple devices and screen sizes
- Keep security and game validation server-side

## Current stack

- Nuxt/Vue
- Socket.IO (server + client)
- In-memory game engine on the server

## Current features

- Username login (sanitized + unique)
- Lobby with online presence
- Create / join / leave rooms
- Host can fill the lobby with CPU/bot players
- President game flow (3-8 players)
- Server-side validation for moves and turns
- Pass mechanics + new trick reset
- End-of-round ranking
- New-round tax swap: previous president and last player exchange cards (best/worst)
- Responsive UI with animations and toasts

## Roadmap ideas

- Custom game rules
- Matchmaking for random players
- Friend list for quick invites

## Project structure

- `app/pages/` Nuxt routes (`/`, `/rules`, `/play`, `/play/[roomId]`)
- `app/components/` UI components
- `app/composables/` client socket state
- `app/assets/` global styling
- `server/plugins/socket.ts` Socket.IO server setup
- `server/utils/game-engine.ts` game state and rules

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Build and preview

```bash
npm run build
npm run preview
```

## Progress and references

- Progress blog: https://aaronhowest.wixsite.com/passionprojectblog
- Early demo repo: https://github.com/aaronharinck/demo-multiplayer-cardgame-highcard
- Early demo repo: https://github.com/aaronharinck/vue-socketio-rooms
