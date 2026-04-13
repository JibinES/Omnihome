/**
 * OmniHome Cloud Relay Server
 *
 * Runs on EC2. Serves the RemoteControl app and relays
 * WebSocket messages between MainControl (laptop) and RemoteControl (phone).
 *
 * Usage: RELAY_PASSWORD=yourpassword bun run server/relay.ts
 */

import { readFileSync, existsSync, statSync } from 'fs';
import { join, extname } from 'path';

const PORT = parseInt(process.env.PORT || '3001');
const PASSWORD = process.env.RELAY_PASSWORD || 'omini';
const STATIC_DIR = join(import.meta.dir, '..', 'dist-remote');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
};

interface ClientData {
  authenticated: boolean;
  role: 'controller' | 'remote' | null;
}

const clients = new Map<unknown, ClientData>();

function getControllers() {
  return [...clients.entries()].filter(([, d]) => d.authenticated && d.role === 'controller');
}

function getRemotes() {
  return [...clients.entries()].filter(([, d]) => d.authenticated && d.role === 'remote');
}

const server = Bun.serve({
  port: PORT,

  fetch(req, server) {
    const url = new URL(req.url);

    // WebSocket upgrade
    if (url.pathname === '/relay') {
      const upgraded = server.upgrade(req);
      if (!upgraded) {
        return new Response('WebSocket upgrade failed', { status: 400 });
      }
      return undefined;
    }

    // Health check
    if (url.pathname === '/health') {
      const controllers = getControllers().length;
      const remotes = getRemotes().length;
      return Response.json({ status: 'ok', controllers, remotes });
    }

    // Serve static files
    let filePath = join(STATIC_DIR, url.pathname === '/' ? 'index.html' : url.pathname);

    // SPA fallback: if file doesn't exist, serve index.html
    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      filePath = join(STATIC_DIR, 'index.html');
    }

    if (!existsSync(filePath)) {
      return new Response('Not found', { status: 404 });
    }

    const ext = extname(filePath);
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const file = readFileSync(filePath);

    return new Response(file, {
      headers: {
        'Content-Type': contentType,
        'Access-Control-Allow-Origin': '*',
      },
    });
  },

  websocket: {
    open(ws) {
      clients.set(ws, { authenticated: false, role: null });
      console.log(`[Relay] Client connected. Total: ${clients.size}`);
    },

    message(ws, message) {
      const clientData = clients.get(ws);
      if (!clientData) return;

      const msgStr = typeof message === 'string' ? message : new TextDecoder().decode(message);

      // First message must be auth
      if (!clientData.authenticated) {
        try {
          const data = JSON.parse(msgStr);
          if (data.type === 'auth' && data.password === PASSWORD) {
            clientData.authenticated = true;
            clientData.role = data.role === 'controller' ? 'controller' : 'remote';
            clients.set(ws, clientData);
            ws.send(JSON.stringify({ type: 'auth', success: true }));
            console.log(`[Relay] ${clientData.role} authenticated. Controllers: ${getControllers().length}, Remotes: ${getRemotes().length}`);
          } else {
            ws.send(JSON.stringify({ type: 'auth', success: false }));
            ws.close(4001, 'Invalid password');
          }
        } catch {
          ws.close(4002, 'Invalid auth message');
        }
        return;
      }

      // After auth: relay messages to opposite role
      if (clientData.role === 'controller') {
        // Controller sends sensor data / camera frames → forward to all remotes
        for (const [remoteWs] of getRemotes()) {
          (remoteWs as typeof ws).send(msgStr);
        }
      } else {
        // Remote sends commands → forward to all controllers
        for (const [controllerWs] of getControllers()) {
          (controllerWs as typeof ws).send(msgStr);
        }
      }
    },

    close(ws) {
      const clientData = clients.get(ws);
      if (clientData) {
        console.log(`[Relay] ${clientData.role || 'unauthenticated'} disconnected.`);
      }
      clients.delete(ws);
    },
  },
});

console.log(`
  ╔══════════════════════════════════════════╗
  ║     OmniHome Cloud Relay Server          ║
  ╠══════════════════════════════════════════╣
  ║  HTTP:      http://0.0.0.0:${String(PORT).padEnd(14)}║
  ║  WebSocket: ws://0.0.0.0:${String(PORT).padEnd(4)}/relay       ║
  ║  Password:  ${PASSWORD.slice(0, 3)}${'*'.repeat(PASSWORD.length - 3).padEnd(17)}║
  ╚══════════════════════════════════════════╝
`);
