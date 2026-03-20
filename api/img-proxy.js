export default async function handler(req, res) {
  const { url } = req.query;
  if (!url) return res.status(400).end("missing url");

  try {
    const response = await fetch(url);
    if (!response.ok) return res.status(response.status).end("upstream error");

    const contentType = response.headers.get("content-type") || "image/jpeg";
    const buffer = await response.arrayBuffer();

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.status(200).send(Buffer.from(buffer));
  } catch (e) {
    res.status(500).end("proxy error: " + e.message);
  }
}
