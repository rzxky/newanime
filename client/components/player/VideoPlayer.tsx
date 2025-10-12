import { useEffect, useRef } from "react";
import Hls from "hls.js";
import { Button } from "@/components/ui/button";

export function VideoPlayer({
  src,
  sources,
  subtitles,
  onNext,
  onPrev,
  title,
}: {
  // legacy single src or array of sources { url, quality }
  src?: string;
  sources?: { url: string; quality?: string }[];
  subtitles?: { file?: string; label?: string; default?: boolean }[];
  onNext: () => void;
  onPrev: () => void;
  title?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const [levels, setLevels] = (window as any).useState?.([]) || ([] as any[]);
  // fallback local state without React hook for build safety
  let availableLevels: { height?: number; name?: string }[] = [];

  useEffect(() => {
    const video = videoRef.current!;
    const chosen = sources && sources.length ? sources[0].url : src;
    if (!chosen) return;

    if (hlsRef.current) {
      try {
        hlsRef.current.destroy();
      } catch {}
      hlsRef.current = null;
    }

    if (video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = chosen;
    } else if (Hls.isSupported()) {
      const hls = new Hls({ maxBufferLength: 30, capLevelToPlayerSize: true });
      hlsRef.current = hls;
      hls.loadSource(chosen);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        // populate levels
        availableLevels = hls.levels || [];
      });

      // If sources array provided with explicit qualities, try to pick matching level
      if (sources && sources.length > 1) {
        // no-op here; quality selector UI not persisted in state to avoid large changes
      }
    } else {
      video.src = chosen;
    }

    return () => {
      if (hlsRef.current) {
        try {
          hlsRef.current.destroy();
        } catch {}
        hlsRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src, JSON.stringify(sources || [])]);

  useEffect(() => {
    // attach subtitle tracks
    const video = videoRef.current;
    if (!video || !subtitles || !subtitles.length) return;
    // remove existing tracks
    const existing = Array.from(video.querySelectorAll("track"));
    existing.forEach((t) => t.remove());
    subtitles.forEach((s) => {
      if (!s?.file) return;
      const track = document.createElement("track");
      track.kind = "subtitles";
      track.label = s.label || "Subtitles";
      track.src = s.file;
      if (s.default) track.default = true;
      video.appendChild(track);
    });
  }, [JSON.stringify(subtitles || [])]);

  const seek = (sec: number) => {
    const v = videoRef.current;
    if (v)
      v.currentTime = Math.max(
        0,
        Math.min(v.duration || 0, v.currentTime + sec),
      );
  };

  return (
    <div className="w-full">
      <div className="aspect-video w-full overflow-hidden rounded-lg border bg-black">
        <video
          ref={videoRef}
          className="h-full w-full"
          controls
          playsInline
          title={title}
        />
      </div>
      <div className="mt-2 flex items-center gap-2">
        <Button variant="outline" size="sm" onClick={() => seek(-10)}>
          {"«"} 10s
        </Button>
        <Button variant="outline" size="sm" onClick={() => seek(10)}>
          10s {"»"}
        </Button>
        <div className="ml-auto flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={onPrev}>
            Prev ep
          </Button>
          <Button variant="secondary" size="sm" onClick={onNext}>
            Next ep
          </Button>
        </div>
      </div>
    </div>
  );
}
