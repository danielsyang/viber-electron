import { contextBridge, ipcRenderer } from "electron";

// See the Electron documentation for details on how to use preload scripts:
// https://www.electronjs.org/docs/latest/tutorial/process-model#preload-scripts

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld("electronAPI", {
  // Screen capture APIs
  captureFrame: (dataURL: string) => ipcRenderer.send("capture-frame", dataURL),

  // Screen capture service methods
  getScreenSources: () => ipcRenderer.invoke("get-screen-sources"),
  captureScreenshot: () => ipcRenderer.invoke("capture-screenshot"),
  startCapture: () => ipcRenderer.invoke("start-capture"),
  stopCapture: () => ipcRenderer.invoke("stop-capture"),
  pauseCapture: () => ipcRenderer.invoke("pause-capture"),
  resumeCapture: () => ipcRenderer.invoke("resume-capture"),
  getCaptureStatus: () => ipcRenderer.invoke("get-capture-status"),
  getCapturedImages: () => ipcRenderer.invoke("get-captured-images"),
  cleanupOldImages: (maxAgeInDays: number) =>
    ipcRenderer.invoke("cleanup-old-images", maxAgeInDays),

  // Audio capture service methods
  startAudioCapture: () => ipcRenderer.invoke("start-audio-capture"),
  stopAudioCapture: () => ipcRenderer.invoke("stop-audio-capture"),
  pauseAudioCapture: () => ipcRenderer.invoke("pause-audio-capture"),
  resumeAudioCapture: () => ipcRenderer.invoke("resume-audio-capture"),
  getAudioCaptureStatus: () => ipcRenderer.invoke("get-audio-capture-status"),
  getCapturedAudioFiles: () => ipcRenderer.invoke("get-captured-audio-files"),
  getAudioDevices: () => ipcRenderer.invoke("get-audio-devices"),
  saveAudioFile: (filename: string, audioData: number[]) =>
    ipcRenderer.invoke("save-audio-file", filename, audioData),

  // Permission service methods
  checkScreenRecordingPermission: () =>
    ipcRenderer.invoke("check-screen-recording-permission"),
  checkMicrophonePermission: () =>
    ipcRenderer.invoke("check-microphone-permission"),
  requestScreenRecordingPermission: () =>
    ipcRenderer.invoke("request-screen-recording-permission"),
  requestMicrophonePermission: () =>
    ipcRenderer.invoke("request-microphone-permission"),
  requestAllPermissions: () => ipcRenderer.invoke("request-all-permissions"),
  checkAllPermissions: () => ipcRenderer.invoke("check-all-permissions"),
  hasAllPermissions: () => ipcRenderer.invoke("has-all-permissions"),
  attemptScreenRecordingPermission: () =>
    ipcRenderer.invoke("attempt-screen-recording-permission"),

  // OpenAI API key management
  getOpenAIAPIKey: () => ipcRenderer.invoke("get-openai-api-key"),
  hasOpenAIAPIKey: () => ipcRenderer.invoke("has-openai-api-key"),
  initializeOpenAIClient: () => ipcRenderer.invoke("initialize-openai-client"),

  // OpenAI response generation
  generateOpenAIResponse: (context: string, prompt: string) =>
    ipcRenderer.invoke("generate-openai-response", context, prompt),
  generateOpenAIStreamingResponse: (context: string, prompt: string) =>
    ipcRenderer.invoke("generate-openai-streaming-response", context, prompt),
});
