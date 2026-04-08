"use client";

import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { AnalysisResult, CommentItem } from "@/lib/types";

const PIE_COLORS = {
  positive: "#22c55e",
  neutral: "#94a3b8",
  negative: "#ef4444",
};

function formatDay(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toISOString().slice(0, 10);
}

function aggregateByDay(comments: CommentItem[]) {
  const map = new Map<string, number>();
  for (const c of comments) {
    const day = formatDay(c.publishedAt);
    map.set(day, (map.get(day) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export default function Home() {
  const [input, setInput] = useState("");
  const [videoId, setVideoId] = useState<string | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);
  const [analyzeLoading, setAnalyzeLoading] = useState(false);

  const byDay = useMemo(() => aggregateByDay(comments), [comments]);

  const pieData = useMemo(() => {
    if (!analysis) return [];
    const { sentimentFractions: s } = analysis;
    return [
      { name: "긍정", value: s.positive, key: "positive" as const },
      { name: "중립", value: s.neutral, key: "neutral" as const },
      { name: "부정", value: s.negative, key: "negative" as const },
    ];
  }, [analysis]);

  async function handleFetchComments() {
    setLoadError(null);
    setAnalysis(null);
    setAnalyzeError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/youtube/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input }),
      });
      const data = (await res.json()) as {
        videoId?: string;
        comments?: CommentItem[];
        error?: string;
      };
      if (!res.ok) {
        setLoadError(data.error ?? "요청에 실패했습니다.");
        setComments([]);
        setVideoId(null);
        return;
      }
      setVideoId(data.videoId ?? null);
      setComments(data.comments ?? []);
    } catch {
      setLoadError("네트워크 오류가 발생했습니다.");
      setComments([]);
      setVideoId(null);
    } finally {
      setLoading(false);
    }
  }

  async function handleAnalyze() {
    setAnalyzeError(null);
    setAnalyzeLoading(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comments }),
      });
      const data = (await res.json()) as {
        analysis?: AnalysisResult;
        error?: string;
      };
      if (!res.ok) {
        setAnalyzeError(data.error ?? "분석 요청에 실패했습니다.");
        setAnalysis(null);
        return;
      }
      setAnalysis(data.analysis ?? null);
    } catch {
      setAnalyzeError("네트워크 오류가 발생했습니다.");
      setAnalysis(null);
    } finally {
      setAnalyzeLoading(false);
    }
  }

  return (
    <div className="min-h-full flex flex-col">
      <header className="border-b border-slate-200 bg-white shadow-sm">
        <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-6 sm:px-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            YouTube 댓글 시각화·분석
          </h1>
          <p className="text-sm text-slate-600">
            동영상 URL 또는 동영상 ID를 입력하면 댓글을 불러오고, AI로 요약·감성 분석을
            할 수 있습니다.
          </p>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <label htmlFor="video-input" className="mb-2 block text-sm font-medium text-slate-700">
            동영상 URL 또는 ID
          </label>
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              id="video-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=… 또는 11자 ID"
              className="min-h-11 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
            <button
              type="button"
              onClick={handleFetchComments}
              disabled={loading || !input.trim()}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-6 text-sm font-medium text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "불러오는 중…" : "댓글 불러오기"}
            </button>
          </div>
          {loadError && (
            <p className="mt-3 text-sm text-red-600" role="alert">
              {loadError}
            </p>
          )}
        </section>

        {videoId && (
          <p className="text-sm text-slate-600">
            동영상 ID:{" "}
            <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-slate-800">
              {videoId}
            </span>
            {" · "}
            수집된 댓글{" "}
            <span className="font-semibold text-slate-900">{comments.length}</span>개
          </p>
        )}

        {comments.length > 0 && (
          <>
            <section className="grid gap-6 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h2 className="mb-4 text-lg font-semibold text-slate-900">
                  일별 댓글 수
                </h2>
                <div className="h-72 w-full min-w-0">
                  {byDay.length === 0 ? (
                    <p className="text-sm text-slate-500">표시할 날짜 데이터가 없습니다.</p>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={byDay} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis
                          dataKey="date"
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          stroke="#cbd5e1"
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fontSize: 11, fill: "#64748b" }}
                          stroke="#cbd5e1"
                        />
                        <Tooltip
                          contentStyle={{
                            background: "#fff",
                            border: "1px solid #e2e8f0",
                            borderRadius: "8px",
                          }}
                          labelStyle={{ color: "#334155" }}
                        />
                        <Bar dataKey="count" name="댓글 수" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </div>

              <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-slate-900">AI 분석</h2>
                  <button
                    type="button"
                    onClick={handleAnalyze}
                    disabled={analyzeLoading}
                    className="inline-flex min-h-9 items-center justify-center rounded-lg bg-slate-900 px-4 text-sm font-medium text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {analyzeLoading ? "분석 중…" : "OpenAI로 분석"}
                  </button>
                </div>
                {analyzeError && (
                  <p className="mb-3 text-sm text-red-600" role="alert">
                    {analyzeError}
                  </p>
                )}
                {!analysis && !analyzeLoading && (
                  <p className="text-sm text-slate-500">
                    버튼을 누르면 댓글 내용을 요약하고 감성 비율을 추정합니다.
                  </p>
                )}
                {analysis && (
                  <div className="flex flex-1 flex-col gap-4">
                    <div>
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
                        전체 톤
                      </p>
                      <p className="text-sm font-medium text-slate-800">{analysis.overallTone}</p>
                    </div>
                    <div>
                      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">
                        요약
                      </p>
                      <p className="text-sm leading-relaxed text-slate-700">{analysis.summary}</p>
                    </div>
                    {analysis.keywords.length > 0 && (
                      <div>
                        <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                          키워드
                        </p>
                        <ul className="flex flex-wrap gap-2">
                          {analysis.keywords.map((k) => (
                            <li
                              key={k}
                              className="rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-800"
                            >
                              {k}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="h-56 min-h-[14rem] w-full min-w-0 flex-1">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={pieData}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={48}
                            outerRadius={72}
                            paddingAngle={2}
                            label={({ name, percent }) =>
                              `${name ?? ""} ${((percent ?? 0) * 100).toFixed(0)}%`
                            }
                          >
                            {pieData.map((entry) => (
                              <Cell key={entry.key} fill={PIE_COLORS[entry.key]} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(value) =>
                              `${(Number(value ?? 0) * 100).toFixed(1)}%`
                            }
                            contentStyle={{
                              background: "#fff",
                              border: "1px solid #e2e8f0",
                              borderRadius: "8px",
                            }}
                          />
                          <Legend />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-lg font-semibold text-slate-900">댓글 목록</h2>
                <p className="text-xs text-slate-500">상위 스레드(최대 500개까지 수집)</p>
              </div>
              <div className="max-h-[28rem] overflow-auto">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 font-medium">작성일</th>
                      <th className="px-4 py-3 font-medium">작성자</th>
                      <th className="px-4 py-3 font-medium">내용</th>
                      <th className="px-4 py-3 font-medium text-right">좋아요</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {comments.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50/80">
                        <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                          {formatDay(c.publishedAt)}
                        </td>
                        <td className="max-w-[8rem] truncate px-4 py-3 text-slate-800">
                          {c.author}
                        </td>
                        <td className="max-w-md px-4 py-3 text-slate-700">
                          <span className="line-clamp-2">{c.text}</span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right text-slate-600">
                          {c.likeCount}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="mt-auto border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        API 키는 서버 환경 변수로만 사용됩니다. 클라이언트에 노출되지 않습니다.
      </footer>
    </div>
  );
}
