import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import type { PluginOption } from 'vite'
import { WebSocketServer, WebSocket } from 'ws'

function cameraRelayPlugin(): PluginOption {
  return {
    name: 'camera-relay-ws',
    configureServer() {
      const wss = new WebSocketServer({ port: 8766 });
      const clients = new Set<WebSocket>();

      wss.on('error', (err) => {
        console.error('[OmniHome] WebSocket server error:', err.message);
      });

      wss.on('connection', (ws) => {
        clients.add(ws);

        ws.on('error', (err) => {
          console.error('[OmniHome] Client WebSocket error:', err.message);
          clients.delete(ws);
        });

        ws.on('message', (data, isBinary) => {
          for (const client of clients) {
            if (client !== ws && client.readyState === WebSocket.OPEN) {
              try {
                client.send(data, { binary: isBinary });
              } catch {
                clients.delete(client);
              }
            }
          }
        });

        ws.on('close', () => clients.delete(ws));
      });

      console.log('[OmniHome] Camera relay WebSocket running on ws://0.0.0.0:8766');
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), cameraRelayPlugin()],
  server: { host: '0.0.0.0' },
})
