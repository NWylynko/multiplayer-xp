import { createClient } from "@supabase/supabase-js";
import {
  applyXpInput,
  bootXp,
  loadXpSnapshot,
  xpKeyInput,
} from "./emulator.ts";
import type { Input, XpEmulator } from "./emulator.ts";
import { restoreXpCheckpoint, saveXpCheckpoint } from "./checkpoints.ts";
import { XpRoom } from "./room.ts";
import { startXpPreviewUploads, xpPreviewUrl } from "./preview.ts";
import "./desktop.css";
declare const __SUPABASE_URL__: string;
declare const __SUPABASE_PUBLISHABLE_KEY__: string;
if (!__SUPABASE_URL__ || !__SUPABASE_PUBLISHABLE_KEY__)
  throw new Error("Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in .env");
const supabaseUrl = new URL(__SUPABASE_URL__, location.origin).href;
const supabase = createClient(supabaseUrl, __SUPABASE_PUBLISHABLE_KEY__);
const roomName = "shared-xp";
const url = new URL(location.href);
url.searchParams.delete("room");
history.replaceState(null, "", url);
document.querySelector("#app")!.innerHTML =
  `<header><div class="brand"><div class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></div><h1>Multiplayer Windows XP</h1></div><div class="connection"><span class="dot"></span><span id="connection">Connecting…</span></div></header><div class="workspace"><div class="topbar"><div class="presence-count" role="status" aria-label="People here" aria-live="polite" aria-atomic="true"><strong id="people">—</strong><span id="people-label">Joining…</span></div><div class="controls"><button class="primary" id="copy-link">Copy invite link</button><button id="start-menu" disabled>Open Start menu</button><button id="fullscreen">Full screen</button></div></div><div class="monitor" id="monitor" tabindex="0" aria-label="Shared Windows XP display"><div class="empty" id="empty"><div class="empty-icon">xp</div></div><div id="screen" class="screen" hidden><div></div><canvas style="display:none"></canvas></div><img id="preview" alt="Latest shared Windows XP screenshot" hidden><video id="remote-screen" autoplay muted playsinline hidden></video></div><div class="monitor-footer"><span data-testid="vm-status" id="vm-status">No one is hosting yet</span><span id="role">Waiting for host</span><span data-testid="last-input" id="last-input">Click the screen to control</span></div><div class="actions"><button id="host" disabled>Host Windows XP</button><button id="restore" disabled>Restore checkpoint</button><button id="save" disabled>Save checkpoint</button><button id="leave" disabled>Leave session</button><span data-testid="checkpoint-status" id="checkpoint-status" class="status"></span></div><div id="error" class="error" role="alert" hidden></div></div>`;
function element<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id)! as T;
}
const screen = element("screen"),
  video = element<HTMLVideoElement>("remote-screen"),
  preview = element<HTMLImageElement>("preview"),
  monitor = element("monitor"),
  hostButton = element<HTMLButtonElement>("host"),
  restoreButton = element<HTMLButtonElement>("restore"),
  saveButton = element<HTMLButtonElement>("save"),
  leaveButton = element<HTMLButtonElement>("leave"),
  startMenuButton = element<HTMLButtonElement>("start-menu");
let emulator: XpEmulator | undefined,
  stream: MediaStream | undefined,
  stopPreviewUploads: (() => void) | undefined,
  pendingState: ArrayBuffer | undefined,
  restoring = false,
  busy = false,
  booting = false,
  connected = false,
  autoHostAttempted = false,
  lastHost: string | undefined,
  presenceSynced = false;
