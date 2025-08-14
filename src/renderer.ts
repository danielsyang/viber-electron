/**
 * This file will automatically be loaded by vite and run in the "renderer" context.
 * To learn more about the differences between the "main" and the "renderer" context in
 * Electron, visit:
 *
 * https://electronjs.org/docs/tutorial/process-model
 *
 * By default, Node.js integration in this file is disabled. When enabling Node.js integration
 * in a renderer process, please be aware of potential security implications. You can read
 * more about security risks here:
 *
 * https://electronjs.org/docs/tutorial/security
 *
 * To enable Node.js integration in this file, open up `main.ts` and enable the `nodeIntegration`
 * flag:
 *
 * ```
 *  // Create the browser window.
 *  mainWindow = new BrowserWindow({
 *    width: 800,
 *    height: 600,
 *    webPreferences: {
 *      nodeIntegration: true
 *    }
 *  });
 * ```
 */

import "./index.css";
import {
  startCombinedAudioCapture,
  stopAudioCapture,
  getAudioDevices,
  getAudioLevel,
} from "./renderer-audio";

console.log(
  '👋 This message is being logged by "renderer.ts", included via Vite'
);

// Declare the electronAPI interface
declare global {
  interface Window {
    electronAPI: {
      // Screen capture APIs
      captureFrame: (dataURL: string) => void;
      getScreenSources: () => Promise<any[]>;
      captureScreenshot: () => Promise<string | null>;
      startCapture: () => Promise<boolean>;
      stopCapture: () => Promise<boolean>;
      pauseCapture: () => Promise<boolean>;
      resumeCapture: () => Promise<boolean>;
      getCaptureStatus: () => Promise<any>;
      getCapturedImages: () => Promise<string[]>;
      cleanupOldImages: (maxAgeInDays: number) => Promise<number>;

      startAudioCapture: () => Promise<boolean>;
      stopAudioCapture: () => Promise<boolean>;
      pauseAudioCapture: () => Promise<boolean>;
      resumeAudioCapture: () => Promise<boolean>;
      getAudioCaptureStatus: () => Promise<any>;
      getCapturedAudioFiles: () => Promise<string[]>;
      getAudioDevices: () => Promise<any[]>;

      // Permission service methods
      checkScreenRecordingPermission: () => Promise<boolean>;
      checkMicrophonePermission: () => Promise<boolean>;
      requestScreenRecordingPermission: () => Promise<boolean>;
      requestMicrophonePermission: () => Promise<boolean>;
      requestAllPermissions: () => Promise<{
        screenRecording: boolean;
        microphone: boolean;
      }>;
      checkAllPermissions: () => Promise<{
        screenRecording: boolean;
        microphone: boolean;
      }>;
      hasAllPermissions: () => Promise<boolean>;
      attemptScreenRecordingPermission: () => Promise<boolean>;

      // OpenAI API key management
      getOpenAIAPIKey: () => Promise<string | undefined>;
      hasOpenAIAPIKey: () => Promise<boolean>;
      initializeOpenAIClient: () => Promise<boolean>;

      // OpenAI response generation
      generateOpenAIResponse: (
        context: string,
        prompt: string
      ) => Promise<{ success: boolean; response?: string; error?: string }>;
      generateOpenAIStreamingResponse: (
        context: string,
        prompt: string
      ) => Promise<{ success: boolean; response?: string; error?: string }>;
    };
  }
}

// Screen Capture UI
class ScreenCaptureUI {
  private statusElement: HTMLElement | null = null;
  private controlsElement: HTMLElement | null = null;
  private audioStatusElement: HTMLElement | null = null;
  private audioControlsElement: HTMLElement | null = null;

  constructor() {
    this.initializeUI();
    this.setupEventListeners();
    this.updateStatus();
    this.updateAudioStatus();
    this.checkOpenAIStatus();
  }

