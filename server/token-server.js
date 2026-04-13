#!/usr/bin/env node
/**
 * LiveKit Token Generation Server
 * Generates JWT tokens for clients to connect to LiveKit
 */

import express from 'express';
import cors from 'cors';
import { AccessToken } from 'livekit-server-sdk';

const app = express();
const PORT = 3002;

// LiveKit credentials (must match the server)
const LIVEKIT_API_KEY = 'devkey';
const LIVEKIT_API_SECRET = 'secret';

app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'livekit-token-server' });
});

// Generate token endpoint
app.post('/token', async (req, res) => {
  try {
    const { roomName = 'omnihome-voice', participantName = 'user' } = req.body;

    console.log(`🔑 Generating token for ${participantName} in room ${roomName}`);

    // Create access token with correct v2 API
    const at = new AccessToken(LIVEKIT_API_KEY, LIVEKIT_API_SECRET, {
      identity: participantName,
    });

    // Grant permissions
    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
      canPublishData: true,
    });

    // Generate JWT token (await if it's async)
    const token = await at.toJwt();

    console.log(`✅ Token generated successfully`);
    console.log(`   Token preview: ${token.substring(0, 50)}...`);

    res.json({
      token: token,
      url: 'ws://localhost:7880',
      roomName,
    });
  } catch (error) {
    console.error('❌ Token generation failed:', error);
    console.error('   Error details:', error.message);
    console.error('   Stack:', error.stack);
    res.status(500).json({ error: error.message });
  }
});

app.listen(PORT, () => {
  console.log(`🔑 LiveKit Token Server running on http://localhost:${PORT}`);
  console.log(`📡 Endpoint: POST http://localhost:${PORT}/token`);
  console.log(`🔐 Using API Key: ${LIVEKIT_API_KEY}`);
});
