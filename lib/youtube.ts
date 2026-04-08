import type { CommentItem } from "./types";

const VIDEO_ID_RE = /^[a-zA-Z0-9_-]{11}$/;

/** Extract 11-char video id from common YouTube URL shapes or return input if already an id. */
export function extractVideoId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (VIDEO_ID_RE.test(trimmed)) return trimmed;

  try {
    const u = new URL(trimmed);
    const host = u.hostname.replace(/^www\./, "");

    if (host === "youtu.be") {
      const id = u.pathname.split("/").filter(Boolean)[0];
      return id && VIDEO_ID_RE.test(id) ? id : null;
    }

    if (host.endsWith("youtube.com") || host === "youtube.com") {
      const v = u.searchParams.get("v");
      if (v && VIDEO_ID_RE.test(v)) return v;
      const path = u.pathname.split("/").filter(Boolean);
      if (path[0] === "shorts" || path[0] === "embed" || path[0] === "live") {
        const id = path[1];
        return id && VIDEO_ID_RE.test(id) ? id : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

type YtCommentThread = {
  id: string;
  snippet: {
    topLevelComment: {
      id: string;
      snippet: {
        authorDisplayName: string;
        textDisplay: string;
        publishedAt: string;
        likeCount: number;
      };
    };
  };
};

const MAX_RESULTS_PER_PAGE = 100;
const MAX_PAGES = 5;

export async function fetchCommentThreads(
  apiKey: string,
  videoId: string,
): Promise<CommentItem[]> {
  const out: CommentItem[] = [];
  let pageToken: string | undefined;

  for (let page = 0; page < MAX_PAGES; page++) {
    const params = new URLSearchParams({
      part: "snippet",
      videoId,
      maxResults: String(MAX_RESULTS_PER_PAGE),
      key: apiKey,
      textFormat: "plainText",
    });
    if (pageToken) params.set("pageToken", pageToken);

    const res = await fetch(
      `https://www.googleapis.com/youtube/v3/commentThreads?${params.toString()}`,
      { cache: "no-store" },
    );

    const data = (await res.json()) as {
      error?: { message?: string; code?: number };
      items?: YtCommentThread[];
      nextPageToken?: string;
    };

    if (!res.ok) {
      const msg = data.error?.message ?? res.statusText;
      throw new Error(msg || `YouTube API error (${res.status})`);
    }

    const items = data.items ?? [];
    for (const thread of items) {
      const c = thread.snippet.topLevelComment.snippet;
      out.push({
        id: thread.snippet.topLevelComment.id,
        text: c.textDisplay,
        author: c.authorDisplayName,
        publishedAt: c.publishedAt,
        likeCount: c.likeCount ?? 0,
      });
    }

    pageToken = data.nextPageToken;
    if (!pageToken || items.length === 0) break;
  }

  return out;
}
