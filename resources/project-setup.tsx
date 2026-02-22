import { McpUseProvider, useWidget, type WidgetMetadata } from "mcp-use/react";
import { useEffect, useState } from "react";
import { projectSetupPropsSchema, type ProjectSetupProps } from "../lib/schemas";

export const widgetMetadata: WidgetMetadata = {
  description: "View the current Taiga and GitHub mapping for the workspace",
  props: projectSetupPropsSchema,
  exposeAsTool: false,
  metadata: {
    invoking: "Loading project setup...",
    invoked: "Project setup ready",
  },
};

function SectionTitle({ children }: { children: string }) {
  return (
    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>
      {children}
    </div>
  );
}

function StatusBadge({ label, tone }: { label: string; tone: "good" | "warn" }) {
  const palette = tone === "good" ? ["#e9f7ef", "#1d6b3a"] : ["#fff4e5", "#8a4b00"];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 8px",
        borderRadius: 999,
        fontSize: 12,
        background: palette[0],
        color: palette[1],
        fontWeight: 600,
      }}
    >
      {label}
    </span>
  );
}

export default function ProjectSetupWidget() {
  const { props, isPending } = useWidget<ProjectSetupProps>();
  const [current, setCurrent] = useState<ProjectSetupProps["current"]>(props?.current ?? null);
  const taigaConnected = props?.taigaConnected ?? false;
  const githubConnected = props?.githubConnected ?? false;

  useEffect(() => {
    setCurrent(props?.current ?? null);
  }, [props?.current]);

  if (isPending) {
    return (
      <McpUseProvider autoSize>
        <div style={{ padding: 20, borderRadius: 16, border: "1px solid #e0e0e0" }}>
          Loading setup...
        </div>
      </McpUseProvider>
    );
  }

  return (
    <McpUseProvider autoSize>
      <div
        style={{
          padding: 20,
          borderRadius: 16,
          border: "1px solid #e0e0e0",
          background: "#ffffff",
          color: "#1a1a1a",
          fontFamily:
            '-apple-system, BlinkMacSystemFont, "Segoe UI", "Roboto", "Oxygen", "Ubuntu", "Cantarell", "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif',
        }}
      >
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 12 }}>
          Project Setup
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <StatusBadge
            label={taigaConnected ? "Taiga connected" : "Taiga not connected"}
            tone={taigaConnected ? "good" : "warn"}
          />
          <StatusBadge
            label={githubConnected ? "GitHub connected" : "GitHub not connected"}
            tone={githubConnected ? "good" : "warn"}
          />
        </div>

        <SectionTitle>Current mapping</SectionTitle>
        <div
          style={{
            padding: 12,
            borderRadius: 12,
            background: "#f7f7f7",
            border: "1px solid #e0e0e0",
          }}
        >
          <div style={{ fontSize: 13, color: "#666666", marginBottom: 6 }}>
            Taiga project
          </div>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 10 }}>
            {current?.taigaProjectName
              ? `${current.taigaProjectName} (${current.taigaProjectSlug})`
              : "Not set yet"}
          </div>
          <div style={{ fontSize: 13, color: "#666666", marginBottom: 6 }}>
            GitHub repo
          </div>
          <div style={{ fontSize: 14, fontWeight: 600 }}>
            {current?.githubRepoFullName ?? "Not set yet"}
          </div>
        </div>

        <div style={{ height: 12 }} />
        <div style={{ fontSize: 12, color: "#666666" }}>
          Use chat prompts to set or update this mapping.
        </div>
      </div>
    </McpUseProvider>
  );
}
