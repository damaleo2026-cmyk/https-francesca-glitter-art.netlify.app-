const enc = new TextEncoder();
async function digest(algorithm, value) {
  const result = await crypto.subtle.digest(algorithm, enc.encode(value));
  return [...new Uint8Array(result)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function hmac(secret, value) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(value));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function onRequestPost({ request, env }) {
  try {
    const apiSecret = env.CLOUDINARY_API_SECRET;
    const apiKey = env.CLOUDINARY_API_KEY;
    const cloudName = env.CLOUDINARY_CLOUD_NAME;
    const tokenSecret = env.TOKEN_SECRET;
    if (!apiSecret || !apiKey || !cloudName || !tokenSecret) {
      return Response.json({ error: "Configurazione Cloudinary mancante su Cloudflare" }, { status: 500 });
    }
    const auth = request.headers.get("Authorization") || "";
    const token = auth.replace(/^Bearer\s+/i, "");
    const parts = token.split(".");
    const expires = Number(parts[0]);
    const supplied = parts[1] || "";
    if (!expires || Date.now() > expires) {
      return Response.json({ error: "Accesso scaduto" }, { status: 401 });
    }
    const expected = await hmac(tokenSecret, String(expires));
    if (supplied.length !== expected.length || !/^[a-f0-9]+$/i.test(supplied)) {
      return Response.json({ error: "Accesso non autorizzato" }, { status: 401 });
    }
    let mismatch = 0;
    for (let i = 0; i < expected.length; i++) mismatch |= expected.charCodeAt(i) ^ supplied.toLowerCase().charCodeAt(i);
    if (mismatch !== 0) return Response.json({ error: "Accesso non autorizzato" }, { status: 401 });
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "francesca_glitter";
    const requestedCategory = typeof (await request.clone().json().catch(() => ({}))).category === "string"
      ? (await request.clone().json().catch(() => ({}))).category.trim()
      : "";
    if (requestedCategory.length > 50) return Response.json({ error: "La categoria non può superare 50 caratteri." }, { status: 400 });
    const context = requestedCategory ? `category=${requestedCategory}` : "";
    const signedParams = [context ? `context=${context}` : "", `folder=${folder}`, `timestamp=${timestamp}`].filter(Boolean).join("&");
    const signature = await digest("SHA-1", `${signedParams}${apiSecret}`);
    return Response.json({ signature, timestamp, folder, apiKey, context });
  } catch {
    return Response.json({ error: "Richiesta non valida" }, { status: 400 });
  }
}
