import { NextResponse } from "next/server";
import { extractVideoId, fetchCommentThreads } from "@/lib/youtube";

export async function POST(req: Request) {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) {
    return NextResponse.json(
      {
        error:
          "YOUTUBE_API_KEY가 설정되어 있지 않습니다. 프로젝트 루트에 .env.local을 만들고 키를 넣은 뒤 개발 서버를 재시작하세요.",
        code: "MISSING_YOUTUBE_API_KEY",
      },
      { status: 503 },
    );
  }

  let body: { input?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청 본문입니다." }, { status: 400 });
  }

  const raw = typeof body.input === "string" ? body.input : "";
  const videoId = extractVideoId(raw);
  if (!videoId) {
    return NextResponse.json(
      { error: "유효한 YouTube 동영상 URL 또는 동영상 ID를 입력해 주세요." },
      { status: 400 },
    );
  }

  try {
    const comments = await fetchCommentThreads(key, videoId);
    return NextResponse.json({ videoId, comments });
  } catch (e) {
    const message = e instanceof Error ? e.message : "댓글을 불러오지 못했습니다.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
