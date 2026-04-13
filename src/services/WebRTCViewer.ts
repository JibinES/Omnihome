/**
 * WebRTC Viewer
 * Receives and displays camera feed from broadcaster via WebRTC
 */

export class WebRTCViewer {
  private peerConnection: RTCPeerConnection | null = null;
  private signalingWs: WebSocket | null = null;
  private onStreamCallback: ((stream: MediaStream) => void) | null = null;
  private onLogCallback: ((msg: string) => void) | null = null;
  private remoteId: string;

  // Free public STUN servers
  private readonly iceServers = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
  ];

  constructor(
    remoteId: string,
    onStream: (stream: MediaStream) => void,
    onLog?: (msg: string) => void
  ) {
    this.remoteId = remoteId;
    this.onStreamCallback = onStream;
    this.onLogCallback = onLog || null;
  }

  private log(msg: string) {
    console.log(`[WebRTC Viewer] ${msg}`);
    this.onLogCallback?.(msg);
  }

  /**
   * Initialize viewer with signaling WebSocket
   */
  async init(signalingWs: WebSocket): Promise<void> {
    this.signalingWs = signalingWs;

    // Listen for signaling messages from relay
    this.signalingWs.addEventListener('message', this.handleSignalingMessage.bind(this));

    // Request connection from broadcaster
    this.requestConnection();

    this.log('WebRTC Viewer initialized');
  }

  /**
   * Request connection from broadcaster
   */
  private requestConnection() {
    if (!this.signalingWs) return;

    this.log('Requesting connection from broadcaster');
    this.signalingWs.send(JSON.stringify({
      type: 'webrtc-request',
      remoteId: this.remoteId,
    }));
  }

  /**
   * Handle incoming signaling messages
   */
  private handleSignalingMessage(event: MessageEvent) {
    try {
      const message = JSON.parse(event.data);

      // Only handle WebRTC signaling messages
      if (!message.type || !['webrtc-offer', 'webrtc-ice-candidate'].includes(message.type)) {
        return; // Not a WebRTC message, ignore
      }

      switch (message.type) {
        case 'webrtc-offer':
          this.handleOffer(message.offer);
          break;
        case 'webrtc-ice-candidate':
          this.handleIceCandidate(message.candidate);
          break;
      }
    } catch (err) {
      // Not JSON or parsing error, ignore
    }
  }

  /**
   * Handle offer from broadcaster
   */
  private async handleOffer(offer: RTCSessionDescriptionInit) {
    this.log('Received offer from broadcaster');

    try {
      // Create peer connection if not exists
      if (!this.peerConnection) {
        this.createPeerConnection();
      }

      const pc = this.peerConnection!;

      // Set remote description (offer)
      await pc.setRemoteDescription(new RTCSessionDescription(offer));
      this.log('Set remote description');

      // Create answer
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.log('Created answer');

      // Send answer back to broadcaster
      if (this.signalingWs) {
        this.signalingWs.send(JSON.stringify({
          type: 'webrtc-answer',
          remoteId: this.remoteId,
          answer: pc.localDescription,
        }));
        this.log('Sent answer to broadcaster');
      }
    } catch (err) {
      this.log(`Error handling offer: ${err}`);
    }
  }

  /**
   * Create peer connection
   */
  private createPeerConnection() {
    this.log('Creating peer connection');

    const pc = new RTCPeerConnection({ iceServers: this.iceServers });
    this.peerConnection = pc;

    // Handle incoming video stream
    pc.ontrack = (event) => {
      this.log('Received remote track');
      if (event.streams && event.streams[0]) {
        this.onStreamCallback?.(event.streams[0]);
      }
    };

    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate && this.signalingWs) {
        this.log('Sending ICE candidate to broadcaster');
        this.signalingWs.send(JSON.stringify({
          type: 'webrtc-ice-candidate',
          remoteId: this.remoteId,
          candidate: event.candidate,
        }));
      }
    };

    // Monitor connection state
    pc.onconnectionstatechange = () => {
      this.log(`Connection state: ${pc.connectionState}`);

      if (pc.connectionState === 'connected') {
        this.log('✅ WebRTC connection established!');
      } else if (pc.connectionState === 'failed') {
        this.log('❌ WebRTC connection failed, will retry...');
        // Retry after 3 seconds
        setTimeout(() => this.requestConnection(), 3000);
      }
    };

    // Monitor ICE connection state
    pc.oniceconnectionstatechange = () => {
      this.log(`ICE connection state: ${pc.iceConnectionState}`);
    };
  }

  /**
   * Handle ICE candidate from broadcaster
   */
  private async handleIceCandidate(candidate: RTCIceCandidateInit) {
    if (!this.peerConnection) {
      this.log('Received ICE candidate but no peer connection exists');
      return;
    }

    try {
      await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      this.log('Added ICE candidate');
    } catch (err) {
      this.log(`Error adding ICE candidate: ${err}`);
    }
  }

  /**
   * Cleanup connection
   */
  destroy() {
    this.log('Destroying WebRTC viewer');

    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    if (this.signalingWs) {
      this.signalingWs.removeEventListener('message', this.handleSignalingMessage.bind(this));
    }

    this.signalingWs = null;
  }

  /**
   * Get connection state
   */
  getConnectionState(): RTCPeerConnectionState | null {
    return this.peerConnection?.connectionState || null;
  }
}