  private initializeUI(): void {
    // Create screen capture status display
    this.statusElement = document.createElement("div");
    this.statusElement.id = "capture-status";
    this.statusElement.style.cssText = `
      position: fixed;
      top: 10px;
      right: 10px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 10px;
      border-radius: 5px;
      font-family: Arial, sans-serif;
      font-size: 12px;
      z-index: 1000;
    `;
    document.body.appendChild(this.statusElement);

    // Create screen capture controls
    this.controlsElement = document.createElement("div");
    this.controlsElement.id = "capture-controls";
    this.controlsElement.style.cssText = `
      position: fixed;
      top: 60px;
      right: 10px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 10px;
      border-radius: 5px;
      font-family: Arial, sans-serif;
      font-size: 12px;
      z-index: 1000;
    `;
    this.controlsElement.innerHTML = `
      <div style="margin-bottom: 10px;">
        <button id="capture-single" style="margin-right: 5px; padding: 5px 10px;">Single Shot</button>
        <button id="start-capture" style="margin-right: 5px; padding: 5px 10px;">Start Capture</button>
        <button id="stop-capture" style="margin-right: 5px; padding: 5px 10px;">Stop Capture</button>
      </div>
      <div>
        <button id="check-permissions" style="margin-right: 5px; padding: 5px 10px;">Check Permissions</button>
        <button id="cleanup-images" style="padding: 5px 10px;">Cleanup Old</button>
      </div>
    `;
    document.body.appendChild(this.controlsElement);

    // Create audio capture status display
    this.audioStatusElement = document.createElement("div");
    this.audioStatusElement.id = "audio-capture-status";
    this.audioStatusElement.style.cssText = `
      position: fixed;
      top: 10px;
      left: 10px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 10px;
      border-radius: 5px;
      font-family: Arial, sans-serif;
      font-size: 12px;
      z-index: 1000;
    `;
    document.body.appendChild(this.audioStatusElement);

    // Create audio capture controls
    this.audioControlsElement = document.createElement("div");
    this.audioControlsElement.id = "audio-capture-controls";
    this.audioControlsElement.style.cssText = `
      position: fixed;
      top: 60px;
      left: 10px;
      background: rgba(0, 0, 0, 0.8);
      color: white;
      padding: 10px;
      border-radius: 5px;
      font-family: Arial, sans-serif;
      font-size: 12px;
      z-index: 1000;
    `;
    this.audioControlsElement.innerHTML = `
      <div style="margin-bottom: 10px;">
        <button id="start-audio-capture" style="margin-right: 5px; padding: 5px 10px;">Start Audio</button>
        <button id="stop-audio-capture" style="margin-right: 5px; padding: 5px 10px;">Stop Audio</button>
      </div>
      <div>
        <button id="get-audio-devices" style="margin-right: 5px; padding: 5px 10px;">Get Devices</button>
        <button id="check-audio-status" style="padding: 5px 10px;">Check Status</button>
      </div>
    `;
    document.body.appendChild(this.audioControlsElement);
  }

  private setupEventListeners(): void {
    // Screen capture event listeners
    document
      .getElementById("capture-single")
      ?.addEventListener("click", async () => {
        try {
          console.log("Taking single screenshot...");
          const result = await window.electronAPI.captureScreenshot();
          if (result) {
            console.log("Screenshot saved:", result);
            this.updateStatus();
          } else {
            console.error("Failed to capture screenshot");
          }
        } catch (error) {
          console.error("Error capturing screenshot:", error);
        }
      });

    document
      .getElementById("start-capture")
      ?.addEventListener("click", async () => {
        try {
          console.log("Starting continuous capture...");
          const result = await window.electronAPI.startCapture();
          if (result) {
            console.log("Continuous capture started");
            this.updateStatus();
          } else {
            console.error("Failed to start capture");
          }
        } catch (error) {
          console.error("Error starting capture:", error);
        }
      });

    document
      .getElementById("stop-capture")
      ?.addEventListener("click", async () => {
        try {
          console.log("Stopping continuous capture...");
          const result = await window.electronAPI.stopCapture();
          if (result) {
            console.log("Continuous capture stopped");
            this.updateStatus();
          } else {
            console.error("Failed to stop capture");
          }
        } catch (error) {
          console.error("Error stopping capture:", error);
        }
      });

    document
      .getElementById("check-permissions")
      ?.addEventListener("click", async () => {
        try {
          console.log("Checking permissions...");
          const permissions = await window.electronAPI.checkAllPermissions();
          console.log("Permissions:", permissions);
          this.updateStatus();
        } catch (error) {
          console.error("Error checking permissions:", error);
        }
      });

    document
      .getElementById("cleanup-images")
      ?.addEventListener("click", async () => {
        try {
          console.log("Cleaning up old images...");
          const deletedCount = await window.electronAPI.cleanupOldImages(7); // 7 days
          console.log(`Cleaned up ${deletedCount} old images`);
          this.updateStatus();
        } catch (error) {
          console.error("Error cleaning up images:", error);
        }
      });

    // Audio capture event listeners
    document
      .getElementById("start-audio-capture")
      ?.addEventListener("click", async () => {
        try {
          console.log("Starting audio capture...");
          const result = await startCombinedAudioCapture();
          if (result) {
            console.log("Audio capture started");
            this.updateAudioStatus();

            // Start periodic status updates
            this.startAudioStatusUpdates();
          } else {
            console.error("Failed to start audio capture");
          }
        } catch (error) {
          console.error("Error starting audio capture:", error);
        }
      });

    document
      .getElementById("stop-audio-capture")
      ?.addEventListener("click", async () => {
        try {
          console.log("Stopping audio capture...");
          stopAudioCapture();
          console.log("Audio capture stopped");
          this.updateAudioStatus();
        } catch (error) {
          console.error("Error stopping audio capture:", error);
        }
      });

    document
      .getElementById("get-audio-devices")
      ?.addEventListener("click", async () => {
        try {
          console.log("Getting audio devices...");
          const devices = await getAudioDevices();
          console.log("Audio devices:", devices);
          this.updateAudioStatus();
        } catch (error) {
          console.error("Error getting audio devices:", error);
        }
      });

    document
      .getElementById("check-audio-status")
      ?.addEventListener("click", async () => {
        try {
          console.log("Checking audio status...");
          const status = await window.electronAPI.getAudioCaptureStatus();
          console.log("Audio status:", status);
          this.updateAudioStatus();
        } catch (error) {
          console.error("Error checking audio status:", error);
        }
      });
  }

