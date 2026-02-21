export type MatchSuggestion = {
  id: string;
  title: string;
  score: number;
};

export type MatchInfo = {
  query: string;
  confidence: number;
  mode: "all" | "contains" | "fuzzy";
  suggestions: MatchSuggestion[];
  matchedCount: number;
};

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function scoreTitle(query: string, title: string): number {
  if (!query) return 0;
  if (title === query) return 3;
  if (title.includes(query)) return 2;

  const queryTokens = new Set(query.split(" "));
  const titleTokens = new Set(title.split(" "));
  let overlap = 0;
  for (const token of queryTokens) {
    if (titleTokens.has(token)) overlap += 1;
  }

  return queryTokens.size > 0 ? overlap / queryTokens.size : 0;
}

export function matchStories<T extends { id: string; title: string }>(
  query: string,
  stories: T[]
): { matched: T[]; match: MatchInfo } {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) {
    return {
      matched: stories,
      match: {
        query,
        confidence: 1,
        mode: "all",
        suggestions: [],
        matchedCount: stories.length,
      },
    };
  }

  const scored = stories
    .map((story) => {
      const normalizedTitle = normalize(story.title);
      return {
        story,
        score: scoreTitle(normalizedQuery, normalizedTitle),
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score);

  const bestScore = scored[0]?.score ?? 0;
  const confidence = Math.min(1, bestScore / 3);
  const mode = bestScore >= 2 ? "contains" : "fuzzy";

  const matched = bestScore >= 2
    ? scored.filter((entry) => entry.score === bestScore).map((entry) => entry.story)
    : [];

  const suggestions = scored.slice(0, 3).map((entry) => ({
    id: entry.story.id,
    title: entry.story.title,
    score: entry.score,
  }));

  return {
    matched,
    match: {
      query,
      confidence,
      mode,
      suggestions,
      matchedCount: matched.length,
    },
  };
}
