import { desktopCapturer, app, screen } from "electron";
import * as fs from "fs";
import * as path from "path";

/**
 * Screen Capture Service
 * Handles screen capture functionality using Electron's desktopCapturer API
 */
export class ScreenCaptureService {
  private static instance: ScreenCaptureService;
  private isCapturing = false;
  private captureInterval: NodeJS.Timeout | null = null;
  private frameCount = 0;
  private readonly frameRate: number = 30; // 30 FPS
  private readonly captureDelay: number = 1000 / this.frameRate; // ~33ms between captures
  private readonly imageFormat: string = "png";
  private readonly imagesDir: string;

  /**
   * Get singleton instance of ScreenCaptureService
   */
  public static getInstance(): ScreenCaptureService {
    if (!ScreenCaptureService.instance) {
      ScreenCaptureService.instance = new ScreenCaptureService();
    }
    return ScreenCaptureService.instance;
  }

  constructor() {
    // Create images directory in app data
    this.imagesDir = path.join(app.getPath("userData"), "images");
    this.ensureImagesDirectory();
  }

  /**
   * Ensure the images directory exists
   */
  private ensureImagesDirectory(): void {
    try {
      if (!fs.existsSync(this.imagesDir)) {
        fs.mkdirSync(this.imagesDir, { recursive: true });
        console.log(`Created images directory: ${this.imagesDir}`);
      }
    } catch (error) {
      console.error("Error creating images directory:", error);
    }
  }

  /**
   * Get primary display sources for screen capture
   * @returns Promise<Electron.DesktopCapturerSource[]> - Available screen sources
   */
  public async getScreenSources(): Promise<Electron.DesktopCapturerSource[]> {
    try {
      console.log("Getting screen sources...");

      // Get the primary display dimensions
      const primaryDisplay = screen.getPrimaryDisplay();
      const { width, height } = primaryDisplay.size;
      
      console.log(`Primary display dimensions: ${width}x${height}`);

      // Get all screen sources with full screen resolution
      const sources = await desktopCapturer.getSources({
        types: ["screen"],
        thumbnailSize: { width, height }, // Use actual screen dimensions
      });

      console.log(
        `Found ${sources.length} screen sources:`,
        sources.map((s) => s.name)
      );
      return sources;
    } catch (error) {
      console.error("Error getting screen sources:", error);
      return [];
    }
  }

  /**
   * Capture a single screenshot of the primary display
   * @returns Promise<string | null> - Path to saved image or null if failed
   */
  public async captureScreenshot(): Promise<string | null> {
    try {
      console.log("Capturing screenshot...");

      // Get screen sources
      const sources = await this.getScreenSources();
      if (sources.length === 0) {
        console.error("No screen sources found");
        return null;
      }

      // Use the primary display (first source)
      const primarySource = sources[0];
      console.log(`Capturing from source: ${primarySource.name}`);

      // Get the thumbnail from the source (this is the actual screenshot)
      const thumbnail = primarySource.thumbnail;
      if (!thumbnail) {
        console.error("No thumbnail available from screen source");
        return null;
      }

      // Convert thumbnail to buffer
      const buffer = thumbnail.toPNG();

      // Generate filename with timestamp and metadata
      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const filename = `${timestamp}_image_captured.${this.imageFormat}`;
      const filepath = path.join(this.imagesDir, filename);

      // Save the image
      fs.writeFileSync(filepath, buffer);

      // Add metadata to a separate JSON file
      const metadata = {
        timestamp: new Date().toISOString(),
        frameNumber: ++this.frameCount,
        sourceName: primarySource.name,
        sourceId: primarySource.id,
        imageFormat: this.imageFormat,
        fileSize: buffer.length,
        resolution: {
          width: thumbnail.getSize().width,
          height: thumbnail.getSize().height,
        },
        captureMethod: "desktopCapturer",
        platform: process.platform,
      };

      const metadataPath = filepath.replace(
        `.${this.imageFormat}`,
        "_metadata.json"
      );
      fs.writeFileSync(metadataPath, JSON.stringify(metadata, null, 2));

      console.log(`Screenshot saved: ${filepath}`);
      console.log(`Metadata saved: ${metadataPath}`);

      return filepath;
    } catch (error) {
      console.error("Error capturing screenshot:", error);
      return null;
    }
  }

