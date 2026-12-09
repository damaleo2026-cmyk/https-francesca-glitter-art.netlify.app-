
const crypto = require("crypto");

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Metodo non consentito" };
  }

  try {
    const secret = process.env.CLOUDINARY_API_SECRET;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const tokenSecret = process.env.TOKEN_SECRET;

    if (!secret || !apiKey || !cloudName || !tokenSecret) {
      return {
        statusCode: 500,
        body: JSON.stringify({ error: "Configurazione mancante su Netlify" })
      };
    }

    const auth = (event.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const parts = auth.split(".");
    const expires = Number(parts[0]);
    const suppliedSignature = parts[1] || "";

    if (!expires || Date.now() > expires) {
      return { statusCode: 401, body: JSON.stringify({ error: "Accesso scaduto" }) };
    }

    const expectedSignature = crypto
      .createHmac("sha256", tokenSecret)
      .update(String(expires))
      .digest("hex");

    const a = Buffer.from(suppliedSignature);
    const b = Buffer.from(expectedSignature);

    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { statusCode: 401, body: JSON.stringify({ error: "Accesso non autorizzato" }) };
    }

    const timestamp = Math.floor(Date.now() / 1000);
    const folder = "francesca_glitter";
    const params = `folder=${folder}&timestamp=${timestamp}`;

    const signature = crypto
      .createHash("sha1")
      .update(params + secret)
      .digest("hex");

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        signature,
        timestamp,
        folder,
        apiKey
      })
    };
  } catch (error) {
    return {
      statusCode: 400,
      body: JSON.stringify({ error: "Richiesta non valida" })
    };
  }
};