  private async updateStatus(): Promise<void> {
    try {
      const status = await window.electronAPI.getCaptureStatus();
      const permissions = await window.electronAPI.checkAllPermissions();
      const images = await window.electronAPI.getCapturedImages();

      if (this.statusElement) {
        this.statusElement.innerHTML = `
          <div><strong>Screen Capture Status</strong></div>
          <div>Capturing: ${status.isCapturing ? "Yes" : "No"}</div>
          <div>Frames: ${status.frameCount}</div>
          <div>FPS: ${status.frameRate}</div>
          <div>Screen Permission: ${permissions.screenRecording ? "✓" : "✗"}</div>
          <div>Microphone Permission: ${permissions.microphone ? "✓" : "✗"}</div>
          <div>Images: ${images.length}</div>
        `;
      }
    } catch (error) {
      console.error("Error updating status:", error);
      if (this.statusElement) {
        this.statusElement.innerHTML =
          "<div><strong>Error updating status</strong></div>";
      }
    }
  }

  private async updateAudioStatus(): Promise<void> {
    try {
      const status = await window.electronAPI.getAudioCaptureStatus();
      const audioFiles = await window.electronAPI.getCapturedAudioFiles();
      const audioLevel = getAudioLevel();

      if (this.audioStatusElement) {
        this.audioStatusElement.innerHTML = `
          <div><strong>Audio Capture Status</strong></div>
          <div>Capturing: ${status.isCapturing ? "Yes" : "No"}</div>
          <div>Frames: ${status.frameCount}</div>
          <div>Sample Rate: ${status.sampleRate}Hz</div>
          <div>Audio Level: ${audioLevel}%</div>
          <div>Audio Files: ${audioFiles.length}</div>
        `;
      }
    } catch (error) {
      console.error("Error updating audio status:", error);
      if (this.audioStatusElement) {
        this.audioStatusElement.innerHTML =
          "<div><strong>Error updating audio status</strong></div>";
      }
    }
  }

  private async checkOpenAIStatus(): Promise<void> {
    try {
      const hasAPIKey = await window.electronAPI.hasOpenAIAPIKey();
      const isInitialized = await window.electronAPI.initializeOpenAIClient();

      console.log("OpenAI Status:", { hasAPIKey, isInitialized });

      if (hasAPIKey && isInitialized) {
        console.log("OpenAI API key found and client ready");

        // Test OpenAI response generation with sample context
        await this.testOpenAIResponse();
      } else {
        console.warn("OpenAI API key not found or client not initialized");
      }
    } catch (error) {
      console.error("Error checking OpenAI status:", error);
    }
  }

  private async testOpenAIResponse(): Promise<void> {
    try {
      console.log("Testing OpenAI response generation...");

      const sampleContext =
        "Screen capture shows a code editor with TypeScript files. Audio transcript: 'I need help with this function implementation.'";
      const samplePrompt = "What can you see in the context?";

      const result = await window.electronAPI.generateOpenAIResponse(
        sampleContext,
        samplePrompt
      );

      if (result.success && result.response) {
        console.log("OpenAI test response:", result.response);
      } else {
        console.error("OpenAI test failed:", result.error);
      }
    } catch (error) {
      console.error("Error testing OpenAI response:", error);
    }
  }

  private startAudioStatusUpdates(): void {
    // Update audio status every 100ms for real-time audio level display
    setInterval(() => {
      this.updateAudioStatus();
    }, 100);
  }
}

// Initialize the UI when the page loads
document.addEventListener("DOMContentLoaded", () => {
  new ScreenCaptureUI();
});
