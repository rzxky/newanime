import { RequestHandler } from "express";

const JIKAN_API = "https://api.jikan.moe/v4";
const CONSUMET_META = "https://api.consumet.org/meta/anilist";
const CONSUMET_GOGO = "https://api.consumet.org/anime/gogoanime";

async function safeFetch(url: string) {
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } catch (e) {
    return null;
  }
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
  const param = String(req.params[0] || req.params.id || req.params["0"] || req.params.param || req.params.id || "");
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
  if (!malId) return res.json({ success: true, results: { totalEpisodes: 0, episodes: [] } });
  const page = Number(req.query.page || 1);
  const j = await safeFetch(`${JIKAN_API}/anime/${malId}/episodes?page=${page}`);
  const eps = (j?.data || []).map((e: any) => ({
    episode_no: e.mal_id || e.episode || e.episode_id || e.episodeNumber || null,
    id: e.mal_id ? String(e.mal_id) : String(e.episode || e.episodeNumber || ""),
    data_id: malId,
    jname: e.title || null,
    title: e.title || null,
    japanese_title: e.title_japanese || null,
  }));
  res.json({ success: true, results: { totalEpisodes: eps.length, episodes: eps } });
};

export const zenimeServers: RequestHandler = async (_req, res) => {
  // minimal placeholder: clients can use server list from other streaming endpoints
  res.json({ success: true, results: { servers: [] } });
};

export const zenimeStream: RequestHandler = async (req, res) => {
  // This endpoint acts as a safe wrapper — upstream streaming sources vary widely.
  // To avoid failing the frontend, return an empty structured response. The app
  // already uses /api/stream/search and /api/stream/info which are implemented.
  res.json({ success: true, results: { streamingLink: [], servers: [] } });
};
