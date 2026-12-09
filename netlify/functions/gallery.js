
exports.handler = async function () {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (!cloudName || !apiKey || !apiSecret) {
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Configurazione Cloudinary mancante"
      })
    };
  }

  try {
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/resources/search`,
      {
        method: "POST",
        headers: {
          "Authorization": "Basic " +
            Buffer.from(`${apiKey}:${apiSecret}`).toString("base64"),
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          expression: "asset_folder=francesca_glitter",
          sort_by: [{ created_at: "desc" }],
          max_results: 100
        })
      }
    );

    if (!response.ok) {
      throw new Error("Errore nel recupero delle fotografie");
    }

    const data = await response.json();

    return {
      statusCode: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-cache"
      },
      body: JSON.stringify({
        photos: (data.resources || []).map(photo => ({
          url: photo.secure_url,
          name: photo.public_id,
          date: photo.created_at
        }))
      })
    };
  } catch (error) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: error.message })
    };
  }
};
