import * as cheerio from "cheerio";

const BOOKS_URL = "https://books.toscrape.com";
const FETCH_TIMEOUT_MS = 10000;

export default async function handler(req, res) {
  if (req.method && req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed. Use GET." });
  }

  try {
    const response = await fetch(BOOKS_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; WeatherBooksSite/1.0)"
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
    });

    if (!response.ok) {
      return res.status(502).json({
        error: `Could not reach Books to Scrape (HTTP ${response.status}).`
      });
    }

    const html = await response.text();
    const $ = cheerio.load(html);
    const books = [];

    $("article.product_pod").each((_, el) => {
      const link = $(el).find("h3 a");
      const title = (link.attr("title") || link.text()).trim();
      const price = $(el).find(".price_color").first().text().trim();

      if (title && price) {
        books.push({ title, price });
      }
    });

    if (books.length === 0) {
      return res.status(502).json({
        error: "No books were found on the source page. Its markup may have changed."
      });
    }

    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    return res.status(200).json({
      count: books.length,
      source: BOOKS_URL,
      books
    });
  } catch (err) {
    const isTimeout = err?.name === "TimeoutError" || err?.name === "AbortError";
    const status = isTimeout ? 504 : 502;
    const message = isTimeout
      ? "Timed out waiting for Books to Scrape. Try again."
      : `Failed to fetch books: ${err?.message || "unknown error"}.`;

    return res.status(status).json({ error: message });
  }
}
