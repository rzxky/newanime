import "dotenv/config";
import express from "express";
import cors from "cors";
import { handleDemo } from "./routes/demo";
import {
  trending,
  popular,
  latest,
  search,
  info,
  episodes,
  recommendations,
  byGenre,
  byType,
} from "./routes/anime";
import {
  streamSearch,
  streamInfo,
  streamWatch,
  gogoSearch,
  gogoInfo,
  gogoWatch,
} from "./routes/stream";
import {
  zenimeSearch,
  zenimeSuggest,
  zenimeEpisodes,
  zenimeFilter,
  zenimeServers,
  zenimeServersById,
  zenimeStream,
  zenimeStreamFallback,
} from "./routes/zenime";
import * as animeApi from "./routes/animeApi";

export function createServer() {
  const app = express();

  // Middleware
  app.use(cors());
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));

  // Example API routes
  app.get("/api/ping", (_req, res) => {
    const ping = process.env.PING_MESSAGE ?? "ping";
    res.json({ message: ping });
  });

  app.get("/api/demo", handleDemo);

  // Anime proxy routes
  app.get("/api/anime/trending", trending);
  app.get("/api/anime/popular", popular);
  app.get("/api/anime/latest", latest);
  app.get("/api/anime/search", search);
  app.get("/api/anime/info/:id", info);
  app.get("/api/anime/episodes/:id", episodes);
  app.get("/api/anime/recommendations/:id", recommendations);
  app.get("/api/anime/genre", byGenre);
  app.get("/api/anime/type", byType);

  // Register Zenime-style API endpoints (search/episodes/stream)
  // anime-api (itzzzme) compatible endpoints
  import {
    apiSearch,
    apiSuggest,
    apiFilter,
    apiEpisodes,
    apiServers,
    apiServersById,
    apiStream,
    apiStreamFallback,
    apiSchedule,
    apiQtip,
  } from "./routes/animeApi";

  app.get("/api/search", apiSearch);
  app.get("/api/search/suggest", apiSuggest);
  app.get("/api/filter", apiFilter);
  app.get("/api/episodes/:id", apiEpisodes);
  app.get("/api/servers", apiServers);
  app.get("/api/servers/:id", apiServersById);
  app.get("/api/stream", apiStream);
  app.get("/api/stream/fallback", apiStreamFallback);
  app.get("/api/schedule", apiSchedule);
  app.get("/api/qtip", apiQtip);

  // Streaming proxy (Consumet Anilist)
  app.get("/api/stream/search", streamSearch);
  app.get("/api/stream/info/:id", streamInfo);
  app.get("/api/stream/watch/:episodeId", streamWatch);

  app.get("/api/gogo/search", gogoSearch);
  app.get("/api/gogo/info/:id", gogoInfo);
  app.get("/api/gogo/watch/:episodeId", gogoWatch);

  return app;
}
