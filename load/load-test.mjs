import { spawn } from 'node:child_process';
import { io } from 'socket.io-client';

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

function emitTimed(socket, event, payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${event} ack timed out`)), 10000);
    const start = performance.now();
    socket.emit(event, payload, (res) => {
      clearTimeout(timer);
      const ms = performance.now() - start;
      if (res && res.ok) {
        resolve({ ms, data: res.data });
      } else {
        reject(new Error(`${event} failed: ${res?.error?.message || 'unknown'}`));
      }
    });
  });
}

async function waitForHealth(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${url}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('Server health check timed out');
}

async function runLoadTest() {
  const TARGET_ROOMS = Number(process.env.LOAD_ROOMS || 500);
  const PLAYERS_PER_ROOM = 6; // 500 * 6 = 3,000 players
  const PORT = 4185;
  const url = `http://127.0.0.1:${PORT}`;

  const serverProc = spawn(process.execPath, ['server/dist/index.js'], {
    env: {
      ...process.env,
      NODE_ENV: 'production',
      LOG_LEVEL: 'warn',
      PORT: String(PORT),
      CLIENT_ORIGIN: url,
      FAST_TIMERS: 'true',
      MAX_ROOMS: '2000',
      MAX_IP_CONNECTIONS: '5000',
      SOCKET_EVENTS_PER_SEC: '100',
      RATE_LIMIT_HTTP_MAX: '10000',
    },
    stdio: ['ignore', 'ignore', 'pipe'],
  });

  serverProc.stderr.on('data', (chunk) => {
    process.stderr.write(`[server] ${chunk}`);
  });

  const allSockets = [];
  const roomHandles = [];
  const createLatencies = [];
  const joinLatencies = [];
  const eventLatencies = [];

  try {
    await waitForHealth(url);
    console.log(`Server ready at ${url}. Connecting ${TARGET_ROOMS} rooms (${TARGET_ROOMS * PLAYERS_PER_ROOM} players)...`);

    const WAVE_SIZE = 10;
    for (let waveStart = 0; waveStart < TARGET_ROOMS; waveStart += WAVE_SIZE) {
      const waveEnd = Math.min(TARGET_ROOMS, waveStart + WAVE_SIZE);
      const waveTasks = [];

      for (let r = waveStart; r < waveEnd; r++) {
        waveTasks.push(
          (async () => {
            const roomSockets = [];
            for (let p = 0; p < PLAYERS_PER_ROOM; p++) {
              const s = io(url, {
                transports: ['websocket'],
                forceNew: true,
                reconnection: false,
                timeout: 10000,
              });
              roomSockets.push(s);
              allSockets.push(s);
            }

            await Promise.all(
              roomSockets.map(
                (s) =>
                  new Promise((res, rej) => {
                    s.once('connect', res);
                    s.once('connect_error', rej);
                  })
              )
            );

            const created = await emitTimed(roomSockets[0], 'room:create', {
              playerName: `Host_${r}`,
              maxPlayers: PLAYERS_PER_ROOM,
              totalRounds: 1,
              practiceMode: false,
            });
            createLatencies.push(created.ms);

            const roomCode = created.data.roomCode;
            for (let p = 1; p < PLAYERS_PER_ROOM; p++) {
              const joined = await emitTimed(roomSockets[p], 'room:join', {
                roomCode,
                playerName: `Player_${r}_${p}`,
              });
              joinLatencies.push(joined.ms);
            }

            roomHandles.push({ roomCode, sockets: roomSockets });
          })()
        );
      }

      await Promise.all(waveTasks);
      if ((waveEnd % 100) === 0 || waveEnd === TARGET_ROOMS) {
        console.log(`Connected ${waveEnd}/${TARGET_ROOMS} rooms (${allSockets.length} sockets)...`);
      }
    }

    const healthRes = await fetch(`${url}/health`);
    const healthJson = await healthRes.json();

    // Steady-state event burst across all 500 concurrent rooms
    const BURST_SIZE = 25;
    for (let i = 0; i < roomHandles.length; i += BURST_SIZE) {
      const slice = roomHandles.slice(i, i + BURST_SIZE);
      await Promise.all(
        slice.map(async ({ roomCode, sockets }) => {
          const started = await emitTimed(sockets[0], 'room:start', { roomCode });
          eventLatencies.push(started.ms);
          const rx = await emitTimed(sockets[1], 'chat:reaction', { roomCode, emoji: '👏' });
          eventLatencies.push(rx.ms);
        })
      );
    }

    const combined = [...createLatencies, ...joinLatencies, ...eventLatencies].sort((a, b) => a - b);
    const summary = {
      concurrentRooms: healthJson.rooms,
      totalPlayersConnected: allSockets.length,
      totalMeasuredEvents: combined.length,
      p50Ms: Number(percentile(combined, 50).toFixed(2)),
      p95Ms: Number(percentile(combined, 95).toFixed(2)),
      p99Ms: Number(percentile(combined, 99).toFixed(2)),
      maxMs: Number((combined[combined.length - 1] || 0).toFixed(2)),
      serverUptimeSeconds: healthJson.uptimeSeconds,
    };

    console.log('LOAD_TEST_RESULTS:', JSON.stringify(summary, null, 2));

    if (summary.concurrentRooms < TARGET_ROOMS) {
      throw new Error(`Expected ${TARGET_ROOMS} rooms, got ${summary.concurrentRooms}`);
    }
    if (summary.p95Ms >= 100) {
      throw new Error(`p95 latency ${summary.p95Ms}ms exceeded 100ms target`);
    }
  } finally {
    for (const s of allSockets) {
      s.disconnect();
    }
    serverProc.kill('SIGTERM');
    await new Promise((r) => setTimeout(r, 300));
  }
}

runLoadTest().catch((err) => {
  console.error('LOAD_TEST_FAILED:', err);
  process.exit(1);
});
