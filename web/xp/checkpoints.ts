import type { SupabaseClient } from "@supabase/supabase-js";
import { XP_ENGINE } from "./emulator.ts";
type CheckpointManifest = {
  engine: string;
  generation: string;
  parts: number;
  bytes: number;
  savedAt: string;
};
const CHUNK_BYTES = 8 * 1024 * 1024;
export async function saveXpCheckpoint(
  supabase: SupabaseClient,
  room: string,
  state: ArrayBuffer,
): Promise<void> {
  const bucket = supabase.storage.from("xp-checkpoints");
  const compressed = await new Response(
    new Blob([state]).stream().pipeThrough(new CompressionStream("gzip")),
  ).blob();
  const manifest: CheckpointManifest = {
    engine: XP_ENGINE,
    generation: crypto.randomUUID(),
    parts: Math.ceil(compressed.size / CHUNK_BYTES),
    bytes: compressed.size,
    savedAt: new Date().toISOString(),
  };
  for (let i = 0; i < manifest.parts; i++) {
    const { error } = await bucket.upload(
      `${room}/${manifest.generation}/${i}.gz`,
      compressed.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES),
      { contentType: "application/octet-stream" },
    );
    if (error) throw error;
  }
  const { error } = await bucket.upload(
    `${room}/checkpoint.json`,
    new Blob([JSON.stringify(manifest)], { type: "application/json" }),
    { upsert: true, contentType: "application/json" },
  );
  if (error) throw error;
}
export async function restoreXpCheckpoint(
  supabase: SupabaseClient,
  room: string,
): Promise<ArrayBuffer> {
  const bucket = supabase.storage.from("xp-checkpoints");
  const result = await bucket.download(`${room}/checkpoint.json`);
  if (result.error)
    throw new Error(
      `No readable checkpoint for this room: ${result.error.message}`,
    );
  const manifest = JSON.parse(await result.data.text()) as CheckpointManifest;
  if (
    manifest.engine !== XP_ENGINE ||
    !Number.isInteger(manifest.parts) ||
    manifest.parts < 1 ||
    manifest.parts > 128 ||
    !Number.isInteger(manifest.bytes) ||
    manifest.bytes < 1 ||
    !/^[-a-f0-9]{36}$/.test(manifest.generation)
  )
    throw new Error("Checkpoint is incompatible with this XP engine");
  const parts: Blob[] = [];
  for (let i = 0; i < manifest.parts; i++) {
    const { data, error } = await bucket.download(
      `${room}/${manifest.generation}/${i}.gz`,
    );
    if (error) throw error;
    parts.push(data);
  }
  const compressed = new Blob(parts);
  if (compressed.size !== manifest.bytes)
    throw new Error("Checkpoint is incomplete");
  return new Response(
    compressed.stream().pipeThrough(new DecompressionStream("gzip")),
  ).arrayBuffer();
}
