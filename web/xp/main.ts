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
  `<header><div class="brand"><div class="mark" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div><h1>XP Together<span style="color:#c7f274">.</span></h1><small>One computer. Everyone invited.</small></div></div><div class="connection"><span class="dot"></span><span id="connection">Connecting…</span></div></header><div class="workspace"><section><div class="presence-banner"><div class="presence-count" role="status" aria-label="People here" aria-live="polite" aria-atomic="true"><strong id="people">—</strong><span id="people-label">Joining…</span></div><span class="presence-caption">One computer. Shared control.</span></div><div class="toolbar"><div><div class="eyebrow">The shared machine</div><h2>Windows XP Professional <span class="badge">x86 / WASM</span></h2></div><div class="controls"><button id="start-menu" disabled>Open Start menu</button><button id="fullscreen">Full screen</button></div></div><div class="monitor" id="monitor" tabindex="0" aria-label="Shared Windows XP display"><div class="empty" id="empty"><div class="empty-icon">xp<span style="color:#c7f274">↗</span></div><h3>A familiar place. Shared.</h3><p>Host a real Windows XP machine in your browser.<br>Invite someone in. Open Paint. Make a mess together.</p><p>Only the host runs the VM. Everyone sees and controls the same computer.</p></div><div id="screen" class="screen" hidden><div></div><canvas style="display:none"></canvas></div><video id="remote-screen" autoplay muted playsinline hidden></video></div><div class="monitor-footer"><span data-testid="vm-status" id="vm-status">No one is hosting yet</span><span id="role">Waiting for host</span><span data-testid="last-input" id="last-input">Click the screen to use the keyboard</span></div><p class="footnote">The VM runs on one participant’s device. Closing the host tab pauses the shared computer. Save a checkpoint before leaving so another browser can pick up where you left off.</p></section><aside class="sidebar"><section class="panel"><div class="eyebrow">Shared computer</div><h3>Better with company.</h3><div class="room-line"><span class="badge">LIVE</span><code id="room-name"></code></div><button id="copy-link">Copy link</button><p class="help">Everyone who opens this page joins and controls the same computer.</p></section><section class="panel"><div class="eyebrow">Power & persistence</div><h3>Take a seat at the desktop.</h3><button class="primary" id="host" disabled>Host Windows XP</button><button id="restore" disabled>Restore checkpoint</button><button id="save" disabled>Save checkpoint</button><button id="leave" disabled>Leave session</button><p data-testid="checkpoint-status" id="checkpoint-status" class="status">Checkpoints save the VM to Supabase Storage.</p><p class="help" id="backend"></p></section></aside></div><div id="error" class="error" role="alert" hidden></div><footer><span>REAL WINDOWS XP · V86 EMULATION · SUPABASE REALTIME</span><span>Close your work. Save your state.</span></footer>`;
function element<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id)! as T;
}
const screen = element("screen"),
  video = element<HTMLVideoElement>("remote-screen"),
  monitor = element("monitor"),
  hostButton = element<HTMLButtonElement>("host"),
  restoreButton = element<HTMLButtonElement>("restore"),
  saveButton = element<HTMLButtonElement>("save"),
  leaveButton = element<HTMLButtonElement>("leave"),
  startMenuButton = element<HTMLButtonElement>("start-menu");
element("room-name").textContent = "One computer for everyone";
element("backend").textContent =
  `Connected to ${new URL(supabaseUrl).hostname}. Guest OS internet and audio are disabled.`;
let emulator: XpEmulator | undefined,
  stream: MediaStream | undefined,
  pendingState: ArrayBuffer | undefined,
  restoring = false,
  busy = false,
  booting = false,
  connected = false,
  lastHost: string | undefined;
function reportError(error: unknown) {
  console.error("XP Together:", error);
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
    : "Host Windows XP";
}
async function stopLocalVm() {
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
    if (hostId === room.id) {
      void startSelectedHost();
    } else if (hostId) {
      element("role").textContent = "Shared control";
      if (!video.srcObject) status("Connecting to the shared screen…");
      if (emulator) void stopLocalVm();
    } else {
      video.srcObject = null;
      video.hidden = true;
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
    pendingState = restore
      ? await restoreXpCheckpoint(supabase, roomName)
      : await loadXpSnapshot();
    status("Starting Windows XP…");
    await room.requestHosting();
  } catch (error) {
    pendingState = undefined;
    busy = false;
    restoring = false;
    status("Windows XP could not start");
    reportError(error);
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
monitor.addEventListener("pointerdown", (event) => {
  if (!room.hostId) return;
  event.preventDefault();
  monitor.focus();
  monitor.setPointerCapture(event.pointerId);
  sendInput({ kind: "click", buttons: event.buttons });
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
