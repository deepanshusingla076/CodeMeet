// WEBRTC CONTROLLER
class WebRTCManager {
  constructor(socket, sessionCode) {
    this.socket = socket;
    this.sessionCode = sessionCode;
    this.localStream = null;
    this.remoteStreams = new Map();
    this.peerConnections = new Map();
    this.isVideoEnabled = false;
    this.isAudioEnabled = false;
    
    this.configuration = {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    };
    
    this.init();
  }
  
  init() {
    this.setupSocketListeners();
    this.setupUI();
  }
  
  setupSocketListeners() {
    // WebRTC signaling events
    this.socket.on('webrtc_offer', async (data) => {
      await this.handleOffer(data);
    });
    
    this.socket.on('webrtc_answer', async (data) => {
      await this.handleAnswer(data);
    });
    
    this.socket.on('webrtc_ice_candidate', async (data) => {
      await this.handleIceCandidate(data);
    });
    
    this.socket.on('participant_left', (data) => {
      this.cleanupPeerConnection(data.userId);
    });
  }
  
  setupUI() {
    const videoBtn = document.getElementById('toggle-video-btn');
    const audioBtn = document.getElementById('toggle-audio-btn');
    
    videoBtn.addEventListener('click', () => this.toggleVideo());
    audioBtn.addEventListener('click', () => this.toggleAudio());
  }
  
  async toggleVideo() {
    try {
      if (!this.isVideoEnabled) {
        await this.startVideo();
      } else {
        this.stopVideo();
      }
    } catch (error) {
      console.error('[WEBRTC] Video toggle error:', error);
      CodeMeet.notify('FAILED TO ACCESS CAMERA', 'error');
    }
  }
  
  async toggleAudio() {
    try {
      if (!this.isAudioEnabled) {
        await this.startAudio();
      } else {
        this.stopAudio();
      }
    } catch (error) {
      console.error('[WEBRTC] Audio toggle error:', error);
      CodeMeet.notify('FAILED TO ACCESS MICROPHONE', 'error');
    }
  }
  
