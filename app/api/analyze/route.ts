import { NextResponse } from "next/server";
import type { CommentItem } from "@/lib/types";
import { analyzeComments } from "@/lib/openai";

function isCommentItem(x: unknown): x is CommentItem {
  if (!x || typeof x !== "object") return false;
  const o = x as Record<string, unknown>;
  return (
    typeof o.id === "string" &&
    typeof o.text === "string" &&
    typeof o.author === "string" &&
    typeof o.publishedAt === "string" &&
    typeof o.likeCount === "number"
  );
}

export async function POST(req: Request) {
  if (!process.env.OPENAI_API_KEY?.trim()) {
    return NextResponse.json(
      {
        error:
          "OPENAI_API_KEY가 설정되어 있지 않습니다. .env.local에 키를 넣은 뒤 개발 서버를 재시작하세요.",
        code: "MISSING_OPENAI_API_KEY",
      },
      { status: 503 },
    );
  }

  let body: { comments?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "잘못된 요청 본문입니다." }, { status: 400 });
  }

  const raw = body.comments;
  if (!Array.isArray(raw) || raw.length === 0) {
    return NextResponse.json(
      { error: "분석할 댓글 배열이 비어 있습니다." },
      { status: 400 },
    );
  }

  const comments = raw.filter(isCommentItem);
  if (comments.length === 0) {
    return NextResponse.json(
      { error: "유효한 댓글 형식이 아닙니다." },
      { status: 400 },
    );
  }

  try {
    const analysis = await analyzeComments(comments);
    return NextResponse.json({ analysis });
  } catch (e) {
    const message = e instanceof Error ? e.message : "분석에 실패했습니다.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