  /**
   * Start continuous screen capture
   * @returns Promise<boolean> - true if capture started successfully
   */
  public async startCapture(): Promise<boolean> {
    try {
      if (this.isCapturing) {
        console.log("Screen capture is already running");
        return true;
      }

      console.log("Starting screen capture...");
      this.isCapturing = true;
      this.frameCount = 0;

      // Start capture interval
      this.captureInterval = setInterval(async () => {
        if (!this.isCapturing) {
          return;
        }

        try {
          await this.captureScreenshot();
        } catch (error) {
          console.error("Error during capture interval:", error);
          // Continue capturing even if one frame fails
        }
      }, this.captureDelay);

      console.log(`Screen capture started at ${this.frameRate} FPS`);
      return true;
    } catch (error) {
      console.error("Error starting screen capture:", error);
      this.isCapturing = false;
      return false;
    }
  }

  /**
   * Stop continuous screen capture
   * @returns Promise<boolean> - true if capture stopped successfully
   */
  public async stopCapture(): Promise<boolean> {
    try {
      if (!this.isCapturing) {
        console.log("Screen capture is not running");
        return true;
      }

      console.log("Stopping screen capture...");
      this.isCapturing = false;

      if (this.captureInterval) {
        clearInterval(this.captureInterval);
        this.captureInterval = null;
      }

      console.log(
        `Screen capture stopped. Total frames captured: ${this.frameCount}`
      );
      return true;
    } catch (error) {
      console.error("Error stopping screen capture:", error);
      return false;
    }
  }

  /**
   * Pause screen capture (temporarily stop)
   * @returns Promise<boolean> - true if capture paused successfully
   */
  public async pauseCapture(): Promise<boolean> {
    try {
      if (!this.isCapturing) {
        console.log("Screen capture is not running");
        return false;
      }

      console.log("Pausing screen capture...");
      this.isCapturing = false;

      if (this.captureInterval) {
        clearInterval(this.captureInterval);
        this.captureInterval = null;
      }

      console.log("Screen capture paused");
      return true;
    } catch (error) {
      console.error("Error pausing screen capture:", error);
      return false;
    }
  }

  /**
   * Resume screen capture (after pause)
   * @returns Promise<boolean> - true if capture resumed successfully
   */
  public async resumeCapture(): Promise<boolean> {
    try {
      if (this.isCapturing) {
        console.log("Screen capture is already running");
        return true;
      }

      console.log("Resuming screen capture...");
      return await this.startCapture();
    } catch (error) {
      console.error("Error resuming screen capture:", error);
      return false;
    }
  }

  /**
   * Get capture status
   * @returns Object with capture status information
   */
  public getCaptureStatus(): {
    isCapturing: boolean;
    frameCount: number;
    frameRate: number;
    imagesDirectory: string;
  } {
    return {
      isCapturing: this.isCapturing,
      frameCount: this.frameCount,
      frameRate: this.frameRate,
      imagesDirectory: this.imagesDir,
    };
  }

  /**
   * Get list of captured images
   * @returns Promise<string[]> - Array of image file paths
   */
  public async getCapturedImages(): Promise<string[]> {
    try {
      const files = fs.readdirSync(this.imagesDir);
      return files
        .filter((file) => file.endsWith(`.${this.imageFormat}`))
        .map((file) => path.join(this.imagesDir, file))
        .sort();
    } catch (error) {
      console.error("Error getting captured images:", error);
      return [];
    }
  }

  /**
   * Clean up old captured images
   * @param maxAgeInDays - Maximum age of images to keep (default: 7 days)
   * @returns Promise<number> - Number of files deleted
   */
  public async cleanupOldImages(maxAgeInDays = 7): Promise<number> {
    try {
      const files = await this.getCapturedImages();
      const cutoffTime = Date.now() - maxAgeInDays * 24 * 60 * 60 * 1000;
      let deletedCount = 0;

      for (const file of files) {
        const stats = fs.statSync(file);
        if (stats.mtime.getTime() < cutoffTime) {
          fs.unlinkSync(file);

          // Also delete metadata file if it exists
          const metadataFile = file.replace(
            `.${this.imageFormat}`,
            "_metadata.json"
          );
          if (fs.existsSync(metadataFile)) {
            fs.unlinkSync(metadataFile);
          }

          deletedCount++;
        }
      }

      console.log(`Cleaned up ${deletedCount} old image files`);
      return deletedCount;
    } catch (error) {
      console.error("Error cleaning up old images:", error);
      return 0;
    }
  }
}

// Export singleton instance
export const screenCaptureService = ScreenCaptureService.getInstance();
