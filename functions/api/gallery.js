export async function onRequestGet({ env }) {
  const cloudName = env.CLOUDINARY_CLOUD_NAME;
  const apiKey = env.CLOUDINARY_API_KEY;
  const apiSecret = env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) {
    return Response.json({ error: "Configurazione Cloudinary mancante" }, { status: 500 });
  }
  try {
    const credentials = btoa(apiKey + ":" + apiSecret);
    const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/resources/search`, {
      method: "POST",
      headers: { "Authorization": "Basic " + credentials, "Content-Type": "application/json" },
      body: JSON.stringify({
        expression: "asset_folder=francesca_glitter",
        sort_by: [{ created_at: "desc" }],
        max_results: 100,
        with_field: ["context"]
      })
    });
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
    return Response.json({
      photos: (data.resources || []).map(photo => ({
        url: photo.secure_url,
        name: photo.public_id,
        description: photo.context?.custom?.description || photo.context?.description || "",
        category: photo.context?.custom?.category || "",
        date: photo.created_at
      }))
    }, { headers: { "Cache-Control": "no-cache" } });
  } catch {
    return Response.json({ error: "Errore di collegamento a Cloudinary" }, { status: 500 });
  }
}
