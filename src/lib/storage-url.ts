import type { SupabaseClient } from "@supabase/supabase-js";

export function storagePath(value: string) {
  let path = value;

  if (/^https?:\/\//i.test(path)) {
    const markers = [
      "/storage/v1/object/sign/travel-media/",
      "/storage/v1/object/public/travel-media/",
      "/travel-media/",
    ];

    for (const marker of markers) {
      if (path.includes(marker)) {
        path = path.slice(path.indexOf(marker) + marker.length).split("?")[0];
        break;
      }
    }
  }

  return decodeURIComponent(path);
}

export async function getSignedMediaUrl(
  supabase: SupabaseClient,
  value: string | null,
  expiresIn = 900,
) {
  if (!value) return "";

  const { data, error } = await supabase.storage
    .from("travel-media")
    .createSignedUrl(storagePath(value), expiresIn);

  return error ? "" : data?.signedUrl || "";
}
