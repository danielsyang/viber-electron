/**
 * Renderer-side Audio Capture Implementation
 * Handles Web Audio API for microphone and system audio capture
 */

// Audio capture state
let audioContext: AudioContext | null = null;
let microphoneStream: MediaStream | null = null;
let microphoneSource: MediaStreamAudioSourceNode | null = null;
let processor: ScriptProcessorNode | null = null;
let isCapturing = false;
let audioChunks: Int16Array[] = [];
let frameCount = 0;
let audioLevel = 0;
let saveInterval: NodeJS.Timeout | null = null;
const SAVE_INTERVAL_MS = 30000; // Save every 30 seconds

/**
 * Initialize audio capture
 */
export async function initializeAudioCapture(): Promise<boolean> {
  try {
    console.log('Initializing audio capture...');
    
    // Create audio context
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    console.log('Audio capture initialized successfully');
    return true;
  } catch (error) {
    console.error('Error initializing audio capture:', error);
    return false;
  }
}

/**
 * Start microphone capture
 */
export async function startMicrophoneCapture(): Promise<boolean> {
  try {
    console.log('Starting microphone capture...');
    
    if (!audioContext) {
      console.error('Audio context not initialized');
      return false;
    }
    
    // Get microphone stream
    microphoneStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 44100
      },
      video: false
    });
    
    console.log('Microphone capture started');
    return true;
  } catch (error) {
    console.error('Error starting microphone capture:', error);
    return false;
  }
}

/**
 * Start system audio capture (macOS only)
 */
export async function startSystemAudioCapture(): Promise<boolean> {
  try {
    console.log('Starting system audio capture...');
    
    if (!audioContext) {
      console.error('Audio context not initialized');
      return false;
    }
    
    // On macOS, we can try to capture system audio
    // This requires special permissions and may not work in all browsers
    try {
      const systemStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          mandatory: {
            chromeMediaSource: 'desktop'
          }
        } as any,
        video: false
      });
      
      console.log('System audio capture started');
      return true;
    } catch (systemError) {
      console.warn('System audio capture not available:', systemError);
      console.log('Continuing with microphone only...');
      return false;
    }
  } catch (error) {
    console.error('Error starting system audio capture:', error);
    return false;
  }
}

/**
 * Start combined audio capture
 */
export async function startCombinedAudioCapture(): Promise<boolean> {
  try {
    console.log('Starting combined audio capture...');
    
    // Initialize audio context
    audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    // Get microphone stream
    microphoneStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 44100
      },
      video: false
    });
    
    // Create audio source from microphone
    microphoneSource = audioContext.createMediaStreamSource(microphoneStream);
    
    // Create script processor for audio processing
    processor = audioContext.createScriptProcessor(4096, 1, 1);
    
    // Set up audio processing
    processor.onaudioprocess = (event) => {
      if (!isCapturing) return;
      
      const inputBuffer = event.inputBuffer;
      const inputData = inputBuffer.getChannelData(0);
      
      // Convert to 16-bit PCM
      const pcmData = new Int16Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        pcmData[i] = Math.max(-32768, Math.min(32767, inputData[i] * 32768));
      }
      
      // Store audio data
      audioChunks.push(pcmData);
      frameCount++;
      
      // Calculate audio level
      audioLevel = calculateAudioLevel(pcmData);
      
      // Log every 50 frames to see if audio is being captured
      if (frameCount % 50 === 0) {
        console.log(`Audio capture: ${frameCount} frames, level: ${audioLevel}%, chunks: ${audioChunks.length}`);
      }
    };
    
    // Connect the audio graph
    microphoneSource.connect(processor);
    processor.connect(audioContext.destination);
    
    // Reset capture state
    isCapturing = true;
    audioChunks = [];
    frameCount = 0;
    audioLevel = 0;
    
    // Start periodic saving
    saveInterval = setInterval(() => {
      console.log(`Save interval triggered. isCapturing: ${isCapturing}, chunks: ${audioChunks.length}`);
      if (isCapturing && audioChunks.length > 0) {
        saveAudioChunk();
      } else {
        console.log('Not saving: isCapturing =', isCapturing, 'chunks =', audioChunks.length);
      }
    }, SAVE_INTERVAL_MS);
    
    console.log('Combined audio capture started successfully');
    return true;
  } catch (error) {
    console.error('Error starting combined audio capture:', error);
    return false;
  }
}

/**
 * Stop audio capture
 */
