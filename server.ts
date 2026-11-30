import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { createServer as createViteServer } from 'vite';
import { calculateLevelInfo } from './src/lib/gameRules.ts';
import type { ChatMessage } from './src/types/index.ts';
import { createApiRuntime } from './server/createApiApp.ts';

const PORT = Number(process.env.PORT || 3000);

async function startServer() {
  const runtime = await createApiRuntime();
  const { app, usersById, chatMessages, siteStats, verifyTokenUserId } = runtime;

  const wsClients = new Set<{ ws: WebSocket; userId: string | null }>();

  function broadcastWs(type: string, payload: unknown) {
    const msg = JSON.stringify({ type, payload });
    for (const client of wsClients) {
      if (client.ws.readyState === WebSocket.OPEN) {
        client.ws.send(msg);
      }
    }
  }

  runtime.setBroadcaster(broadcastWs);

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    const clientEntry: { ws: WebSocket; userId: string | null } = { ws, userId: null };
    wsClients.add(clientEntry);

    let isSameOriginWs = true;
    const wsOrigin = req.headers.origin;
    const rawHost =
      (typeof req.headers['x-forwarded-host'] === 'string'
        ? req.headers['x-forwarded-host']
        : undefined) || req.headers.host;
    const requestHost = rawHost ? rawHost.split(',')[0].trim().toLowerCase() : '';
    if (wsOrigin && requestHost) {
      try {
        isSameOriginWs = new URL(wsOrigin).host.toLowerCase() === requestHost;
      } catch {
        isSameOriginWs = false;
      }
    }

    siteStats.playersOnline = Math.max(1, wsClients.size);
    broadcastWs('stats:update', siteStats);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as {
          type?: string;
          token?: string;
          requestId?: string;
          text?: string;
          shareItemId?: string;
        };
        if (msg.type === 'auth' && typeof msg.token === 'string') {
          const uid = verifyTokenUserId(msg.token);
          if (uid) clientEntry.userId = uid;
          return;
        }

        if (msg.type === 'auth:test-login') {
          if (!isSameOriginWs) return;
          const session = runtime.issueTestLoginSession();
          clientEntry.userId = session.user.id;
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'auth:test-login:result',
                payload: {
                  requestId: msg.requestId,
                  token: session.token,
                  user: session.user,
                },
              })
            );
          }
          return;
        }

        if (msg.type === 'chat:send' && typeof msg.text === 'string') {
          const text = msg.text.trim().slice(0, 260);
          if (!text) return;
          const user = clientEntry.userId ? usersById.get(clientEntry.userId) : null;
          if (!user) return;

          const levelInfo = calculateLevelInfo(user.xp);
          let sharedDrop: ChatMessage['sharedDrop'];
          if (msg.shareItemId) {
            const item = user.inventory.find((i) => i.instanceId === msg.shareItemId);
            if (item) {
              sharedDrop = {
                weapon: item.weapon,
                skinName: item.skinName,
                price: item.price,
                rarity: item.rarity,
              };
            }
          }

          const chatMsg: ChatMessage = {
            id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            userId: user.id,
            userName: user.settings.streamerMode ? 'Streamer' : user.name,
            userAvatar: user.avatar,
            userLevel: levelInfo.level,
            text,
            sharedDrop,
            timestamp: Date.now(),
          };
          chatMessages.push(chatMsg);
          if (chatMessages.length > 60) chatMessages.shift();
          broadcastWs('chat:message', chatMsg);
        }
      } catch {
        // Ignore malformed payloads
      }
    });

    ws.on('close', () => {
      wsClients.delete(clientEntry);
      siteStats.playersOnline = Math.max(1, wsClients.size);
      broadcastWs('stats:update', siteStats);
    });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`BrownBear server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