  async startVideo() {
    const constraints = {
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 30 }
      },
      audio: this.isAudioEnabled
    };
    
    this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
    this.isVideoEnabled = true;
    
    this.updateVideoButton();
    this.displayLocalVideo();
    
    // Add tracks to existing peer connections
    for (const [userId, pc] of this.peerConnections) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream);
      });
    }
    
    console.log('[WEBRTC] Video started');
  }
  
  async startAudio() {
    const constraints = {
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true
      },
      video: this.isVideoEnabled
    };
    
    if (!this.localStream) {
      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
    } else {
      // Add audio track to existing stream
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: constraints.audio });
      audioStream.getAudioTracks().forEach(track => {
        this.localStream.addTrack(track);
      });
    }
    
    this.isAudioEnabled = true;
    this.updateAudioButton();
    
    console.log('[WEBRTC] Audio started');
  }
  
  stopVideo() {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach(track => {
        track.stop();
        this.localStream.removeTrack(track);
      });
    }
    
    this.isVideoEnabled = false;
    this.updateVideoButton();
    this.removeLocalVideo();
    
    console.log('[WEBRTC] Video stopped');
  }
  
  stopAudio() {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach(track => {
        track.stop();
        this.localStream.removeTrack(track);
      });
    }
    
    this.isAudioEnabled = false;
    this.updateAudioButton();
    
    console.log('[WEBRTC] Audio stopped');
  }
  
  updateVideoButton() {
    const btn = document.getElementById('toggle-video-btn');
    if (this.isVideoEnabled) {
      btn.textContent = '📹 STOP VIDEO';
      btn.className = 'btn btn-small btn-danger';
    } else {
      btn.textContent = '📹 START VIDEO';
      btn.className = 'btn btn-small btn-secondary';
    }
  }
  
  updateAudioButton() {
    const btn = document.getElementById('toggle-audio-btn');
    if (this.isAudioEnabled) {
      btn.textContent = '🎤 MUTE';
      btn.className = 'btn btn-small btn-danger';
    } else {
      btn.textContent = '🎤 UNMUTE';
      btn.className = 'btn btn-small btn-secondary';
    }
  }
  
  displayLocalVideo() {
    const container = document.getElementById('video-container');
    let video = document.getElementById('local-video');
    
    if (!video) {
      video = document.createElement('video');
      video.id = 'local-video';
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.style.cssText = `
        width: 100%;
        max-width: 200px;
        border: 2px solid #00ff00;
        margin-bottom: 8px;
        background: #000;
      `;
      
      const label = document.createElement('div');
      label.textContent = 'YOU';
      label.style.cssText = `
        font-size: 0.8rem;
        color: #00ff00;
        text-align: center;
        margin-bottom: 8px;
        font-family: var(--font-mono);
      `;
      
      container.appendChild(label);
      container.appendChild(video);
    }
    
    video.srcObject = this.localStream;
  }
  
  removeLocalVideo() {
    const video = document.getElementById('local-video');
    if (video) {
      video.parentNode.removeChild(video.previousSibling); // Remove label
      video.parentNode.removeChild(video);
    }
  }
  
  async createPeerConnection(userId) {
    const pc = new RTCPeerConnection(this.configuration);
    
    // Add local stream tracks
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => {
        pc.addTrack(track, this.localStream);
      });
    }
    
    // Handle remote stream
    pc.ontrack = (event) => {
      this.handleRemoteStream(userId, event.streams[0]);
    };
    
    // Handle ICE candidates
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('webrtc_ice_candidate', {
          targetUserId: userId,
          candidate: event.candidate
        });
      }
    };
    
    // Handle connection state changes
    pc.onconnectionstatechange = () => {
      console.log(`[WEBRTC] Connection state with ${userId}: ${pc.connectionState}`);
      if (pc.connectionState === 'disconnected' || pc.connectionState === 'failed') {
        this.cleanupPeerConnection(userId);
      }
    };
    
    this.peerConnections.set(userId, pc);
    return pc;
  }
  
  async handleOffer(data) {
    const pc = await this.createPeerConnection(data.fromUserId);
    
    await pc.setRemoteDescription(data.offer);
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    
    this.socket.emit('webrtc_answer', {
      targetUserId: data.fromUserId,
      answer: answer
    });
    
    console.log(`[WEBRTC] Answered call from ${data.fromUsername}`);
  }
  
  async handleAnswer(data) {
    const pc = this.peerConnections.get(data.fromUserId);
    if (pc) {
      await pc.setRemoteDescription(data.answer);
      console.log(`[WEBRTC] Answer received from ${data.fromUserId}`);
    }
  }
  
  async handleIceCandidate(data) {
    const pc = this.peerConnections.get(data.fromUserId);
    if (pc) {
      await pc.addIceCandidate(data.candidate);
    }
  }
  
  handleRemoteStream(userId, stream) {
    this.remoteStreams.set(userId, stream);
    this.displayRemoteVideo(userId, stream);
  }
  
  displayRemoteVideo(userId, stream) {
    const container = document.getElementById('video-container');
    let video = document.getElementById(`remote-video-${userId}`);
    
    if (!video) {
      const wrapper = document.createElement('div');
      wrapper.style.cssText = 'margin-bottom: 12px;';
      
      const label = document.createElement('div');
      label.textContent = `USER ${userId.substring(0, 8)}`;
      label.style.cssText = `
        font-size: 0.8rem;
        color: #00ffff;
        text-align: center;
        margin-bottom: 4px;
        font-family: var(--font-mono);
      `;
      
      video = document.createElement('video');
      video.id = `remote-video-${userId}`;
      video.autoplay = true;
      video.playsInline = true;
      video.style.cssText = `
        width: 100%;
        max-width: 200px;
        border: 2px solid #00ffff;
        background: #000;
      `;
      
      wrapper.appendChild(label);
      wrapper.appendChild(video);
      container.appendChild(wrapper);
    }
    
    video.srcObject = stream;
  }
  
  cleanupPeerConnection(userId) {
    const pc = this.peerConnections.get(userId);
    if (pc) {
      pc.close();
      this.peerConnections.delete(userId);
    }
    
    this.remoteStreams.delete(userId);
    
    const video = document.getElementById(`remote-video-${userId}`);
    if (video && video.parentNode) {
      video.parentNode.parentNode.removeChild(video.parentNode);
    }
    
    console.log(`[WEBRTC] Cleaned up connection for ${userId}`);
  }
  
  async callUser(userId) {
    const pc = await this.createPeerConnection(userId);
    
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    
    this.socket.emit('webrtc_offer', {
      targetUserId: userId,
      offer: offer
    });
    
    console.log(`[WEBRTC] Calling user ${userId}`);
  }
  
  destroy() {
    // Stop all tracks
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
    }
    
    // Close all peer connections
    for (const [userId, pc] of this.peerConnections) {
      pc.close();
    }
    
    // Clear containers
    const container = document.getElementById('video-container');
    if (container) {
      container.innerHTML = '';
    }
    
    console.log('[WEBRTC] WebRTC manager destroyed');
  }
}

// Export for use in session workspace
window.WebRTCManager = WebRTCManager;
