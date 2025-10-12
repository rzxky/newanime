import { RequestHandler } from "express";

const JIKAN_API = "https://api.jikan.moe/v4";
const CONSUMET_META = "https://api.consumet.org/meta/anilist";
const CONSUMET_GOGO = "https://api.consumet.org/anime/gogoanime";

import { fetchWithCache } from "../lib/apiCache";

async function safeFetch(url: string) {
  const j = await fetchWithCache(url, {
    ttl: 1000 * 60 * 5,
    headers: { "User-Agent": "coanime" },
  });
  return j;
}

export const zenimeSearch: RequestHandler = async (req, res) => {
  const keyword = String(req.query.keyword || req.query.q || "").trim();
  if (!keyword) return res.json({ success: true, results: [] });
  const j = await safeFetch(
    `${JIKAN_API}/anime?q=${encodeURIComponent(keyword)}&sfw=true&order_by=popularity&sort=desc&limit=24`,
  );
  const items = (j?.data || []).map((it: any) => ({
    id: String(it.mal_id),
    data_id: it.mal_id,
    poster: it.images?.jpg?.image_url || null,
    title: it.title,
    japanese_title: it.title_japanese,
    tvInfo: {
      showType: it.type || null,
      duration: it.duration || null,
      sub: it.episodes ? 1 : 0,
      dub: 0,
    },
  }));
  res.json({ success: true, results: items });
};

export const zenimeEpisodes: RequestHandler = async (req, res) => {
  const param = String(
    req.params[0] ||
      req.params.id ||
      req.params["0"] ||
      req.params.param ||
      req.params.id ||
      "",
  );
  const id = String(req.params.id || param);
  // if id is numeric, use as mal_id; else try to search by keyword to find mal_id
  let malId: string | null = null;
  if (/^\d+$/.test(id)) malId = id;
  else {
    const sj = await safeFetch(
      `${JIKAN_API}/anime?q=${encodeURIComponent(id)}&sfw=true&order_by=popularity&sort=desc&limit=1`,
    );
    malId = sj?.data?.[0]?.mal_id ?? null;
  }
  if (!malId)
    return res.json({
      success: true,
      results: { totalEpisodes: 0, episodes: [] },
    });
  const page = Number(req.query.page || 1);
  const j = await safeFetch(
    `${JIKAN_API}/anime/${malId}/episodes?page=${page}`,
  );
  const eps = (j?.data || []).map((e: any) => ({
    episode_no:
      e.mal_id || e.episode || e.episode_id || e.episodeNumber || null,
    id: e.mal_id
      ? String(e.mal_id)
      : String(e.episode || e.episodeNumber || ""),
    data_id: malId,
    jname: e.title || null,
    title: e.title || null,
    japanese_title: e.title_japanese || null,
  }));
  res.json({
    success: true,
    results: { totalEpisodes: eps.length, episodes: eps },
  });
};

export const zenimeSuggest: RequestHandler = async (req, res) => {
  const keyword = String(req.query.keyword || req.query.q || "").trim();
  if (!keyword) return res.json({ success: true, results: [] });
  const j = await safeFetch(
    `${JIKAN_API}/anime?q=${encodeURIComponent(keyword)}&sfw=true&order_by=popularity&sort=desc&limit=8`,
  );
  const items = (j?.data || []).map((it: any) => ({
    id: String(it.mal_id),
    data_id: it.mal_id,
    poster: it.images?.jpg?.image_url || null,
    title: it.title,
  }));
  res.json({ success: true, results: items });
};

export const zenimeFilter: RequestHandler = async (req, res) => {
  // support basic filters: type, genres, page, limit
  const type = String(req.query.type || "");
  const genres = String(req.query.genres || req.query.genre || "");
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 18);

  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (genres) params.set("genres", genres);
  params.set("order_by", "popularity");
  params.set("sort", "desc");
  params.set("limit", String(limit));
  // Jikan has page param on some endpoints; use /anime with page if available
  const url = `${JIKAN_API}/anime?${params.toString()}` + `&page=${page}`;
  const j = await safeFetch(url);
  const data = (j?.data || []).map((it: any) => ({
    id: String(it.mal_id),
    data_id: it.mal_id,
    poster: it.images?.jpg?.image_url || null,
    title: it.title,
    japanese_title: it.title_japanese,
    tvInfo: { showType: it.type || null, duration: it.duration || null },
    adultContent: !!it.rating && it.rating !== "G",
  }));
  res.json({
    success: true,
    results: { totalPages: j?.pagination?.last_visible_page || 1, data },
  });
};

export const zenimeServers: RequestHandler = async (_req, res) => {
  res.json({ success: true, results: { servers: [] } });
};

export const zenimeServersById: RequestHandler = async (req, res) => {
  // Return a sample structure; real mapping would require provider-specific discovery
  const id = String(req.params.id || "");
  res.json({
    success: true,
    results: {
      type: "anime",
      data_id: id,
      server_id: 1,
      server_name: "gogoanime",
    },
  });
};

async function fetchConsumetWatch(epId: string, server = "gogocdn") {
  try {
    const r = await fetch(
      `${CONSUMET_META}/watch/${encodeURIComponent(epId)}?server=${encodeURIComponent(server)}&provider=gogoanime`,
      { headers: { "User-Agent": "coanime" } },
    );
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } catch (e) {
    return null;
  }
}

export const zenimeStream: RequestHandler = async (req, res) => {
  const id = String(req.query.id || "");
  const ep = String(req.query.ep || req.query.episode || "");
  const server = String(req.query.server || "gogocdn");
  if (!ep)
    return res.json({
      success: true,
      results: { streamingLink: [], servers: [] },
    });
  const j = await fetchConsumetWatch(ep, server);
  const sources = j?.sources || j?.results || [];
  const streamingLink = (sources || []).map((s: any, idx: number) => ({
    id: idx,
    type:
      s.type ||
      (String(s.url || s.file || "").includes("m3u8") ? "sub" : "sub"),
    link: { file: s.url || s.file || s.src || "", type: "" },
    tracks: (s?.subtitles || s?.tracks || []).map((t: any) => ({
      file: t.file || t.url,
      label: t.label,
      kind: t.kind || "subtitles",
      default: !!t.default,
    })),
    server: server,
  }));
  res.json({ success: true, results: { streamingLink, servers: [] } });
};

export const zenimeStreamFallback: RequestHandler = async (req, res) => {
  const id = String(req.query.id || "");
  const ep = String(req.query.ep || req.query.episode || "");
  const server = String(req.query.server || "gogocdn");
  if (!ep)
    return res.json({
      success: true,
      results: { streamingLink: [], servers: [] },
    });
  try {
    const r = await fetch(
      `${CONSUMET_GOGO}/watch?episodeId=${encodeURIComponent(ep)}&server=${encodeURIComponent(server)}`,
    );
    const j = await r.json();
    const sources = j?.sources || [];
    const streamingLink = sources.map((s: any, idx: number) => ({
      id: idx,
      type: s.type || "sub",
      link: { file: s.url || s.file || "", type: "" },
      tracks: s?.subtitles || [],
    }));
    res.json({ success: true, results: { streamingLink, servers: [] } });
  } catch (e) {
    res.json({ success: true, results: { streamingLink: [], servers: [] } });
  }
};
