const enc = new TextEncoder();
async function hmac(secret, value) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(value));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function validToken(request, secret) {
  const auth = request.headers.get("Authorization") || "";
  const parts = auth.replace(/^Bearer\s+/i, "").split(".");
  const expires = Number(parts[0]);
  const supplied = parts[1] || "";
  if (!expires || Date.now() > expires) return false;
  const expected = await hmac(secret, String(expires));
  if (supplied.length !== expected.length || !/^[a-f0-9]+$/i.test(supplied)) return false;
  let mismatch = 0;
  for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ supplied.toLowerCase().charCodeAt(i);
  return mismatch === 0;
}
export async function onRequestPost({ request, env }) {
  try {
    if (!env.TOKEN_SECRET || !env.CLOUDINARY_API_KEY || !env.CLOUDINARY_API_SECRET || !env.CLOUDINARY_CLOUD_NAME) {
      return Response.json({ error: "Configurazione mancante su Cloudflare" }, { status: 500 });
    }
    if (!await validToken(request, env.TOKEN_SECRET)) return Response.json({ error: "Accesso scaduto. Accedi di nuovo." }, { status: 401 });
    const body = await request.json();
    const publicId = body.publicId;
    const category = typeof body.category === "string" ? body.category.trim() : null;
    if (typeof publicId !== "string" || !publicId.trim() || publicId.length > 500) {
      return Response.json({ error: "Fotografia non valida." }, { status: 400 });
    }
    if (category === null || category.length > 50) return Response.json({ error: "La categoria non può superare 50 caratteri." }, { status: 400 });
    const credentials = btoa(env.CLOUDINARY_API_KEY + ":" + env.CLOUDINARY_API_SECRET);
    const encodedPublicId = publicId.split("/").map(encodeURIComponent).join("/");
    const resourceUrl = `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/resources/image/upload/${encodedPublicId}?context=true`;
    const currentResponse = await fetch(resourceUrl, { headers: { "Authorization": "Basic " + credentials } });
    const current = await currentResponse.json();
    if (!currentResponse.ok) return Response.json({ error: current.error?.message || "Impossibile leggere i dati della fotografia." }, { status: 502 });
    // Cloudinary può usare cartelle dinamiche: in quel caso public_id non contiene
    // il nome della cartella. Verifichiamo quindi la cartella reale della risorsa.
    const belongsToGallery = current.asset_folder === "francesca_glitter" ||
      (typeof current.public_id === "string" && current.public_id.startsWith("francesca_glitter/"));
    if (!belongsToGallery) return Response.json({ error: "La fotografia non appartiene alla galleria Francesca Glitter Art." }, { status: 403 });
    const context = { ...(current.context?.custom || {}) };
    if (category) context.category = category; else delete context.category;
    const escapeValue = value => String(value).replaceAll("\\", "\\\\").replaceAll("|", "\\|");
    const contextString = Object.entries(context).map(([k, v]) => k + "=" + escapeValue(v)).join("|");
    const form = new URLSearchParams({ context: contextString });
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/resources/image/upload/${encodedPublicId}`,
      { method: "POST", headers: { "Authorization": "Basic " + credentials, "Content-Type": "application/x-www-form-urlencoded" }, body: form }
    );
    const result = await response.json();
    if (!response.ok) return Response.json({ error: result.error?.message || "Cloudinary non ha salvato la categoria." }, { status: 502 });
    return Response.json({ success: true, category });
  } catch {
    return Response.json({ error: "Richiesta non valida o errore di collegamento." }, { status: 400 });
  }
}
