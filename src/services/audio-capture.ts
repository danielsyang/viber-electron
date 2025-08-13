import { app } from "electron";
import * as fs from "fs";
import * as path from "path";

/**
 * Audio Capture Service
 * Handles audio capture functionality combining system audio and microphone input
 */
export class AudioCaptureService {
  private static instance: AudioCaptureService;
  private isCapturing = false;
  private captureInterval: NodeJS.Timeout | null = null;
  private audioChunks: Buffer[] = [];
  private audioContext: AudioContext | null = null;
  private mediaStream: MediaStream | null = null;
  private audioProcessor: ScriptProcessorNode | null = null;
  private frameCount = 0;
  private readonly sampleRate = 44100; // 44.1kHz - good quality
  private readonly audioFormat = "mp3";
  private readonly audioDir: string;
  private readonly maxAudioDuration = 30000; // 30 seconds per file
  private currentAudioStartTime = 0;

  /**
   * Get singleton instance of AudioCaptureService
   */
  public static getInstance(): AudioCaptureService {
    if (!AudioCaptureService.instance) {
      AudioCaptureService.instance = new AudioCaptureService();
    }
    return AudioCaptureService.instance;
  }

  constructor() {
    // Create audio directory in app data
    this.audioDir = path.join(app.getPath("userData"), "audio");
    this.ensureAudioDirectory();
  }

  /**
   * Ensure the audio directory exists
   */
  private ensureAudioDirectory(): void {
    try {
      if (!fs.existsSync(this.audioDir)) {
        fs.mkdirSync(this.audioDir, { recursive: true });
        console.log(`Created audio directory: ${this.audioDir}`);
      }
    } catch (error) {
      console.error("Error creating audio directory:", error);
    }
  }

  /**
   * Get available audio devices
   * @returns Promise<MediaDeviceInfo[]> - Available audio input devices
   */
  public async getAudioDevices(): Promise<MediaDeviceInfo[]> {
    try {
      console.log("Getting audio devices...");

      // This will be called from renderer process
      // For now, return empty array - will be implemented in renderer
      return [];
    } catch (error) {
      console.error("Error getting audio devices:", error);
      return [];
    }
  }

  /**
   * Start audio capture (combines system audio and microphone)
   * @returns Promise<boolean> - true if capture started successfully
   */
  public async startCapture(): Promise<boolean> {
    try {
      if (this.isCapturing) {
        console.log("Audio capture is already running");
        return true;
      }

      console.log("Starting audio capture...");
      this.isCapturing = true;
      this.frameCount = 0;
      this.audioChunks = [];
      this.currentAudioStartTime = Date.now();

      // Start capture interval for saving audio files
      this.captureInterval = setInterval(async () => {
        if (!this.isCapturing) {
          return;
        }

        try {
          await this.saveAudioChunk();
        } catch (error) {
          console.error("Error during audio capture interval:", error);
          // Continue capturing even if one chunk fails
        }
      }, this.maxAudioDuration);

      console.log(`Audio capture started at ${this.sampleRate}Hz`);
      return true;
    } catch (error) {
      console.error("Error starting audio capture:", error);
      this.isCapturing = false;
      return false;
    }
  }

  /**
   * Stop audio capture
   * @returns Promise<boolean> - true if capture stopped successfully
   */
  public async stopCapture(): Promise<boolean> {
    try {
      if (!this.isCapturing) {
        console.log("Audio capture is not running");
        return true;
      }

      console.log("Stopping audio capture...");
      this.isCapturing = false;

      if (this.captureInterval) {
        clearInterval(this.captureInterval);
        this.captureInterval = null;
      }

      // Save any remaining audio data
      if (this.audioChunks.length > 0) {
        await this.saveAudioChunk();
      }

      console.log(
        `Audio capture stopped. Total frames captured: ${this.frameCount}`
      );
      return true;
    } catch (error) {
      console.error("Error stopping audio capture:", error);
      return false;
    }
  }

  /**
   * Pause audio capture (temporarily stop)
   * @returns Promise<boolean> - true if capture paused successfully
   */
  public async pauseCapture(): Promise<boolean> {
    try {
      if (!this.isCapturing) {
        console.log("Audio capture is not running");
        return false;
      }

      console.log("Pausing audio capture...");
      this.isCapturing = false;

      if (this.captureInterval) {
        clearInterval(this.captureInterval);
        this.captureInterval = null;
      }

      console.log("Audio capture paused");
      return true;
    } catch (error) {
      console.error("Error pausing audio capture:", error);
      return false;
    }
  }

  /**
   * Resume audio capture (after pause)
   * @returns Promise<boolean> - true if capture resumed successfully
   */
  public async resumeCapture(): Promise<boolean> {
    try {
      if (this.isCapturing) {
        console.log("Audio capture is already running");
        return true;
      }

      console.log("Resuming audio capture...");
      return await this.startCapture();
    } catch (error) {
      console.error("Error resuming audio capture:", error);
      return false;
    }
  }

