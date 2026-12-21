// Serialized into an isolated world in Electron and evaluated read-only in WebView.
// No bridge, network access, cookies or user-supplied script.
module.exports = function tabTrack() {
  const all = Array.from(document.querySelectorAll("audio,video"));
  const m =
    all.find((x) => !x.paused && !x.ended && !x.muted && x.volume > 0) ||
    all.find((x) => !x.paused && !x.ended) ||
    all.find((x) => x.currentTime > 0 && !x.ended);
  if (!m) return null;
  const host = location.hostname.toLowerCase();
  const site = (d) => host === d || host.endsWith("." + d);
  const yt = site("youtube.com"),
    ytm = host === "music.youtube.com",
    spotify = host === "open.spotify.com";
  if (yt && document.querySelector(".html5-video-player.ad-showing")) return null;
  const meta = navigator.mediaSession?.metadata;
  const text = (sel) => document.querySelector(sel)?.textContent?.trim();
  const titleTag = ytm
    ? "ytmusic-player-bar .title"
    : spotify
      ? '[data-testid="context-item-info-title"]'
      : yt
        ? "ytd-watch-metadata h1"
        : "";
  const artistTag = ytm
    ? "ytmusic-player-bar .byline a"
    : spotify
      ? '[data-testid="context-item-info-artist"]'
      : yt
        ? "#owner #channel-name a"
        : "";
  let title = (titleTag && text(titleTag)) || meta?.title || "";
  let artist = (artistTag && text(artistTag)) || meta?.artist || "";
  const structured = !!(title && artist);
  title = (title || document.title)
    .slice(0, 180)
    .replace(/^\(\d+\)\s*/, "")
    .replace(/\s*[-|·]\s*(YouTube( Music)?|Spotify|Deezer)$/i, "");
  const songVideo =
    yt &&
    (/ - Topic$|VEVO$/i.test(artist) ||
      /official|oficial|lyrics?|letra|visualizer|videoclip/i.test(title) ||
      !!document.querySelector('meta[itemprop="genre"][content="Music"]'));
  const service =
    ytm ||
    spotify ||
    site("music.apple.com") ||
    site("deezer.com") ||
    site("soundcloud.com") ||
    site("bandcamp.com") ||
    site("tidal.com");
  const pair = title.match(/^(.+?)\s+[–—-]\s+(.+)$/);
  const musicPair =
    yt && !ytm && pair && (songVideo || !artist || artist.toLowerCase() === pair[1].toLowerCase());
  if (musicPair || (pair && !artist && service)) {
    artist = pair[1];
    title = pair[2];
  }
  artist = artist
    .replace(/\s*(- Topic|VEVO)$/i, "")
    .split(/,| feat\.| ft\./i)[0]
    .trim()
    .slice(0, 100);
  title = title
    .replace(
      /\s*[(\[][^\])]*(?:official|oficial|lyrics?|letra|videoclip|visualizer|audio|4k|hd)[^\])]*[\])]/gi,
      "",
    )
    .trim();
  const duration = Number.isFinite(m.duration) ? m.duration : 0;
  return {
    title,
    artist,
    duration,
    time: m.currentTime,
    playing: !m.paused,
    muted: m.muted || m.volume === 0,
    rate: m.playbackRate,
    eligible:
      location.protocol === "https:" &&
      !!title &&
      !!artist &&
      duration >= 15 &&
      duration <= 1200 &&
      (!!musicPair || songVideo || (service && (structured || !!pair))),
  };
};
