import { RequestHandler } from "express";

const BASE = "https://api.consumet.org/meta/anilist";
const GOGO = "https://api.consumet.org/anime/gogoanime";

import { fetchWithCache } from "../lib/apiCache";

async function proxyJson(url: string, res: any) {
  try {
    const j = await fetchWithCache(url, {
      ttl: 1000 * 60 * 5,
      headers: { "User-Agent": "coanime" },
    });
    res.json(j ?? { results: [] });
  } catch (e) {
    res.json({ results: [] });
  }
}

export const streamSearch: RequestHandler = async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.json({ results: [] });
  return proxyJson(`${BASE}/${encodeURIComponent(q)}`, res);
};

export const streamInfo: RequestHandler = async (req, res) => {
  const id = req.params.id;
  const provider = String(req.query.provider || "gogoanime");
  return proxyJson(`${BASE}/info/${id}?provider=${provider}`, res);
};

export const streamWatch: RequestHandler = async (req, res) => {
  const episodeId = req.params.episodeId;
  const server = String(req.query.server || "gogocdn");
  const provider = String(req.query.provider || "gogoanime");
  return proxyJson(
    `${BASE}/watch/${episodeId}?server=${server}&provider=${provider}`,
    res,
  );
};

// Gogoanime direct (fallback)
export const gogoSearch: RequestHandler = async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (!q) return res.json({ results: [] });
  return proxyJson(`${GOGO}/${encodeURIComponent(q)}`, res);
};

export const gogoInfo: RequestHandler = async (req, res) => {
  const id = req.params.id;
  return proxyJson(`${GOGO}/info/${id}`, res);
};

export const gogoWatch: RequestHandler = async (req, res) => {
  const episodeId = req.params.episodeId;
  const server = String(req.query.server || "gogocdn");
  return proxyJson(
    `${GOGO}/watch?episodeId=${encodeURIComponent(episodeId)}&server=${server}`,
    res,
  );
};
