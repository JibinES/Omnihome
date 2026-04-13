/**
 * WebRTC Broadcaster
 * Broadcasts camera feed to multiple remote viewers via WebRTC
 */

export class WebRTCBroadcaster {
  private peerConnections: Map<string, RTCPeerConnection> = new Map();
  private localStream: MediaStream | null = null;
  private signalingWs: WebSocket | null = null;
  private onLogCallback: ((msg: string) => void) | null = null;

  // Free public STUN servers
  private readonly iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ];

  constructor(onLog?: (msg: string) => void) {
    this.onLogCallback = onLog || null;
  }

  private log(msg: string) {
    console.log(`[WebRTC] ${msg}`);
    this.onLogCallback?.(msg);
  }

  /**
   * Initialize broadcaster with camera stream and signaling WebSocket
   */
  async init(stream: MediaStream, signalingWs: WebSocket): Promise<void> {
    this.localStream = stream;
    this.signalingWs = signalingWs;

    // Listen for signaling messages from relay
    this.signalingWs.addEventListener('message', this.handleSignalingMessage.bind(this));

    this.log('WebRTC Broadcaster initialized');
  }

  /**
   * Handle incoming signaling messages (offers, answers, ICE candidates)
   */
  private handleSignalingMessage(event: MessageEvent) {
    try {
      const message = JSON.parse(event.data);

      // Only handle WebRTC signaling messages
      if (!message.type || !['webrtc-request', 'webrtc-answer', 'webrtc-ice-candidate'].includes(message.type)) {
        return; // Not a WebRTC message, ignore
      }

      const remoteId = message.remoteId;
      if (!remoteId) return;

      switch (message.type) {
        case 'webrtc-request':
          // Remote viewer is requesting a connection
          this.createPeerConnection(remoteId);
          break;
        case 'webrtc-answer':
          this.handleAnswer(remoteId, message.answer);
          break;
        case 'webrtc-ice-candidate':
          this.handleIceCandidate(remoteId, message.candidate);
          break;
      }
    } catch (err) {
      // Not JSON or parsing error, ignore
    }
  }

  /**
   * Create peer connection for a new remote viewer
   */
  async createPeerConnection(remoteId: string): Promise<void> {
    if (this.peerConnections.has(remoteId)) {
      this.log(`Peer connection already exists for ${remoteId}`);
      return;
    }

    if (!this.localStream) {
      throw new Error('Local stream not initialized');
    }

    this.log(`Creating peer connection for remote ${remoteId}`);

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.peerConnections.set(remoteId, pc);

    // Add local video track
    this.localStream.getTracks().forEach(track => {
      pc.addTrack(track, this.localStream!);
    });

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate && this.signalingWs) {
        this.log(`Sending ICE candidate to ${remoteId}`);
        this.signalingWs.send(JSON.stringify({
          type: 'webrtc-ice-candidate',
          remoteId,
          candidate: event.candidate,
        }));
      }
    };

    // Monitor connection state
    pc.onconnectionstatechange = () => {
      this.log(`Connection state for ${remoteId}: ${pc.connectionState}`);
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.removePeerConnection(remoteId);
      }
    };

    // Create and send offer
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      this.log(`Sending offer to ${remoteId}`);
      this.signalingWs!.send(JSON.stringify({
        type: 'webrtc-offer',
        remoteId,
        offer: pc.localDescription,
      }));
    } catch (err) {
      this.log(`Error creating offer for ${remoteId}: ${err}`);
      this.removePeerConnection(remoteId);
    }
  }

  /**
   * Handle answer from remote viewer
   */
  private async handleAnswer(remoteId: string, answer: RTCSessionDescriptionInit) {
    const pc = this.peerConnections.get(remoteId);
    if (!pc) {
      this.log(`No peer connection found for ${remoteId}`);
      return;
    }

    try {
      await pc.setRemoteDescription(new RTCSessionDescription(answer));
      this.log(`Set remote description for ${remoteId}`);
    } catch (err) {
      this.log(`Error setting remote description for ${remoteId}: ${err}`);
    }
  }

  /**
   * Handle ICE candidate from remote viewer
   */
  private async handleIceCandidate(remoteId: string, candidate: RTCIceCandidateInit) {
    const pc = this.peerConnections.get(remoteId);
    if (!pc) {
      this.log(`No peer connection found for ${remoteId}`);
      return;
    }

    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate));
      this.log(`Added ICE candidate for ${remoteId}`);
    } catch (err) {
      this.log(`Error adding ICE candidate for ${remoteId}: ${err}`);
    }
  }

  /**
   * Remove peer connection for a remote viewer
   */
  removePeerConnection(remoteId: string) {
    const pc = this.peerConnections.get(remoteId);
    if (pc) {
      pc.close();
      this.peerConnections.delete(remoteId);
      this.log(`Removed peer connection for ${remoteId}`);
    }
  }

  /**
   * Cleanup all connections
   */
  destroy() {
    this.log('Destroying WebRTC broadcaster');

    this.peerConnections.forEach((pc, remoteId) => {
      pc.close();
    });
    this.peerConnections.clear();

    if (this.signalingWs) {
      this.signalingWs.removeEventListener('message', this.handleSignalingMessage.bind(this));
    }

    this.localStream = null;
    this.signalingWs = null;
  }

  /**
   * Get connection stats
   */
  getStats(): { remoteCount: number; remoteIds: string[] } {
    return {
      remoteCount: this.peerConnections.size,
      remoteIds: Array.from(this.peerConnections.keys()),
    };
  }
}
