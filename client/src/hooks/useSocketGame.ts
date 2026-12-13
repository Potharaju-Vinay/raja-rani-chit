import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import {
  AllowedReaction,
  AvatarColor,
  AvatarId,
  ChatBroadcastPayload,
  JoinSuccessPayload,
  PresetChatId,
  PrivateChit,
  PublicRoomState,
  ReactionBroadcastPayload,
} from '@rrpc/shared';

interface AckResponse<T> {
  ok: boolean;
  data?: T;
  error?: { code: string; message: string };
}

const SESSION_KEY = 'rrpc_session_v1';

interface SavedSession {
  roomCode: string;
  playerToken: string;
  playerId: string;
}

function loadSavedSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedSession;
  } catch {
    return null;
  }
}

function saveSession(session: SavedSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(SESSION_KEY);
    } else {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage failures
  }
}

export function useSocketGame() {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [roomState, setRoomState] = useState<PublicRoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [privateChit, setPrivateChit] = useState<PrivateChit | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [chatMessages, setChatMessages] = useState<ChatBroadcastPayload[]>([]);
  const [reactions, setReactions] = useState<ReactionBroadcastPayload[]>([]);

  useEffect(() => {
    const serverUrl = import.meta.env.VITE_SERVER_URL || undefined;
    const socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
      reconnectionDelay: 800,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      const saved = loadSavedSession();
      if (saved) {
        socket.emit(
          'room:rejoin',
          { roomCode: saved.roomCode, playerToken: saved.playerToken },
          (res: AckResponse<JoinSuccessPayload>) => {
            if (res.ok && res.data) {
              setPlayerId(res.data.playerId);
              setRoomState(res.data.roomState);
              setPrivateChit(res.data.privateChit);
            } else {
              saveSession(null);
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextState: PublicRoomState) => {
      setRoomState(nextState);
      if (nextState.phase === 'LOBBY') {
        setPrivateChit(null);
      }
    });

    socket.on('round:your_chit', (chit: PrivateChit) => {
      setPrivateChit(chit);
    });

    socket.on('chat:message', (msg: ChatBroadcastPayload) => {
      setChatMessages((prev) => [...prev.slice(-19), msg]);
    });

    socket.on('chat:reaction', (rx: ReactionBroadcastPayload) => {
      setReactions((prev) => [...prev.slice(-12), rx]);
      window.setTimeout(() => {
        setReactions((prev) => prev.filter((item) => item.id !== rx.id));
      }, 2600);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  const emitWithAck = useCallback(<T,>(event: string, payload: unknown): Promise<T> => {
    return new Promise((resolve, reject) => {
      const socket = socketRef.current;
      if (!socket || !socket.connected) {
        reject(new Error('Not connected to server'));
        return;
      }
      socket.emit(event, payload, (res: AckResponse<T>) => {
        if (res.ok && res.data !== undefined) {
          resolve(res.data);
        } else {
          reject(new Error(res.error?.message || 'Action failed'));
        }
      });
    });
  }, []);

  const createRoom = useCallback(
    async (params: {
      playerName: string;
      avatarId: AvatarId;
      avatarColor: AvatarColor;
      maxPlayers: number;
      totalRounds: number;
      practiceMode?: boolean;
    }) => {
      setBusy(true);
      setErrorMsg(null);
      try {
        const res = await emitWithAck<JoinSuccessPayload>('room:create', params);
        saveSession({
          roomCode: res.roomCode,
          playerToken: res.playerToken,
          playerId: res.playerId,
        });
        setPlayerId(res.playerId);
        setRoomState(res.roomState);
        setPrivateChit(res.privateChit);
        setChatMessages([]);
      } catch (err) {
        setErrorMsg((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [emitWithAck]
  );

  const joinRoom = useCallback(
    async (params: {
      roomCode: string;
      playerName: string;
      avatarId: AvatarId;
      avatarColor: AvatarColor;
    }) => {
      setBusy(true);
      setErrorMsg(null);
      try {
        const res = await emitWithAck<JoinSuccessPayload>('room:join', params);
        saveSession({
          roomCode: res.roomCode,
          playerToken: res.playerToken,
          playerId: res.playerId,
        });
        setPlayerId(res.playerId);
        setRoomState(res.roomState);
        setPrivateChit(res.privateChit);
        setChatMessages([]);
      } catch (err) {
        setErrorMsg((err as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [emitWithAck]
  );

  const fillBots = useCallback(async () => {
    if (!roomState) return;
    setErrorMsg(null);
    try {
      await emitWithAck('room:add_bots', { roomCode: roomState.roomCode });
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }, [emitWithAck, roomState]);

  const startGame = useCallback(async () => {
    if (!roomState) return;
    setErrorMsg(null);
    try {
      await emitWithAck('room:start', { roomCode: roomState.roomCode });
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }, [emitWithAck, roomState]);

  const submitPoliceGuess = useCallback(
    async (targetPlayerId: string) => {
      if (!roomState) return;
      setErrorMsg(null);
      try {
        await emitWithAck('game:police_guess', {
          roomCode: roomState.roomCode,
          roundNumber: roomState.currentRound,
          targetPlayerId,
        });
      } catch (err) {
        setErrorMsg((err as Error).message);
      }
    },
    [emitWithAck, roomState]
  );

  const nextRound = useCallback(async () => {
    if (!roomState) return;
    setErrorMsg(null);
    try {
      await emitWithAck('game:next_round', { roomCode: roomState.roomCode });
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }, [emitWithAck, roomState]);

  const playAgain = useCallback(async () => {
    if (!roomState) return;
    setErrorMsg(null);
    try {
      await emitWithAck('room:play_again', { roomCode: roomState.roomCode });
    } catch (err) {
      setErrorMsg((err as Error).message);
    }
  }, [emitWithAck, roomState]);

  const sendPresetChat = useCallback(
    async (phraseId: PresetChatId) => {
      if (!roomState) return;
      try {
        await emitWithAck('chat:preset', { roomCode: roomState.roomCode, phraseId });
      } catch (err) {
        setErrorMsg((err as Error).message);
      }
    },
    [emitWithAck, roomState]
  );

  const sendTypedChat = useCallback(
    async (text: string) => {
      if (!roomState) return;
      setErrorMsg(null);
      try {
        await emitWithAck('chat:typed', { roomCode: roomState.roomCode, text });
      } catch (err) {
        setErrorMsg((err as Error).message);
      }
    },
    [emitWithAck, roomState]
  );

  const toggleTypedChat = useCallback(
    async (enabled: boolean) => {
      if (!roomState) return;
      setErrorMsg(null);
      try {
        await emitWithAck('room:toggle_typed_chat', { roomCode: roomState.roomCode, enabled });
      } catch (err) {
        setErrorMsg((err as Error).message);
      }
    },
    [emitWithAck, roomState]
  );

  const sendReaction = useCallback(
    async (emoji: AllowedReaction) => {
      if (!roomState) return;
      try {
        await emitWithAck('chat:reaction', { roomCode: roomState.roomCode, emoji });
      } catch {
        // ignore rate limit on spam reactions gracefully
      }
    },
    [emitWithAck, roomState]
  );

  const leaveRoom = useCallback(async () => {
    if (roomState) {
      try {
        await emitWithAck('room:leave', { roomCode: roomState.roomCode });
      } catch {
        // ignore
      }
    }
    saveSession(null);
    setRoomState(null);
    setPlayerId(null);
    setPrivateChit(null);
    setChatMessages([]);
  }, [emitWithAck, roomState]);

  return {
    connected,
    roomState,
    playerId,
    privateChit,
    errorMsg,
    setErrorMsg,
    busy,
    chatMessages,
    reactions,
    createRoom,
    joinRoom,
    fillBots,
    startGame,
    submitPoliceGuess,
    nextRound,
    playAgain,
    sendPresetChat,
    sendTypedChat,
    toggleTypedChat,
    sendReaction,
    leaveRoom,
  };
}