function reportError(error: unknown) {
  console.error("Multiplayer Windows XP:", error);
  const target = element("error");
  target.hidden = false;
  target.textContent = error instanceof Error ? error.message : String(error);
}
function status(message: string) {
  element("vm-status").textContent = message;
}
function updateButtons() {
  const otherHost = Boolean(room.hostId && room.hostId !== room.id);
  hostButton.disabled = !connected || busy || Boolean(room.hostId);
  restoreButton.disabled = !connected || busy || Boolean(room.hostId);
  saveButton.disabled = !emulator || busy;
  leaveButton.disabled = !emulator || busy;
  startMenuButton.disabled = !room.hostId || busy;
  hostButton.textContent = otherHost
    ? "Another browser is hosting"
    : room.hostId === room.id
      ? "Hosting on this device"
      : "Host Windows XP";
}
async function stopLocalVm() {
  stopPreviewUploads?.();
  stopPreviewUploads = undefined;
  stream?.getTracks().forEach((track) => track.stop());
  stream = undefined;
  if (emulator) {
    const previous = emulator;
    emulator = undefined;
    await previous.destroy();
  }
  screen.hidden = true;
}
async function startSelectedHost() {
  if (!pendingState || booting || emulator) return;
  booting = true;
  const state = pendingState;
  pendingState = undefined;
  screen.hidden = false;
  video.hidden = true;
  preview.hidden = true;
  element("empty").hidden = true;
  try {
    const started = await bootXp(screen, state);
    if (room.hostId !== room.id) {
      await started.destroy();
      return;
    }
    emulator = started;
    const canvas = screen.querySelector("canvas")!;
    stream = canvas.captureStream(20);
    stream.getVideoTracks()[0]!.contentHint = "detail";
    console.info("XP display capture", {
      width: canvas.width,
      height: canvas.height,
    });
    room.setStream(stream);
    stopPreviewUploads = startXpPreviewUploads(
      supabase,
      roomName,
      canvas,
      reportError,
    );
    status("Windows XP running");
    element("role").textContent = "You are hosting";
    if (restoring)
      element("checkpoint-status").textContent = "Checkpoint restored";
  } catch (error) {
    reportError(error);
    await room.releaseHosting();
    status("Windows XP could not start");
  } finally {
    booting = false;
    busy = false;
    restoring = false;
    updateButtons();
  }
}
const room = new XpRoom(supabase, roomName, {
  requestFrame: () => {
    // A static desktop may not repaint when a new viewer connects.
    const canvas = screen.querySelector("canvas")!;
    canvas.getContext("2d")!.drawImage(canvas, 0, 0);
  },
  presence: (hostId, count) => {
    element("people").textContent = String(count);
    element("people-label").textContent =
      count === 1 ? " person here" : " people here";
    const hadHost = Boolean(lastHost);
    lastHost = hostId;
    presenceSynced = true;
    if (hostId === room.id) {
      if (pendingState) void startSelectedHost();
      else if (!busy && !emulator && !autoHostAttempted) {
        autoHostAttempted = true;
        void hostXp(false);
      }
    } else if (hostId) {
      pendingState = undefined;
      element("role").textContent = "Shared control";
      if (!video.srcObject) status("Connecting to the shared screen…");
      showXpPreviewWhileWaiting();
      if (emulator) void stopLocalVm();
    } else {
      video.srcObject = null;
      video.hidden = true;
      preview.hidden = true;
      element("empty").hidden = false;
      element("role").textContent = "Waiting for host";
      if (!busy)
        status(
          hadHost
            ? "Host disconnected. Restore a checkpoint to continue."
            : "No one is hosting yet",
        );
    }
    updateButtons();
  },
  video: (remoteStream) => {
    video.srcObject = remoteStream;
    video.hidden = false;
    preview.hidden = true;
    screen.hidden = true;
    element("empty").hidden = true;
    void video
      .play()
      .then(() => status("Watching shared Windows XP"))
      .catch(reportError);
  },
  input: (input) => {
    if (!emulator) return;
    applyXpInput(emulator, input);
    element("last-input").textContent =
      input.kind === "start" ? "Remote: Start menu" : `Input: ${input.kind}`;
  },
  error: reportError,
});
async function hostXp(restore: boolean) {
  busy = true;
  restoring = restore;
  element("error").hidden = true;
  status(
    restore ? "Downloading checkpoint…" : "Downloading Windows XP snapshot…",
  );
  updateButtons();
  try {
    // Reserve the session before downloading so later arrivals join this host.
    await room.requestHosting();
    if (room.hostId !== room.id) {
      busy = false;
      updateButtons();
      return;
    }
    pendingState = restore
      ? await restoreXpCheckpoint(supabase, roomName)
      : await loadXpSnapshot();
    if (room.hostId !== room.id) {
      pendingState = undefined;
      busy = false;
      updateButtons();
      return;
    }
    status("Starting Windows XP…");
    void startSelectedHost();
  } catch (error) {
    pendingState = undefined;
    busy = false;
    restoring = false;
    status("Windows XP could not start");
    reportError(error);
    await room.releaseHosting();
    updateButtons();
  }
}
hostButton.onclick = () => void hostXp(false);
restoreButton.onclick = () => void hostXp(true);
saveButton.onclick = () =>
  void (async () => {
    if (!emulator) return;
    busy = true;
    updateButtons();
    element("checkpoint-status").textContent = "Pausing and saving checkpoint…";
    try {
      await emulator.stop();
      const state = await emulator.save_state();
      await emulator.run();
      element("checkpoint-status").textContent =
        "Uploading checkpoint to Supabase…";
      await saveXpCheckpoint(supabase, roomName, state);
      element("checkpoint-status").textContent = "Checkpoint saved to Supabase";
    } catch (error) {
      if (emulator) await emulator.run();
      reportError(error);
      element("checkpoint-status").textContent = "Checkpoint save failed";
    } finally {
      busy = false;
      updateButtons();
    }
  })();
