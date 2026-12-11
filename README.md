# Multiplayer XP

One real Windows XP machine, running in a participant's browser through v86
WebAssembly emulation. Everyone opens the same page to share its screen and
keyboard/mouse controls. There is one shared session, with no room creation or IDs.

The local dev server is available at:

**https://multiplayer-xp.wylynko.dev/**

It is also available on the tailnet at:

**https://remote-box.daggertooth-bull.ts.net:5173/**

## Use it

1. Open the page. If no browser is hosting, the new client automatically starts
   Windows XP. Otherwise it joins the running computer.
2. Share the page URL. Other browsers automatically watch the same machine and
   can use its keyboard and mouse. Click the display to focus keyboard input.
3. Click **Save checkpoint** before leaving to save the VM to Supabase Storage.
4. When the host leaves, click **Restore checkpoint** in another browser to
   continue from the last saved state.

Only the host executes the VM. Closing that tab stops the running computer;
changes since the last manual checkpoint are lost. New arrivals automatically
start a fresh session when no host remains. Existing viewers do not automatically
take over; **Restore checkpoint** still explicitly resumes saved state.

## Local setup

Requires Node.js 22.18+ (24 recommended), pnpm, Docker, and Chrome for e2e tests.

```sh
pnpm install
pnpm download:xp
pnpm exec supabase start
pnpm exec supabase db push --yes
pnpm supabase:config
pnpm dev
```

The dev server runs at http://127.0.0.1:5173/. Supabase CLI v3 targets the local
stack by default; `db push --yes` applies the checkpoint bucket and public demo
storage policies locally. The local stack is already running in this workspace.

`pnpm supabase:config` writes the local URL and publishable key into ignored
`.env.development`. Vite loads that configuration and proxies HTTP and WebSocket
requests through `/supabase`, so remote browsers only need the frontend port.
The existing `.env` retains the hosted Supabase project configuration. This
project uses standard env files, as requested; it does not use Infisical.

The assets are already downloaded in this working copy. `pnpm download:xp`
fetches a pinned v86 engine, BIOS files, and a 54 MB compressed XP SP3 snapshot
with the native blue Luna theme, green Start button, and Bliss wallpaper. Every
asset is SHA-256 verified. Downloaded assets are ignored by git.
See [THIRD_PARTY.md](THIRD_PARTY.md) for sources and attribution.

### Tailscale HTTPS

```sh
tailscale serve --bg --https=5173 http://127.0.0.1:5173
```

The server binds only to loopback so Tailscale can terminate HTTPS on the same
port. Vite explicitly allows the machine's tailnet hostname. Share the HTTPS
URL above with other tailnet members. Use HTTPS or localhost for browser APIs.
Vite live reload always connects to `wss://multiplayer-xp.wylynko.dev:443` so a
failed proxy connection cannot make remote browsers dial their own localhost.
Supabase HTTP and Realtime connections continue to use the page's own origin.

## How sharing works

- **v86/WASM:** the host executes the XP CPU, hardware, and RAM-based OS image.
- **Supabase Realtime:** presence, host selection, input events, and WebRTC signaling.
- **WebRTC:** the host streams its display canvas directly to viewers.
- **Supabase Storage:** gzip-compressed VM checkpoints in 8 MiB parts, followed by
  a manifest pointing to the completed generation. An incomplete upload does not
  replace the previous manifest. Old generations currently remain in storage.

The engine version, 512 MiB RAM, and 32 MiB video memory must match when restoring
checkpoints. The Luna profile includes a self-contained system CD and a writable
RAM drive; it is not a full hard-disk installation. New sessions use Luna. Older
Classic checkpoints remain stored but cannot restore into the new virtual
hardware. Guest internet access and audio are disabled.

The image manifest, source hashes, and capture instructions are documented in
[assets/xp-luna](assets/xp-luna/README.md).

This is an openly shared demo: anyone who can access the app can control the VM
and access its checkpoints. WebRTC uses STUN, with no TURN relay configured;
some networks cannot establish a direct video connection.

The hosted Supabase project has not been provisioned for this feature. Using it
requires applying the migration there and configuring the frontend for that
backend. No hosted deployment has been made.

## Checks

```sh
pnpm typecheck
pnpm format:check
pnpm test:e2e
```

E2e uses two real Chrome browser contexts, the existing dev server, and real
local Supabase. It verifies boot, the shared screen and remote input, and
saving/restoring a checkpoint in another browser. Run it while the shared VM is
not in use: the test controls that same computer. It does not start a dev server.

## Original TypeScript starter and Edge Function

`pnpm start` still runs the standalone Supabase SDK example in `src/index.ts`
using `.env`; it is not the browser dev server.

The public `hello-world` Edge Function remains at:
http://127.0.0.1:54321/functions/v1/hello-world

```sh
pnpm exec supabase functions serve hello-world
```

To deploy that function to the hosted project after CLI login:

```sh
pnpm exec supabase login
pnpm exec supabase functions deploy hello-world --remote=hdktnfmjkcbhuegyjywa --use-api
```

XP emulation runs entirely in the browser, not in an Edge Function.
