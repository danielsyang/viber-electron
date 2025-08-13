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

import './index.css';

console.log('👋 This message is being logged by "renderer.ts", included via Vite');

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
      
      // Permission service methods
      checkScreenRecordingPermission: () => Promise<boolean>;
      checkMicrophonePermission: () => Promise<boolean>;
      requestScreenRecordingPermission: () => Promise<boolean>;
      requestMicrophonePermission: () => Promise<boolean>;
      requestAllPermissions: () => Promise<{screenRecording: boolean, microphone: boolean}>;
      checkAllPermissions: () => Promise<{screenRecording: boolean, microphone: boolean}>;
      hasAllPermissions: () => Promise<boolean>;
      attemptScreenRecordingPermission: () => Promise<boolean>;
    };
  }
}

// Screen Capture UI
class ScreenCaptureUI {
  private statusElement: HTMLElement | null = null;
  private controlsElement: HTMLElement | null = null;

  constructor() {
    this.initializeUI();
    this.setupEventListeners();
    this.updateStatus();
  }

  private initializeUI(): void {
    // Create status display
    this.statusElement = document.createElement('div');
    this.statusElement.id = 'capture-status';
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

    // Create controls
    this.controlsElement = document.createElement('div');
    this.controlsElement.id = 'capture-controls';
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
  }

  private setupEventListeners(): void {
    // Single screenshot
    document.getElementById('capture-single')?.addEventListener('click', async () => {
      try {
        console.log('Taking single screenshot...');
        const result = await window.electronAPI.captureScreenshot();
        if (result) {
          console.log('Screenshot saved:', result);
          this.updateStatus();
        } else {
          console.error('Failed to capture screenshot');
        }
      } catch (error) {
        console.error('Error capturing screenshot:', error);
      }
    });

    // Start continuous capture
    document.getElementById('start-capture')?.addEventListener('click', async () => {
      try {
        console.log('Starting continuous capture...');
        const result = await window.electronAPI.startCapture();
        if (result) {
          console.log('Continuous capture started');
          this.updateStatus();
        } else {
          console.error('Failed to start capture');
        }
      } catch (error) {
        console.error('Error starting capture:', error);
      }
    });

    // Stop continuous capture
    document.getElementById('stop-capture')?.addEventListener('click', async () => {
      try {
        console.log('Stopping continuous capture...');
        const result = await window.electronAPI.stopCapture();
        if (result) {
          console.log('Continuous capture stopped');
          this.updateStatus();
        } else {
          console.error('Failed to stop capture');
        }
      } catch (error) {
        console.error('Error stopping capture:', error);
      }
    });

    // Check permissions
    document.getElementById('check-permissions')?.addEventListener('click', async () => {
      try {
        console.log('Checking permissions...');
        const permissions = await window.electronAPI.checkAllPermissions();
        console.log('Permissions:', permissions);
        this.updateStatus();
      } catch (error) {
        console.error('Error checking permissions:', error);
      }
    });

    // Cleanup old images
    document.getElementById('cleanup-images')?.addEventListener('click', async () => {
      try {
        console.log('Cleaning up old images...');
        const deletedCount = await window.electronAPI.cleanupOldImages(7); // 7 days
        console.log(`Cleaned up ${deletedCount} old images`);
        this.updateStatus();
      } catch (error) {
        console.error('Error cleaning up images:', error);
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
          <div>Capturing: ${status.isCapturing ? 'Yes' : 'No'}</div>
          <div>Frames: ${status.frameCount}</div>
          <div>FPS: ${status.frameRate}</div>
          <div>Screen Permission: ${permissions.screenRecording ? '✓' : '✗'}</div>
          <div>Microphone Permission: ${permissions.microphone ? '✓' : '✗'}</div>
          <div>Images: ${images.length}</div>
        `;
      }
    } catch (error) {
      console.error('Error updating status:', error);
      if (this.statusElement) {
        this.statusElement.innerHTML = '<div><strong>Error updating status</strong></div>';
      }
    }
  }
}

// Initialize the UI when the page loads
document.addEventListener('DOMContentLoaded', () => {
  new ScreenCaptureUI();
});
