import OpenAI from "openai";
import type { AnalysisResult, CommentItem } from "./types";

const MODEL = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";

/** Max chars per comment line sent to the model (token control). */
const MAX_TEXT_LEN = 280;
/** Max comments included in the analysis payload. */
const MAX_COMMENTS_FOR_ANALYSIS = 120;

function buildClient() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY가 설정되어 있지 않습니다.");
  }
  const baseURL = process.env.OPENAI_BASE_URL?.trim();
  return new OpenAI({
    apiKey,
    ...(baseURL ? { baseURL } : {}),
  });
}

function trimCommentsForPrompt(comments: CommentItem[]): string {
  const slice = comments.slice(0, MAX_COMMENTS_FOR_ANALYSIS);
  return slice
    .map((c, i) => {
      const t = c.text.replace(/\s+/g, " ").slice(0, MAX_TEXT_LEN);
      return `${i + 1}. [${c.publishedAt}] ${t}`;
    })
    .join("\n");
}

const analysisSchemaText = `응답은 반드시 JSON 한 개만 출력한다. 다른 설명 금지.
스키마:
{
  "summary": "string (한국어, 댓글 전체를 3~5문장으로 요약)",
  "overallTone": "positive" | "neutral" | "negative" | "mixed",
  "sentimentFractions": { "positive": 0~1, "neutral": 0~1, "negative": 0~1 },
  "keywords": ["string", ...]
}
sentimentFractions의 세 값의 합은 1에 가깝게 맞춘다. keywords는 최대 8개 한국어 또는 원문 핵심어.`;

export async function analyzeComments(
  comments: CommentItem[],
): Promise<AnalysisResult> {
  if (comments.length === 0) {
    return {
      summary: "분석할 댓글이 없습니다.",
      overallTone: "neutral",
      sentimentFractions: { positive: 0, neutral: 1, negative: 0 },
      keywords: [],
    };
  }

  const client = buildClient();
  const blob = trimCommentsForPrompt(comments);

  const completion = await client.chat.completions.create({
    model: MODEL,
    temperature: 0.3,
    max_tokens: 1200,
    messages: [
      {
        role: "system",
        content:
          "너는 YouTube 댓글 데이터를 분석하는 도우미다. 출력은 지정된 JSON만.",
      },
      {
        role: "user",
        content: `${analysisSchemaText}\n\n댓글 (${comments.length}개 중 일부):\n${blob}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content?.trim() ?? "";
  const jsonStart = raw.indexOf("{");
  const jsonEnd = raw.lastIndexOf("}");
  const slice =
    jsonStart >= 0 && jsonEnd > jsonStart ? raw.slice(jsonStart, jsonEnd + 1) : raw;

  let parsed: unknown;
  try {
    parsed = JSON.parse(slice);
  } catch {
    throw new Error("OpenAI 응답을 JSON으로 파싱하지 못했습니다.");
  }

  const p = parsed as Record<string, unknown>;
  const summary = typeof p.summary === "string" ? p.summary : "";
  const overallTone = normalizeTone(p.overallTone);
  const sf = p.sentimentFractions as Record<string, unknown> | undefined;
  const sentimentFractions = {
    positive: clamp01(Number(sf?.positive)),
    neutral: clamp01(Number(sf?.neutral)),
    negative: clamp01(Number(sf?.negative)),
  };
  normalizeFractions(sentimentFractions);

  const keywords = Array.isArray(p.keywords)
    ? p.keywords.filter((k): k is string => typeof k === "string").slice(0, 8)
    : [];

  return {
    summary: summary || "요약을 생성하지 못했습니다.",
    overallTone,
    sentimentFractions,
    keywords,
  };
}

function normalizeTone(v: unknown): AnalysisResult["overallTone"] {
  const s = String(v);
  if (s === "positive" || s === "neutral" || s === "negative" || s === "mixed") {
    return s;
  }
  return "neutral";
}

function clamp01(n: number) {
  if (Number.isNaN(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

function normalizeFractions(f: { positive: number; neutral: number; negative: number }) {
  const sum = f.positive + f.neutral + f.negative;
  if (sum <= 0) {
    f.positive = 0;
    f.neutral = 1;
    f.negative = 0;
    return;
  }
  f.positive /= sum;
  f.neutral /= sum;
  f.negative /= sum;
}
