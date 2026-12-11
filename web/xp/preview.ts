import type { SupabaseClient } from "@supabase/supabase-js";
// The host publishes a periodic screenshot so new visitors see the desktop
// immediately, before their WebRTC video connects.
const XP_PREVIEW_INTERVAL_MS = 5000;
const xpPreviewPath = (room: string) => `${room}/preview.webp`;
export function startXpPreviewUploads(
  supabase: SupabaseClient,
  room: string,
  canvas: HTMLCanvasElement,
  onError: (error: unknown) => void,
): () => void {
  let uploading = false;
  const uploadXpPreview = () => {
    if (uploading) return;
    uploading = true;
    canvas.toBlob(
      (blob) =>
        void (async () => {
          if (!blob) throw new Error("XP screenshot encoding failed");
          const { error } = await supabase.storage
            .from("xp-checkpoints")
            .upload(xpPreviewPath(room), blob, {
              upsert: true,
              contentType: "image/webp",
              cacheControl: "0",
            });
          if (error) throw error;
        })()
          .catch(onError)
          .finally(() => (uploading = false)),
      "image/webp",
      0.8,
    );
  };
  uploadXpPreview();
  const interval = setInterval(uploadXpPreview, XP_PREVIEW_INTERVAL_MS);
  return () => clearInterval(interval);
}
export function xpPreviewUrl(supabase: SupabaseClient, room: string) {
  const { publicUrl } = supabase.storage
    .from("xp-checkpoints")
    .getPublicUrl(xpPreviewPath(room)).data;
  return `${publicUrl}?t=${Date.now()}`;
}
