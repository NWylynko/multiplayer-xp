type EmulatorOptions = {
  wasm_path: string;
  memory_size: number;
  vga_memory_size: number;
  screen_container: HTMLElement;
  initial_state: { buffer: ArrayBuffer };
  cdrom: { buffer: ArrayBuffer };
  bios: { url: string };
  vga_bios: { url: string };
  autostart: boolean;
  network_relay_url: null;
  disable_speaker: boolean;
};
export type Input =
  | { kind: "key"; scancodes: number[] }
  | { kind: "move"; x: number; y: number }
  | { kind: "click"; buttons: number }
  | { kind: "wheel"; delta: number }
  | { kind: "start" };
export interface XpEmulator {
  add_listener(name: string, callback: (data?: unknown) => void): void;
  stop(): Promise<void>;
  run(): Promise<void>;
  destroy(): Promise<void>;
  save_state(): Promise<ArrayBuffer>;
  restore_state(state: ArrayBuffer): Promise<void>;
  keyboard_set_enabled(enabled: boolean): void;
  mouse_set_enabled(enabled: boolean): void;
  keyboard_send_scancodes(codes: number[]): Promise<void>;
  bus: { send(name: string, value: number[]): void };
}
declare global {
  interface Window {
    V86: new (options: EmulatorOptions) => XpEmulator;
  }
}
export const XP_ENGINE = "va3jfl-v86-XP-d15d9fa2-luna-v1";
export async function loadXpSnapshot(): Promise<ArrayBuffer> {
  const response = await fetch("/xp/XP-Luna.gzip");
  if (!response.ok)
    throw new Error(`XP snapshot download failed: ${response.status}`);
  if (!response.body) throw new Error("XP snapshot response is empty");
  return new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}
export async function bootXp(
  container: HTMLElement,
  state: ArrayBuffer,
): Promise<XpEmulator> {
  const emulator = new window.V86({
    wasm_path: "/v86/v86.wasm",
    memory_size: 512 * 1024 * 1024,
    vga_memory_size: 32 * 1024 * 1024,
    screen_container: container,
    initial_state: { buffer: state },
    // The startup snapshot embeds its complete system CD; seed its buffer type.
    cdrom: { buffer: new ArrayBuffer(0) },
    bios: { url: "/v86/seabios.bin" },
    vga_bios: { url: "/v86/vgabios.bin" },
    autostart: false,
    network_relay_url: null,
    disable_speaker: true,
  });
  const displayReady = new Promise<void>((resolve) => {
    emulator.add_listener("screen-set-size", (size) => {
      if (Array.isArray(size) && size[2] > 0) resolve();
    });
  });
  await new Promise<void>((resolve) =>
    emulator.add_listener("emulator-loaded", () => resolve()),
  );
  emulator.keyboard_set_enabled(false);
  emulator.mouse_set_enabled(false);
  await emulator.run();
  await displayReady;
  return emulator;
}
export function applyXpInput(emulator: XpEmulator, input: Input) {
  if (
    input.kind === "key" &&
    input.scancodes.length <= 12 &&
    input.scancodes.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)
  )
    void emulator.keyboard_send_scancodes(input.scancodes);
  if (input.kind === "start")
    void emulator.keyboard_send_scancodes([0xe0, 0x5b, 0xe0, 0xdb]);
  if (
    input.kind === "move" &&
    Number.isFinite(input.x) &&
    Number.isFinite(input.y)
  ) {
    // PS/2 packets carry at most ±255; split large moves instead of clamping them away.
    const x = Math.max(-2048, Math.min(2048, input.x)),
      y = Math.max(-2048, Math.min(2048, -input.y)),
      packets = Math.max(
        1,
        Math.ceil(Math.max(Math.abs(x), Math.abs(y)) / 127),
      );
    for (let i = 0; i < packets; i++)
      emulator.bus.send("mouse-delta", [x / packets, y / packets]);
  }
  if (input.kind === "click")
    emulator.bus.send("mouse-click", [
      Number(Boolean(input.buttons & 1)),
      Number(Boolean(input.buttons & 4)),
      Number(Boolean(input.buttons & 2)),
    ]);
  if (input.kind === "wheel")
    emulator.bus.send("mouse-wheel", [Math.sign(input.delta), 0]);
}
const scanCodes: Record<string, number[]> = {};
for (const [names, start] of [
  [
    "Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal",
    2,
  ],
  [
    "KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight",
    16,
  ],
  [
    "KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Backquote",
    30,
  ],
  ["KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash", 44],
  ["F1 F2 F3 F4 F5 F6 F7 F8 F9 F10", 59],
] as const)
  names.split(" ").forEach((name, i) => (scanCodes[name] = [start + i]));
Object.assign(scanCodes, {
  Escape: [1],
  Backspace: [14],
  Tab: [15],
  Enter: [28],
  ControlLeft: [29],
  ShiftLeft: [42],
  Backslash: [43],
  ShiftRight: [54],
  AltLeft: [56],
  Space: [57],
  CapsLock: [58],
  F11: [87],
  F12: [88],
  ControlRight: [224, 29],
  AltRight: [224, 56],
  MetaLeft: [224, 91],
  MetaRight: [224, 92],
  ArrowUp: [224, 72],
  ArrowLeft: [224, 75],
  ArrowRight: [224, 77],
  ArrowDown: [224, 80],
  Home: [224, 71],
  End: [224, 79],
  PageUp: [224, 73],
  PageDown: [224, 81],
  Insert: [224, 82],
  Delete: [224, 83],
});
export function xpKeyInput(event: KeyboardEvent): Input | undefined {
  const code = scanCodes[event.code];
  if (!code) return;
  const scancodes = [...code];
  if (event.type === "keyup") scancodes[scancodes.length - 1]! |= 128;
  return { kind: "key", scancodes };
}
