import { systemPreferences, dialog } from "electron";

/**
 * Permissions Service for macOS
 * Handles screen recording and audio capture permissions
 */
export class PermissionsService {
  private static instance: PermissionsService;

  /**
   * Get singleton instance of PermissionsService
   */
  public static getInstance(): PermissionsService {
    if (!PermissionsService.instance) {
      PermissionsService.instance = new PermissionsService();
    }
    return PermissionsService.instance;
  }

  /**
   * Check if screen recording permission is granted
   * @returns Promise<boolean> - true if permission is granted
   */
  public async checkScreenRecordingPermission(): Promise<boolean> {
    try {
      // On macOS, we can check screen recording permission using systemPreferences
      if (process.platform === "darwin") {
        return systemPreferences.getMediaAccessStatus("screen") === "granted";
      }
      return false;
    } catch (error) {
      console.error("Error checking screen recording permission:", error);
      return false;
    }
  }

  /**
   * Check if microphone permission is granted
   * @returns Promise<boolean> - true if permission is granted
   */
  public async checkMicrophonePermission(): Promise<boolean> {
    try {
      if (process.platform === "darwin") {
        return (
          systemPreferences.getMediaAccessStatus("microphone") === "granted"
        );
      }
      return false;
    } catch (error) {
      console.error("Error checking microphone permission:", error);
      return false;
    }
  }

  /**
   * Request screen recording permission
   * @returns Promise<boolean> - true if permission was granted
   */
  public async requestScreenRecordingPermission(): Promise<boolean> {
    try {
      if (process.platform === "darwin") {
        // Check current permission status first
        const granted = await this.checkScreenRecordingPermission();
        if (granted) {
          return true;
        }

        // On macOS, screen recording permission requires a screen capture attempt
        // to trigger the system permission dialog. We can't request it programmatically.
        // Show dialog explaining this to the user
        const result = await dialog.showMessageBox({
          type: "info",
          title: "Screen Recording Permission Required",
          message:
            "This app needs screen recording permission to capture your screen for AI processing.",
          detail: "Screen recording permission will be requested when you first use screen capture features. Please grant permission when the system dialog appears.",
          buttons: ["OK", "Cancel"],
          defaultId: 0,
        });

        console.log("Screen recording permission dialog result:", result);

        if (result.response === 0) {
          // User clicked OK - they understand they need to grant permission later
          // We can't actually request the permission here, so we return the current status
          // The actual permission request will happen when screen capture is attempted
          return await this.checkScreenRecordingPermission();
        } else {
          // User clicked Cancel - they don't want to proceed
          return false;
        }
      }
      return false;
    } catch (error) {
      console.error("Error requesting screen recording permission:", error);
      return false;
    }
  }

  /**
   * Request microphone permission
   * @returns Promise<boolean> - true if permission was granted
   */
  public async requestMicrophonePermission(): Promise<boolean> {
    try {
      if (process.platform === "darwin") {
        const granted = await this.checkMicrophonePermission();
        if (!granted) {
          // Request microphone permission through system dialog
          const result = await dialog.showMessageBox({
            type: "info",
            title: "Microphone Permission Required",
            message:
              "This app needs microphone access to capture audio for AI processing.",
            detail: "Please grant permission when the system dialog appears.",
            buttons: ["OK", "Cancel"],
            defaultId: 0,
          });

          if (result.response === 0) {
            // Trigger microphone permission request
            const mediaAccessStatus =
              await systemPreferences.askForMediaAccess("microphone");
            return mediaAccessStatus;
          }
        }
        return granted;
      }
      return false;
    } catch (error) {
      console.error("Error requesting microphone permission:", error);
      return false;
    }
  }

  /**
   * Request all required permissions (screen recording and microphone)
   * @returns Promise<{screenRecording: boolean, microphone: boolean}>
   */
  public async requestAllPermissions(): Promise<{
    screenRecording: boolean;
    microphone: boolean;
  }> {
    try {
      console.log("Requesting all permissions...");

      const [screenRecording, microphone] = await Promise.all([
        this.requestScreenRecordingPermission(),
        this.requestMicrophonePermission(),
      ]);

      console.log("Permission request results:", {
        screenRecording,
        microphone,
      });

      return { screenRecording, microphone };
    } catch (error) {
      console.error("Error requesting all permissions:", error);
      return { screenRecording: false, microphone: false };
    }
  }

  /**
   * Check all permission statuses
   * @returns Promise<{screenRecording: boolean, microphone: boolean}>
   */
  public async checkAllPermissions(): Promise<{
    screenRecording: boolean;
    microphone: boolean;
  }> {
    try {
      const [screenRecording, microphone] = await Promise.all([
        this.checkScreenRecordingPermission(),
        this.checkMicrophonePermission(),
      ]);

      return { screenRecording, microphone };
    } catch (error) {
      console.error("Error checking all permissions:", error);
      return { screenRecording: false, microphone: false };
    }
  }

  /**
   * Check if all required permissions are granted
   * @returns Promise<boolean> - true if all permissions are granted
   */
  public async hasAllPermissions(): Promise<boolean> {
    try {
      const permissions = await this.checkAllPermissions();
      return permissions.screenRecording && permissions.microphone;
    } catch (error) {
      console.error("Error checking if all permissions are granted:", error);
      return false;
    }
  }

  /**
   * Attempt to trigger screen recording permission request
   * This should be called when screen capture is actually attempted
   * @returns Promise<boolean> - true if permission is granted after attempt
   */
  public async attemptScreenRecordingPermission(): Promise<boolean> {
    try {
      if (process.platform === "darwin") {
        // Check if permission is already granted
        const granted = await this.checkScreenRecordingPermission();
        if (granted) {
          return true;
        }

        // Try to trigger the permission request by attempting a screen capture
        // This will cause the system to show the permission dialog
        console.log("Attempting to trigger screen recording permission request...");
        
        // We'll need to actually attempt a screen capture here
        // This will be implemented when we create the screen capture service
        // For now, we'll just return the current status
        return await this.checkScreenRecordingPermission();
      }
      return false;
    } catch (error) {
      console.error("Error attempting screen recording permission:", error);
      return false;
    }
  }
}

// Export singleton instance
export const permissionsService = PermissionsService.getInstance();