export function stopAudioCapture(): void {
  try {
    console.log('Stopping audio capture...');
    
    isCapturing = false;
    
    // Log capture statistics
    console.log(`Audio capture stopped. Captured ${frameCount} frames, ${audioChunks.length} chunks`);
    
    // Stop save interval
    if (saveInterval) {
      clearInterval(saveInterval);
      saveInterval = null;
    }
    
    // Save any remaining audio data before clearing
    if (audioChunks.length > 0) {
      console.log('Saving final audio chunk...');
      saveAudioChunk();
    }
    
    // Stop microphone stream
    if (microphoneStream) {
      microphoneStream.getTracks().forEach(track => track.stop());
      microphoneStream = null;
    }
    
    // Disconnect audio sources
    if (microphoneSource) {
      microphoneSource.disconnect();
      microphoneSource = null;
    }
    
    // Disconnect processor
    if (processor) {
      processor.disconnect();
      processor = null;
    }
    
    // Close audio context
    if (audioContext) {
      audioContext.close();
      audioContext = null;
    }
    
    // Clear audio data
    audioChunks = [];
    frameCount = 0;
    audioLevel = 0;
    
    console.log('Audio capture stopped');
  } catch (error) {
    console.error('Error stopping audio capture:', error);
  }
}

/**
 * Get available audio devices
 */
export async function getAudioDevices(): Promise<MediaDeviceInfo[]> {
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter(device => device.kind === 'audioinput');
  } catch (error) {
    console.error('Error getting audio devices:', error);
    return [];
  }
}

/**
 * Calculate audio level from PCM data
 */
function calculateAudioLevel(pcmData: Int16Array): number {
  try {
    let sum = 0;
    for (let i = 0; i < pcmData.length; i++) {
      sum += pcmData[i] * pcmData[i];
    }
    const rms = Math.sqrt(sum / pcmData.length);
    const level = Math.min(100, (rms / 32767) * 100);
    return Math.round(level);
  } catch (error) {
    console.error('Error calculating audio level:', error);
    return 0;
  }
}

/**
 * Save current audio chunk to file
 */
export function saveAudioChunk(): void {
  try {
    console.log('saveAudioChunk called with', audioChunks.length, 'chunks');
    
    if (audioChunks.length === 0) {
      console.log('No audio data to save');
      return;
    }

    console.log('Saving audio chunk...');

    // Combine all audio chunks
    const totalLength = audioChunks.reduce((sum, chunk) => sum + chunk.length, 0);
    const combinedData = new Int16Array(totalLength);
    
    let offset = 0;
    for (const chunk of audioChunks) {
      combinedData.set(chunk, offset);
      offset += chunk.length;
    }

    // Convert to WAV format (simpler than MP3 for now)
    const wavBuffer = createWAVBuffer(combinedData, 44100, 1);
    
    // Convert ArrayBuffer to Uint8Array for IPC
    const uint8Array = new Uint8Array(wavBuffer);
    const audioData = Array.from(uint8Array);
    
    // Generate filename with timestamp
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `${timestamp}_audio_capture.wav`;
    
    // Send audio data to main process for saving
    if (window.electronAPI && window.electronAPI.saveAudioFile) {
      window.electronAPI.saveAudioFile(filename, audioData)
        .then((result: any) => {
          if (result.success) {
            console.log(`Audio chunk saved as ${filename} in app data folder`);
          } else {
            console.error('Failed to save audio file:', result.error);
          }
        })
        .catch((error: any) => {
          console.error('Error saving audio file:', error);
        });
    } else {
      console.error('electronAPI.saveAudioFile not available');
    }
    
    // Clear audio chunks after saving
    audioChunks = [];
    
  } catch (error) {
    console.error('Error saving audio chunk:', error);
  }
}

/**
 * Create WAV buffer from PCM data
 */
function createWAVBuffer(pcmData: Int16Array, sampleRate: number, channels: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + pcmData.length * 2);
  const view = new DataView(buffer);
  
  // WAV header
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };
  
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + pcmData.length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, pcmData.length * 2, true);
  
  // Write PCM data
  let offset = 44;
  for (let i = 0; i < pcmData.length; i++) {
    view.setInt16(offset, pcmData[i], true);
    offset += 2;
  }
  
  return buffer;
}

/**
 * Get current audio level
 */
export function getAudioLevel(): number {
  return audioLevel;
}

/**
 * Check if audio capture is active
 */
export function isAudioCapturing(): boolean {
  return isCapturing;
}