leaveButton.onclick = () =>
  void (async () => {
    busy = true;
    updateButtons();
    try {
      await stopLocalVm();
      await room.releaseHosting();
      status("Host disconnected. Restore a checkpoint to continue.");
    } catch (error) {
      reportError(error);
    } finally {
      busy = false;
      updateButtons();
    }
  })();
function sendInput(input: Input) {
  void room.sendInput(input).catch(reportError);
}
startMenuButton.onclick = () => sendInput({ kind: "start" });
element("copy-link").onclick = () =>
  void navigator.clipboard
    .writeText(location.href)
    .then(() => (element("copy-link").textContent = "Invite link copied"))
    .catch(reportError);
element("fullscreen").onclick = () =>
  void monitor.requestFullscreen().catch(reportError);
for (const type of ["keydown", "keyup"] as const)
  monitor.addEventListener(type, (event) => {
    if (!room.hostId) return;
    const input = xpKeyInput(event);
    if (input) {
      event.preventDefault();
      sendInput(input);
    }
  });
// XP accelerates relative PS/2 motion, so a visible local cursor drifts away
// from XP's. Mice are captured with pointer lock; the capturing click only locks.
monitor.addEventListener("pointerdown", (event) => {
  if (!room.hostId) return;
  event.preventDefault();
  monitor.focus();
  if (
    event.pointerType === "mouse" &&
    document.pointerLockElement !== monitor
  ) {
    void monitor.requestPointerLock().catch(reportError);
    return;
  }
  // setPointerCapture throws while pointer lock is active; locked events already target the monitor.
  if (event.pointerType !== "mouse") monitor.setPointerCapture(event.pointerId);
  sendInput({ kind: "click", buttons: event.buttons });
});
document.addEventListener("pointerlockchange", () => {
  element("last-input").textContent =
    document.pointerLockElement === monitor
      ? "Mouse captured · Esc to release"
      : "Click the screen to control";
});
monitor.addEventListener("pointerup", (event) => {
  if (room.hostId) sendInput({ kind: "click", buttons: event.buttons });
});
monitor.addEventListener("pointercancel", () => {
  if (room.hostId) sendInput({ kind: "click", buttons: 0 });
});
monitor.addEventListener("contextmenu", (event) => event.preventDefault());
let mouseX = 0,
  mouseY = 0,
  mouseFrame = 0;
monitor.addEventListener("pointermove", (event) => {
  if (!room.hostId) return;
  mouseX += event.movementX;
  mouseY += event.movementY;
  if (!mouseFrame)
    mouseFrame = requestAnimationFrame(() => {
      mouseFrame = 0;
      if (mouseX || mouseY) sendInput({ kind: "move", x: mouseX, y: mouseY });
      mouseX = mouseY = 0;
    });
});
monitor.addEventListener(
  "wheel",
  (event) => {
    if (room.hostId) {
      event.preventDefault();
      sendInput({ kind: "wheel", delta: event.deltaY });
    }
  },
  { passive: false },
);
// Shown from page load until live video (or this device's own VM) takes over.
function showXpPreviewWhileWaiting() {
  const noOtherHost = presenceSynced && (!lastHost || lastHost === room.id);
  if (!preview.naturalWidth || !video.hidden || !screen.hidden || noOtherHost)
    return;
  preview.hidden = false;
  element("empty").hidden = true;
}
preview.onload = showXpPreviewWhileWaiting;
preview.onerror = () => console.info("No shared XP screenshot yet");
preview.src = xpPreviewUrl(supabase, roomName);
window.addEventListener("pagehide", () => {
  void room.disconnect();
  stream?.getTracks().forEach((track) => track.stop());
});
void room
  .connect()
  .then(() => {
    connected = true;
    element("connection").textContent = "Connected";
    updateButtons();
  })
  .catch(reportError);
