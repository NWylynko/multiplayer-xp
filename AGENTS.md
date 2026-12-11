keep this file up to date

# Supabase TypeScript starter

- Use pnpm and Node.js 22.18 or newer. The browser app uses Vite and strict TypeScript; Node runs setup scripts directly.
- Read README.md for setup and commands.
- Nick explicitly requested standard .env configuration for this project instead of Infisical/varlock. Keep .env ignored and .env.example free of credentials.
- pnpm start uses Node's native --env-file=.env loader; standalone scripts need the same flag.
- Supabase client code belongs in src/supabase.ts.
- Use the publishable or legacy anon key. Never substitute a service-role key.
- XP Together is a single shared computer: no room selection, creation, or URL room IDs. All participants use the shared-xp Realtime channel and checkpoint path.
- New clients automatically host when no session exists. Presence elects one candidate by join timestamp and client ID; it reserves hosting before downloading XP. Clients that join a host or leave hosting withdraw their candidacy, so existing viewers do not automatically restart the VM when a host leaves. Checkpoint restore remains explicit.
- Vite live reload is pinned to wss://multiplayer-xp.wylynko.dev:443; Supabase uses the page origin through /supabase. The public-websocket e2e regression checks that HMR failure never dials browser localhost.
- Browser feature code lives in web/xp/. XpRoom coordinates one browser as VM host, Realtime input/signaling, and WebRTC screen streaming.
- pnpm dev runs Vite on 127.0.0.1:5173. Nick explicitly authorized starting this server. Tailscale Serve exposes https://remote-box.daggertooth-bull.ts.net:5173/; preserve other Serve routes.
- Nick also exposes the dev server at https://multiplayer-xp.wylynko.dev/. That hostname is allowed in Vite; HTTP and WebSocket Supabase traffic goes through the same origin.
- The local cf dev dependency provides temporary public tunnels: pnpm exec cf tunnels quick-start http://127.0.0.1:5173. Vite allows .trycloudflare.com hosts.
- Development proxies /supabase (HTTP and WebSocket) to the local stack so remote browsers need only port 5173. .env.development points to local Supabase; .env retains the hosted project's configuration.
- XP uses the matched engine and RAM-based runtime snapshot from va3jfl/v86-XP. Run pnpm download:xp to fetch hash-verified assets; public/xp/ and public/v86/ are ignored. See THIRD_PARTY.md.
- Emulator memory settings are 512 MiB RAM and 32 MiB VGA; checkpoint compatibility depends on these settings and the pinned engine.
- Checkpoints are gzip compressed, stored in 8 MiB parts in xp-checkpoints, then published through a manifest. Failed uploads never replace the last complete checkpoint. Old generations currently remain in storage.
- The demo has public shared control and checkpoint access. The storage migration is applied to the local stack only; hosted Supabase requires separately applying it.
- Browser e2e test boundaries were approved by Nick: two real Chrome sessions, boot, screen sharing/input, and checkpoint restore. pnpm test:e2e uses the existing dev server and real local Supabase, without mocks.
- The live people count is highlighted above the VM on desktop and mobile. The `people count` e2e test checks join/leave updates without controlling the VM and accounts for existing participants.
- WebRTC has a STUN server but no TURN relay. Some networks cannot establish a peer connection; errors are shown explicitly.
- Edge Functions run in Deno and live in supabase/functions/. They are separate from the Node TypeScript configuration.
- hello-world is intentionally public (verify_jwt = false) and responds with plain text Hello World.
- Deploy hello-world using pnpm exec supabase functions deploy hello-world --remote=hdktnfmjkcbhuegyjywa --use-api. CLI authentication requires a Supabase account access token, not the publishable key. Supabase CLI v3 uses --remote instead of --project-ref.
- Run pnpm typecheck, pnpm format:check, and pnpm test:e2e for browser behavior changes. The e2e test controls the one shared VM; run it when that VM is not in use.
- XP's mouse is relative PS/2 only: v86 has no absolute-pointer device, and the guest applies "Enhance pointer precision" acceleration that depends on packet size and timing. The stripped guest has no Mouse control panel, and registry edits did not disable it. A visible browser cursor can never stay aligned with XP's, so mouse users get pointer lock (the capturing click is not forwarded; Esc releases). Touch stays relative.
- The host uploads a WebP screenshot of the XP canvas to xp-checkpoints/shared-xp/preview.webp every 5 seconds (web/xp/preview.ts). New visitors show it from page load until live video or their own VM appears. It is hidden when presence shows no other host.

- New sessions use the native XP SP3 Luna image at public/xp/XP-Luna.gzip (54,244,022 bytes), SHA-256 pinned in scripts/download-xp.ts. It was rebuilt with pe-builder v0.8.0, not skinned in the webpage. Rebuild manifest/provenance and notices live in assets/xp-luna/; scripts/capture-xp-luna.ts boots a built ISO in the existing browser dev server and captures it.
- The Luna snapshot embeds a 68,354,048-byte system CD; bootXp must seed cdrom with an empty ArrayBuffer so v86 can restore its buffer class. The checkpoint profile is va3jfl-v86-XP-d15d9fa2-luna-v1; Classic checkpoints are incompatible and remain stored.
- tests/xp-theme.spec.ts runs an isolated real guest using the product loader, saves/restores a checkpoint, and checks native green Start / blue taskbar pixels without joining or interrupting the shared session.
