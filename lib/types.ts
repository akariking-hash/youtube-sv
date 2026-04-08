export type CommentItem = {
  id: string;
  text: string;
  author: string;
  publishedAt: string;
  likeCount: number;
};

export type AnalysisResult = {
  summary: string;
  overallTone: "positive" | "neutral" | "negative" | "mixed";
  sentimentFractions: {
    positive: number;
    neutral: number;
    negative: number;
  };
  keywords: string[];
};
