export async function onRequestGet({ env }) {
  const cloudName = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const apiSecret = env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return Response.json({ error: "Configurazione Cloudinary mancante" }, { status: 500 });
  }
  try {
    const credentials = btoa(apiKey + ":" + apiSecret);
    const allResources = [];
    let nextCursor = "";
    do {
      const params = new URLSearchParams({
        asset_folder: "francesca_glitter",
        max_results: "500",
        context: "true"
      });
      if (nextCursor) params.set("next_cursor", nextCursor);
      const response = await fetch(
        `https://api.cloudinary.com/v1_1/${cloudName}/resources/by_asset_folder?${params.toString()}`,
        { headers: { "Authorization": "Basic " + credentials } }
      );
      if (!response.ok) {
        const body = await response.text();
        let detail = body.slice(0, 300);
        try {
          const parsed = JSON.parse(body);
          detail = parsed.error?.message || parsed.message || detail;
        } catch {}
        return Response.json({
          error: "Cloudinary ha risposto con errore",
          status: response.status,
          detail
        }, { status: 502 });
      }
      const data = await response.json();
      allResources.push(...(data.resources || []));
      nextCursor = data.next_cursor || "";
    } while (nextCursor);

    allResources.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
    return Response.json({
      photos: allResources.map(photo => ({
        url: photo.secure_url,
        name: photo.public_id,
        description: photo.context?.custom?.description || photo.context?.description || "",
        category: photo.context?.custom?.category || photo.context?.category || "",
        date: photo.created_at
      }))
    }, { headers: { "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0" } });
  } catch {
    return Response.json({ error: "Errore di collegamento a Cloudinary" }, { status: 500 });
  }
}
