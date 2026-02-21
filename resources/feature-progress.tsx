import { McpUseProvider, useWidget, useWidgetTheme, type WidgetMetadata } from "mcp-use/react";
import { featureProgressPropsSchema, type FeatureProgressProps } from "../lib/schemas";

export const widgetMetadata: WidgetMetadata = {
  description: "Summarize feature progress from Taiga and GitHub",
  props: featureProgressPropsSchema,
  exposeAsTool: false,
  metadata: {
    invoking: "Analyzing feature progress...",
    invoked: "Feature progress ready",
  },
};

function useColors() {
  const theme = useWidgetTheme();

  return {
    background: theme === "dark" ? "#121212" : "#ffffff",
    surface: theme === "dark" ? "#1d1d1d" : "#f7f7f7",
    text: theme === "dark" ? "#f1f1f1" : "#1a1a1a",
    textMuted: theme === "dark" ? "#a0a0a0" : "#666666",
    border: theme === "dark" ? "#2a2a2a" : "#e0e0e0",
    accent: theme === "dark" ? "#5dd4ff" : "#0077b6",
    warning: theme === "dark" ? "#ffb86b" : "#d97706",
    success: theme === "dark" ? "#4ade80" : "#16a34a",
  };
}

function StatusBadge({ status }: { status: string }) {
  const colors = useColors();
  const isRisk = status.toLowerCase().includes("risk");
  const background = isRisk ? colors.warning : colors.success;

  return (
    <span
      style={{
        padding: "4px 10px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        color: "#0b0b0b",
        background,
      }}
    >
      {status}
    </span>
  );
}

export default function FeatureProgressWidget() {
  const { props, isPending } = useWidget<FeatureProgressProps>();
  const colors = useColors();

  if (isPending) {
    return (
      <McpUseProvider autoSize>
        <div
          style={{
            padding: 24,
            borderRadius: 16,
            border: `1px solid ${colors.border}`,
            background: colors.surface,
            color: colors.text,
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 600 }}>Loading feature progress...</div>
          <div style={{ marginTop: 8, color: colors.textMuted }}>
            Pulling sprint status and GitHub activity.
          </div>
        </div>
      </McpUseProvider>
    );
  }

  return (
    <McpUseProvider autoSize>
      <div
        style={{
          padding: 24,
          borderRadius: 20,
          border: `1px solid ${colors.border}`,
          background: colors.background,
          color: colors.text,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", gap: 16 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{props.featureName}</div>
            <div style={{ marginTop: 6, color: colors.textMuted }}>{props.summary}</div>
          </div>
          <StatusBadge status={props.status} />
        </div>

        <div style={{ marginTop: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 14 }}>
            <span>Completion</span>
            <span style={{ fontWeight: 600 }}>{props.percentComplete}%</span>
          </div>
          <div
            style={{
              marginTop: 8,
              height: 10,
              borderRadius: 999,
              background: colors.surface,
              overflow: "hidden",
              border: `1px solid ${colors.border}`,
            }}
          >
            <div
              style={{
                width: `${props.percentComplete}%`,
                height: "100%",
                background: colors.accent,
              }}
            />
          </div>
          <div style={{ marginTop: 8, color: colors.textMuted, fontSize: 13 }}>
            ETA: {props.etaDate ?? "TBD"}
          </div>
        </div>

        <div
          style={{
            marginTop: 24,
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
          }}
        >
          <div
            style={{
              padding: 16,
              borderRadius: 16,
              background: colors.surface,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Sprint</div>
            <div style={{ fontSize: 14 }}>{props.sprint.name}</div>
            <div style={{ fontSize: 13, color: colors.textMuted, marginTop: 6 }}>
              {props.sprint.completedPoints}/{props.sprint.totalPoints} points done
            </div>
            <div style={{ fontSize: 13, color: colors.textMuted, marginTop: 4 }}>
              {props.sprint.daysRemaining} days remaining
            </div>
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 16,
              background: colors.surface,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Blockers</div>
            {props.blockers.length === 0 ? (
              <div style={{ fontSize: 13, color: colors.textMuted }}>No blockers reported.</div>
            ) : (
              props.blockers.map((blocker) => (
                <div key={blocker} style={{ fontSize: 13, color: colors.textMuted }}>
                  {blocker}
                </div>
              ))
            )}
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 16,
              background: colors.surface,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Recent Commits</div>
            {props.commits.map((commit) => (
              <div key={commit.sha} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 13 }}>{commit.message}</div>
                <div style={{ fontSize: 12, color: colors.textMuted }}>
                  {commit.author} · {commit.date.slice(0, 10)}
                </div>
              </div>
            ))}
          </div>

          <div
            style={{
              padding: 16,
              borderRadius: 16,
              background: colors.surface,
              border: `1px solid ${colors.border}`,
            }}
          >
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Stories</div>
            {props.stories.map((story) => (
              <div key={story.id} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 13 }}>{story.title}</div>
                <div style={{ fontSize: 12, color: colors.textMuted }}>
                  {story.id} · {story.status.replace("_", " ")}
                </div>
              </div>
            ))}
          </div>
        </div>

        {props.match?.suggestions.length ? (
          <div style={{ marginTop: 20 }}>
            <div style={{ fontWeight: 600, marginBottom: 8 }}>Did you mean</div>
            {props.match.suggestions.map((suggestion) => (
              <div key={suggestion.id} style={{ fontSize: 13, color: colors.textMuted }}>
                {suggestion.title}
              </div>
            ))}
          </div>
        ) : null}

        <div style={{ marginTop: 20 }}>
          <div style={{ fontWeight: 600, marginBottom: 8 }}>Insights</div>
          {props.insights.map((insight) => (
            <div key={insight} style={{ fontSize: 13, color: colors.textMuted }}>
              {insight}
            </div>
          ))}
        </div>
      </div>
    </McpUseProvider>
  );
}
