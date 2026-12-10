const enc = new TextEncoder();
async function hmac(secret, value) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, enc.encode(value));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export async function onRequestPost({ request, env }) {
  try {
    const { password } = await request.json();
    if (!env.ADMIN_PASSWORD || !env.TOKEN_SECRET) {
      return Response.json({ error: "Configurazione mancante su Cloudflare" }, { status: 500 });
    }
    if (typeof password !== "string" || password !== env.ADMIN_PASSWORD) {
      return Response.json({ error: "Password non corretta" }, { status: 401 });
    }
    const expires = Date.now() + 12 * 60 * 60 * 1000;
    const signature = await hmac(env.TOKEN_SECRET, String(expires));
    return Response.json({ token: expires + "." + signature });
  } catch {
    return Response.json({ error: "Richiesta non valida" }, { status: 400 });
  }
}
