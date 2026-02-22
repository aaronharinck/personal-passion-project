import { io, type Socket } from "socket.io-client";
import { navigateTo, useState } from "#imports";
import type {
  Card,
  LobbyRoomSummary,
  RoomPublic,
  TaxNotice,
} from "~~/shared/types/game";

type Toast = {
  id: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
};

let socket: Socket | null = null;
let initialized = false;
let lastConnectionIssueAt = 0;

export const useGameSocket = () => {
  const connected = useState<boolean>("socket:connected", () => false);
  const username = useState<string>("auth:username", () => "");
  const presence = useState<string[]>("presence", () => []);
  const rooms = useState<LobbyRoomSummary[]>("rooms", () => []);
  const currentRoom = useState<RoomPublic | null>("room:current", () => null);
  const hand = useState<Card[]>("room:hand", () => []);
  const selectedCards = useState<Card[]>("room:selected", () => []);
  const errors = useState<string[]>("server:errors", () => []);
  const toasts = useState<Toast[]>("ui:toasts", () => []);
  const receivedTaxCardKeys = useState<string[]>(
    "room:tax-received-keys",
    () => [],
  );
  const taxRole = useState<
    "president" | "vice-president" | "vice-scum" | "scum" | null
  >("room:tax-role", () => null);

  const appendError = (message: string) => {
    errors.value = [message, ...errors.value].slice(0, 3);
  };

  const reportClientError = (
    scope: string,
    error: unknown,
    context?: unknown,
  ) => {
    if (context === undefined) {
      console.error(`[client:${scope}]`, error);
      return;
    }

    console.error(`[client:${scope}]`, { context, error });
  };

  const pushToast = (message: string, type: Toast["type"] = "info") => {
    const id = `${Date.now()}-${Math.random()}`;
    toasts.value.push({ id, message, type });
    setTimeout(() => {
      toasts.value = toasts.value.filter((toast) => toast.id !== id);
    }, 2600);
  };

  const runClientGuard = (
    scope: string,
    action: () => void,
    fallbackMessage = "Unexpected client error.",
    context?: unknown,
  ) => {
    try {
      action();
    } catch (error) {
      reportClientError(scope, error, context);
      appendError(fallbackMessage);
      pushToast(fallbackMessage, "error");
    }
  };

  const safeNavigateTo = (path: string) => {
    try {
      const navigationResult = navigateTo(path);
      if (navigationResult instanceof Promise) {
        void navigationResult.catch((error: unknown) => {
          reportClientError(`navigate:${path}`, error);
        });
      }
    } catch (error) {
      reportClientError(`navigate:${path}`, error);
    }
  };

  const emitOrReport = (eventName: string, payload?: unknown) => {
    if (!socket) {
      appendError("No connection to server.");
      pushToast("No connection to server.", "error");
      return false;
    }

    try {
      if (payload === undefined) {
        socket.emit(eventName);
      } else {
        socket.emit(eventName, payload);
      }

      return true;
    } catch (error) {
      reportClientError(`emit:${eventName}`, error, payload);
      appendError("Could not send request to server.");
      pushToast("Could not send request to server.", "error");
      return false;
    }
  };

  const clearSelection = () => {
    selectedCards.value = [];
  };

  const cardSignature = (card: Card) => `${card.suit}${card.value}`;

  const toggleSelectedCard = (card: Card) => {
    const index = selectedCards.value.findIndex(
      (entry) => cardSignature(entry) === cardSignature(card),
    );
    if (index >= 0) {
      selectedCards.value.splice(index, 1);
      return;
    }

    selectedCards.value.push(card);
  };

  const isSelected = (card: Card) => {
    return selectedCards.value.some(
      (entry) => cardSignature(entry) === cardSignature(card),
    );
  };

  const connect = () => {
    if (!import.meta.client) {
      return;
    }

    runClientGuard("connect", () => {
      if (!socket) {
        socket = io({
          path: "/socket.io/",
          reconnection: true,
          reconnectionAttempts: 8,
          reconnectionDelay: 600,
          reconnectionDelayMax: 4000,
          timeout: 5000,
        });
      }

      if (!initialized && socket) {
        initialized = true;

        socket.on("connect", () => {
          runClientGuard("event:connect", () => {
            connected.value = true;
          });
        });

        socket.on("disconnect", () => {
          runClientGuard("event:disconnect", () => {
            connected.value = false;
          });
        });

        socket.on("connect_error", (error: unknown) => {
          runClientGuard("event:connect_error", () => {
            connected.value = false;

            // Avoid flooding the UI while the socket retries in the background.
            const now = Date.now();
            if (now - lastConnectionIssueAt < 3500) {
              return;
            }

            lastConnectionIssueAt = now;
            appendError("Could not connect to game server.");
            pushToast("Server not reachable. Retrying...", "warning");
          }, "Could not connect to game server.", error);
        });

        socket.io.on("reconnect_attempt", () => {
          runClientGuard("event:reconnect_attempt", () => {
            connected.value = false;
          });
        });

        socket.io.on("reconnect", () => {
          runClientGuard("event:reconnect", () => {
            connected.value = true;
            pushToast("Connection restored.", "success");
          });
        });

        socket.io.on("reconnect_failed", () => {
          runClientGuard("event:reconnect_failed", () => {
            connected.value = false;
            appendError("Could not reconnect to game server.");
            pushToast("Reconnect failed. Refresh the page.", "error");
          });
        });

        socket.on("presence", (users: string[]) => {
          runClientGuard("event:presence", () => {
            presence.value = users;
          }, "Could not update presence.", users);
        });

        socket.on("lobby:rooms", (incomingRooms: LobbyRoomSummary[]) => {
          runClientGuard("event:lobby:rooms", () => {
            rooms.value = incomingRooms;
          }, "Could not update room list.", incomingRooms);
        });

        socket.on("auth:ok", ({ username: accepted }: { username: string }) => {
          runClientGuard("event:auth:ok", () => {
            username.value = accepted;
            pushToast(`Welcome ${accepted}`, "success");
          }, "Could not process sign-in.", accepted);
        });

        socket.on("server:error", (message: string) => {
          runClientGuard("event:server:error", () => {
            const normalizedMessage =
              typeof message === "string" && message.trim()
                ? message
                : "Unknown server error.";

            appendError(normalizedMessage);
            pushToast(normalizedMessage, "error");
          }, "Unknown server error.", message);
        });

        socket.on("room:joined", ({ roomId }: { roomId: string }) => {
          runClientGuard("event:room:joined", () => {
            safeNavigateTo(`/play/${roomId}`);
          }, "Could not navigate to room.", roomId);
        });

        socket.on(
          "room:kicked",
          (payload: { roomId?: string; message?: string }) => {
            runClientGuard("event:room:kicked", () => {
              currentRoom.value = null;
              hand.value = [];
              selectedCards.value = [];
              receivedTaxCardKeys.value = [];
              taxRole.value = null;
              pushToast(
                payload.message ?? "You were removed from the room.",
                "warning",
              );
              safeNavigateTo("/play");
            }, "Could not handle kick event.", payload);
          },
        );

        socket.on("room:state", (room: RoomPublic) => {
          runClientGuard("event:room:state", () => {
            currentRoom.value = room;

            if (room.status !== "playing") {
              clearSelection();
              receivedTaxCardKeys.value = [];
              taxRole.value = null;
            }
          }, "Could not process room state.", room);
        });

        socket.on("game:hand", (cards: Card[]) => {
          runClientGuard("event:game:hand", () => {
            hand.value = cards;
            selectedCards.value = selectedCards.value.filter((selected) =>
              cards.some((card) => cardSignature(card) === cardSignature(selected)),
            );
            receivedTaxCardKeys.value = receivedTaxCardKeys.value.filter((key) =>
              cards.some((card) => cardSignature(card) === key),
            );
          }, "Could not process hand update.", cards);
        });

        socket.on(
          "game:toast",
          (payload: { message: string; type?: Toast["type"] }) => {
            runClientGuard("event:game:toast", () => {
              pushToast(payload.message, payload.type ?? "info");
            }, "Could not process game toast.", payload);
          },
        );

        socket.on("game:ended", (payload: { placements: string[] }) => {
          runClientGuard("event:game:ended", () => {
            if (payload.placements.length > 0) {
              pushToast(
                `Round finished: ${payload.placements.join(" > ")}`,
                "success",
              );
            }
          }, "Could not process game end.", payload);
        });

        socket.on("game:tax", (notice: TaxNotice) => {
          runClientGuard("event:game:tax", () => {
            taxRole.value = notice.role;
            receivedTaxCardKeys.value = notice.received.map((card) =>
              cardSignature(card),
            );

            if (notice.role === "president" && notice.received.length > 0) {
              pushToast(
                `You are president: you received ${notice.received.length} high card(s).`,
                "success",
              );
            } else if (
              notice.role === "vice-president" &&
              notice.received.length > 0
            ) {
              pushToast(
                `You are vice president: you received ${notice.received.length} high card(s).`,
                "success",
              );
            } else if (
              notice.role === "vice-scum" &&
              notice.received.length > 0
            ) {
              pushToast(
                `You are vice scum: you received ${notice.received.length} low card(s).`,
                "warning",
              );
            } else if (notice.role === "scum" && notice.received.length > 0) {
              pushToast(
                `You are last: you received ${notice.received.length} low card(s).`,
                "warning",
              );
            }
          }, "Could not process tax notice.", notice);
        });
      }
    }, "Could not initialize socket connection.");
  };

  const register = (name: string) => {
    emitOrReport("auth:register", { username: name });
  };

  const createRoom = () => {
    emitOrReport("room:create");
  };

  const joinRoom = (roomId: string) => {
    emitOrReport("room:join", { roomId });
  };

  const fetchRoom = (roomId: string) => {
    emitOrReport("room:get", { roomId });
  };

  const leaveRoom = () => {
    runClientGuard("leaveRoom", () => {
      emitOrReport("room:leave");
      currentRoom.value = null;
      hand.value = [];
      selectedCards.value = [];
      receivedTaxCardKeys.value = [];
      taxRole.value = null;
      safeNavigateTo("/play");
    }, "Could not leave room.");
  };

  const returnRoomToLobby = (roomId: string) => {
    emitOrReport("room:return-to-lobby", { roomId });
  };

  const startGame = (roomId: string) => {
    emitOrReport("game:start", { roomId });
  };

  const addBots = (roomId: string, amount: number) => {
    emitOrReport("room:add-bots", { roomId, amount });
  };

  const kickFromRoom = (roomId: string, targetUserId: string) => {
    emitOrReport("room:kick", { roomId, targetUserId });
  };

  const playSelected = (roomId: string) => {
    const emitted = emitOrReport("game:play", {
      roomId,
      cards: selectedCards.value,
    });

    if (emitted) {
      selectedCards.value = [];
    }
  };

  const passTurn = (roomId: string) => {
    emitOrReport("game:play", { roomId, cards: [] });
  };

  return {
    connected,
    username,
    presence,
    rooms,
    currentRoom,
    hand,
    selectedCards,
    toasts,
    errors,
    receivedTaxCardKeys,
    taxRole,
    connect,
    register,
    createRoom,
    joinRoom,
    fetchRoom,
    leaveRoom,
    returnRoomToLobby,
    startGame,
    addBots,
    kickFromRoom,
    toggleSelectedCard,
    isSelected,
    playSelected,
    passTurn,
    clearSelection,
    showToast: pushToast,
  };
};
