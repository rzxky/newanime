import { RequestHandler } from "express";
import { fetchWithCache } from "../lib/apiCache";

const JIKAN = "https://api.jikan.moe/v4";
const CONSUMET_META = "https://api.consumet.org/meta/anilist";
const CONSUMET_GOGO = "https://api.consumet.org/anime/gogoanime";

async function safeGet(url: string) {
  return await fetchWithCache(url, { ttl: 1000 * 60 * 5, headers: { "User-Agent": "coanime" } });
}

export const apiSearch: RequestHandler = async (req, res) => {
  const keyword = String(req.query.keyword || req.query.q || "").trim();
  if (!keyword) return res.json({ success: true, results: [] });
  // Use Jikan search
  const j = await safeGet(`${JIKAN}/anime?q=${encodeURIComponent(keyword)}&sfw=true&order_by=popularity&sort=desc&limit=24`);
  const results = (j?.data || []).map((it: any) => ({
    id: String(it.mal_id),
    data_id: it.mal_id,
    poster: it.images?.jpg?.image_url || null,
    title: it.title,
    japanese_title: it.title_japanese,
    tvInfo: { showType: it.type || null, duration: it.duration || null },
  }));
  res.json({ success: true, results });
};

export const apiSuggest: RequestHandler = async (req, res) => {
  const keyword = String(req.query.keyword || req.query.q || "").trim();
  if (!keyword) return res.json({ success: true, results: [] });
  const j = await safeGet(`${JIKAN}/anime?q=${encodeURIComponent(keyword)}&sfw=true&order_by=popularity&sort=desc&limit=8`);
  const results = (j?.data || []).map((it: any) => ({ id: String(it.mal_id), data_id: it.mal_id, poster: it.images?.jpg?.image_url || null, title: it.title }));
  res.json({ success: true, results });
};

export const apiFilter: RequestHandler = async (req, res) => {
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
  const url = `${JIKAN}/anime?${params.toString()}&page=${page}`;
  const j = await safeGet(url);
  const data = (j?.data || []).map((it: any) => ({ id: String(it.mal_id), data_id: it.mal_id, poster: it.images?.jpg?.image_url || null, title: it.title, tvInfo: { showType: it.type || null, duration: it.duration || null }, adultContent: !!it.rating && it.rating !== "G" }));
  res.json({ success: true, results: { totalPages: j?.pagination?.last_visible_page || 1, data } });
};

export const apiEpisodes: RequestHandler = async (req, res) => {
  const param = String(req.params.id || req.params[0] || "");
  let malId: number | null = null;
  if (/^\d+$/.test(param)) malId = Number(param);
  else {
    const sj = await safeGet(`${JIKAN}/anime?q=${encodeURIComponent(param)}&sfw=true&order_by=popularity&sort=desc&limit=1`);
    malId = sj?.data?.[0]?.mal_id ?? null;
  }
  if (!malId) return res.json({ success: true, results: { totalEpisodes: 0, episodes: [] } });
  const page = Number(req.query.page || 1);
  const j = await safeGet(`${JIKAN}/anime/${malId}/episodes?page=${page}`);
  const eps = (j?.data || []).map((e: any) => ({ episode_no: e.mal_id || e.episode || null, id: String(e.mal_id || e.episode || ""), data_id: malId, jname: e.title || null, title: e.title || null, japanese_title: e.title_japanese || null }));
  res.json({ success: true, results: { totalEpisodes: eps.length, episodes: eps } });
};

export const apiServers: RequestHandler = async (_req, res) => {
  res.json({ success: true, results: { servers: [] } });
};

export const apiServersById: RequestHandler = async (req, res) => {
  const id = String(req.params.id || "");
  res.json({ success: true, results: { type: "anime", data_id: id, server_id: 1, server_name: "gogoanime" } });
};

async function consumetWatch(epId: string, server = "gogocdn") {
  try {
    const j = await safeGet(`${CONSUMET_META}/watch/${encodeURIComponent(epId)}?server=${encodeURIComponent(server)}&provider=gogoanime`);
    return j;
  } catch (e) {
    return null;
  }
}

export const apiStream: RequestHandler = async (req, res) => {
  const id = String(req.query.id || "");
  const ep = String(req.query.ep || req.query.episode || "");
  const server = String(req.query.server || "gogocdn");
  if (!ep) return res.json({ success: true, results: { streamingLink: [], servers: [] } });
  const j = await consumetWatch(ep, server);
  const sources = j?.sources || j?.results || [];
  const streamingLink = (sources || []).map((s: any, idx: number) => ({ id: idx, type: s.type || (String(s.url || s.file || "").includes("m3u8") ? "sub" : "sub"), link: { file: s.url || s.file || s.src || "", type: "" }, tracks: (s?.subtitles || s?.tracks || []).map((t: any) => ({ file: t.file || t.url, label: t.label, kind: t.kind || "subtitles", default: !!t.default })), server }));
  res.json({ success: true, results: { streamingLink, servers: [] } });
};

export const apiStreamFallback: RequestHandler = async (req, res) => {
  const ep = String(req.query.ep || req.query.episode || "");
  const server = String(req.query.server || "gogocdn");
  if (!ep) return res.json({ success: true, results: { streamingLink: [], servers: [] } });
  try {
    const j = await safeGet(`${CONSUMET_GOGO}/watch?episodeId=${encodeURIComponent(ep)}&server=${encodeURIComponent(server)}`);
    const sources = j?.sources || [];
    const streamingLink = (sources || []).map((s: any, idx: number) => ({ id: idx, type: s.type || "sub", link: { file: s.url || s.file || "", type: "" }, tracks: s?.subtitles || [] }));
    res.json({ success: true, results: { streamingLink, servers: [] } });
  } catch (e) {
    res.json({ success: true, results: { streamingLink: [], servers: [] } });
  }
};

export const apiSchedule: RequestHandler = async (req, res) => {
  const date = String(req.query.date || "");
  // Jikan schedule endpoints limited; return empty for now
  res.json({ success: true, results: { data: [] } });
};

export const apiQtip: RequestHandler = async (req, res) => {
  res.json({ success: true, results: {} });
};
