import { app, BrowserWindow } from "electron";
import path from "node:path";
import started from "electron-squirrel-startup";
import { permissionsService } from "./services/permissions";

// Handle creating/removing shortcuts on Windows when installing/uninstalling.
if (started) {
  app.quit();
}

const createWindow = () => {
  // Create the browser window as a semi-transparent overlay
  const mainWindow = new BrowserWindow({
    width: 800,
    height: 600,
    x: 0,
    y: 0,
    alwaysOnTop: true,
    opacity: 0.7, // Semi-transparent (0.0 = fully transparent, 1.0 = fully opaque)
    frame: true, // Keep frame for dragging and window controls
    focusable: true,
    resizable: true,
    fullscreenable: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
    },
  });

  // and load the index.html of the app.
  if (MAIN_WINDOW_VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(MAIN_WINDOW_VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(
      path.join(__dirname, `../renderer/${MAIN_WINDOW_VITE_NAME}/index.html`)
    );
  }

  // Open the DevTools.
  mainWindow.webContents.openDevTools();
};

/**
 * Initialize permissions for the application
 * Requests screen recording and microphone permissions immediately on startup
 */
const initializePermissions = async () => {
  try {
    console.log("Initializing permissions...");

    // Request all required permissions
    const permissionResults = await permissionsService.requestAllPermissions();

    console.log("Permission initialization complete:", permissionResults);

    // Check if all permissions were granted
    const hasAllPermissions = await permissionsService.hasAllPermissions();

    if (!hasAllPermissions) {
      console.log(
        "Not all permissions were granted. Some features may be limited."
      );
    } else {
      console.log("All permissions granted successfully.");
    }
  } catch (error) {
    console.error("Error initializing permissions:", error);
  }
};

// This method will be called when Electron has finished
// initialization and is ready to create browser windows.
// Some APIs can only be used after this event occurs.
app.on("ready", async () => {
  // Initialize permissions immediately when app starts
  await initializePermissions();

  // Create main window as semi-transparent overlay
  createWindow();
});

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
