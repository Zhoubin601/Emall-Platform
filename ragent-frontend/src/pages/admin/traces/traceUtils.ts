import type { RagTraceNode } from "@/services/ragTraceService";
export const PAGE_SIZE = 10;

/** 过滤条件直接按库里的原始值做等值查询，取值须与后端写入的常量保持一致 */
export type TraceStatus = "" | "SUCCESS" | "ERROR" | "RUNNING";
export type TraceFilters = {
  traceId: string;
  conversationId: string;
  taskId: string;
  status: TraceStatus;
};
export type TimelineNode = RagTraceNode & {
  depthValue: number;
  resolvedDurationMs: number;
  offsetMs: number;
  leftPercent: number;
  widthPercent: number;
};
export const DEFAULT_FILTERS: TraceFilters = {
  traceId: "",
  conversationId: "",
  taskId: "",
  status: ""
};
export const STATUS_OPTIONS: {
  value: TraceStatus;
  label: string;
}[] = [{
  value: "",
  label: "全部状态"
}, {
  value: "RUNNING",
  label: "运行中"
}, {
  value: "SUCCESS",
  label: "成功"
}, {
  value: "ERROR",
  label: "失败"
}];

// 后端写入的链路状态是 RUNNING / SUCCESS / ERROR / CANCELLED，这里统一归一成前端语义，各处只比归一后的值
const STATUS_ALIAS: Record<string, string> = {
  error: "failed",
  canceled: "cancelled"
};
export const normalizeStatus = (status?: string | null): string => {
  const raw = (status || "").trim().toLowerCase();
  return STATUS_ALIAS[raw] ?? raw;
};
export const statusLabel = (status?: string | null): string => {
  const normalized = normalizeStatus(status);
  if (!normalized) return "未知";
  if (normalized === "success") return "成功";
  if (normalized === "failed") return "失败";
  if (normalized === "running") return "运行中";
  if (normalized === "cancelled") return "已取消";
  return normalized.toUpperCase();
};
export const toTimestamp = (value?: string | number | null): number | null => {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  const parsedByDate = new Date(value).getTime();
  if (!Number.isNaN(parsedByDate)) return parsedByDate;
  const asNumber = Number(value);
  if (!Number.isFinite(asNumber)) return null;
  return asNumber;
};
export const formatDateTime = (value?: string | number | null): string => {
  const timestamp = toTimestamp(value);
  if (timestamp === null) return "-";
  return new Date(timestamp).toLocaleString("zh-CN");
};
export const formatDuration = (value?: number | null): string => {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  if (value < 1000) return `${Math.round(value)}ms`;
  if (value < 60_000) return `${(value / 1000).toFixed(2)}s`;
  const minute = Math.floor(value / 60_000);
  const second = (value % 60_000 / 1000).toFixed(1);
  return `${minute}m ${second}s`;
};
export const percentile = (values: number[], ratio: number): number => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.max(0, Math.min(sorted.length - 1, Math.ceil(sorted.length * ratio) - 1));
  return sorted[index];
};
export const clamp = (value: number, min: number, max: number): number => {
  return Math.min(max, Math.max(min, value));
};
const NODE_NAME_DISPLAY: Record<string, string> = {
  "rag-stream-chat": "RAG 流式对话",
  "user-first-packet": "用户感知首包",
  "llm-first-packet": "LLM 首包",
  "llm-chat-routing": "LLM 路由调度",
  "bailian-chat": "百炼 · 同步",
  "bailian-stream-chat": "百炼 · 流式",
  "ollama-chat": "Ollama · 同步",
  "ollama-stream-chat": "Ollama · 流式",
  "siliconflow-chat": "硅基流动 · 同步",
  "siliconflow-stream-chat": "硅基流动 · 流式",
  "aihubmix-chat": "AIHubMix · 同步",
  "aihubmix-stream-chat": "AIHubMix · 流式",
  "query-rewrite-and-split": "问题改写与拆分",
  "intent-resolve": "意图识别",
  "guidance-detect": "歧义引导",
  "retrieval-engine": "知识库检索",
  "multi-channel-retrieval": "多路召回",
  "context-build": "上下文组装",
  "prompt-render": "Prompt 渲染",
  "conversation-title-gen": "会话标题生成",
  "llm-stream-routing": "LLM 流式路由"
};
const toTitleCase = (raw: string): string => raw.split(/[-_\s]+/).filter(Boolean).map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
export const prettifyNodeName = (name?: string | null): string => {
  if (!name) return "-";
  const trimmed = name.trim();
  if (!trimmed) return "-";
  const mapped = NODE_NAME_DISPLAY[trimmed];
  if (mapped) return mapped;
  return toTitleCase(trimmed);
};
export const resolveNodeDuration = (node: RagTraceNode): number => {
  const durationMs = Number(node.durationMs ?? 0);
  if (Number.isFinite(durationMs) && durationMs > 0) return durationMs;
  const start = toTimestamp(node.startTime);
  const end = toTimestamp(node.endTime);
  if (start !== null && end !== null && end >= start) return end - start;
  return 0;
};
