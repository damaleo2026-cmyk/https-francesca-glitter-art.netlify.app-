const crypto = require("crypto");

exports.handler = async function (event) {
  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
      body: "Metodo non consentito"
    };
  }

  try {
    const { password } = JSON.parse(event.body || "{}");
    const savedPassword = process.env.ADMIN_PASSWORD;
    const secret = process.env.TOKEN_SECRET;

    if (!savedPassword || !secret) {
      return {
        statusCode: 500,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Configurazione mancante su Netlify" })
      };
    }

    if (typeof password !== "string" || password !== savedPassword) {
      return {
        statusCode: 401,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ error: "Password non corretta" })
      };
    }

    const expires = Date.now() + 12 * 60 * 60 * 1000;
    const signature = crypto
      .createHmac("sha256", secret)
      .update(String(expires))
      .digest("hex");

    return {
      statusCode: 200,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token: expires + "." + signature
      })
    };
  } catch (error) {
    return {
      statusCode: 400,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ error: "Richiesta non valida" })
    };
  }
};