  /**
   * Save current audio chunk to file
   * @returns Promise<string | null> - Path to saved audio file or null if failed
   */
  private async saveAudioChunk(): Promise<string | null> {
    try {
      if (this.audioChunks.length === 0) {
        return null;
      }

      console.log("Saving audio chunk...");

      // Combine all audio chunks
      const combinedBuffer = Buffer.concat(this.audioChunks);

      // Generate filename with timestamp and metadata
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const filename = `${timestamp}_audio_capture.${this.audioFormat}`;
      const filepath = path.join(this.audioDir, filename);

      // For now, save as raw PCM data (we'll implement MP3 conversion later)
      // In a real implementation, you'd convert to MP3 here
      fs.writeFileSync(filepath, combinedBuffer);

      // Add metadata to a separate JSON file
      const metadata = {
        timestamp: new Date().toISOString(),
        frameNumber: ++this.frameCount,
        audioFormat: this.audioFormat,
        sampleRate: this.sampleRate,
        fileSize: combinedBuffer.length,
        duration: this.maxAudioDuration / 1000, // seconds
        channels: 2, // stereo
        captureMethod: "combined_audio",
        platform: process.platform,
        audioSources: ["system_audio", "microphone"],
      };

      const metadataPath = filepath.replace(
        `.${this.audioFormat}`,
        "_metadata.json"
      );
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

      console.log(`Audio chunk saved: ${filepath}`);
      console.log(`Metadata saved: ${metadataPath}`);

      // Clear audio chunks for next recording
      this.audioChunks = [];
      this.currentAudioStartTime = Date.now();

      return filepath;
    } catch (error) {
      console.error("Error saving audio chunk:", error);
      return null;
    }
  }

  /**
   * Add audio data to the current chunk
   * @param audioData - Audio data buffer
   */
  public addAudioData(audioData: Buffer): void {
    if (this.isCapturing) {
      this.audioChunks.push(audioData);
    }
  }

  /**
   * Get audio level from current audio data
   * @returns number - Audio level (0-100)
   */
  public getAudioLevel(): number {
    try {
      if (this.audioChunks.length === 0) {
        return 0;
      }

      // Calculate RMS (Root Mean Square) for audio level
      const combinedBuffer = Buffer.concat(this.audioChunks);
      let sum = 0;

      for (let i = 0; i < combinedBuffer.length; i += 2) {
        const sample = combinedBuffer.readInt16LE(i);
        sum += sample * sample;
      }

      const rms = Math.sqrt(sum / (combinedBuffer.length / 2));
      const level = Math.min(100, (rms / 32767) * 100); // Normalize to 0-100

      return Math.round(level);
    } catch (error) {
      console.error("Error calculating audio level:", error);
      return 0;
    }
  }

  /**
   * Get capture status
   * @returns Object with capture status information
   */
  public getCaptureStatus(): {
    isCapturing: boolean;
    frameCount: number;
    sampleRate: number;
    audioDirectory: string;
    audioLevel: number;
  } {
    return {
      isCapturing: this.isCapturing,
      frameCount: this.frameCount,
      sampleRate: this.sampleRate,
      audioDirectory: this.audioDir,
      audioLevel: this.getAudioLevel(),
    };
  }

  /**
   * Get list of captured audio files
   * @returns Promise<string[]> - Array of audio file paths
   */
  public async getCapturedAudioFiles(): Promise<string[]> {
    try {
      const files = fs.readdirSync(this.audioDir);
      return files
        .filter((file) => file.endsWith(`.${this.audioFormat}`))
        .map((file) => path.join(this.audioDir, file))
        .sort();
    } catch (error) {
      console.error("Error getting captured audio files:", error);
      return [];
    }
  }

  /**
   * Convert audio format (placeholder for MP3 conversion)
   * @param inputBuffer - Input audio buffer
   * @param format - Target format
   * @returns Promise<Buffer> - Converted audio buffer
   */
  private async convertAudioFormat(
    inputBuffer: Buffer,
    format: string
  ): Promise<Buffer> {
    try {
      // This is a placeholder - in a real implementation, you'd use a library like:
      // - lamejs for MP3 encoding
      // - ffmpeg for various formats
      // - node-wav for WAV processing

      console.log(`Converting audio to ${format} format...`);

      // For now, just return the input buffer
      // TODO: Implement actual audio format conversion
      return inputBuffer;
    } catch (error) {
      console.error("Error converting audio format:", error);
      return inputBuffer;
    }
  }
}

// Export singleton instance
export const audioCaptureService = AudioCaptureService.getInstance();
