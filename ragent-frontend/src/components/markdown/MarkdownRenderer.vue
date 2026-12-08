<script lang="ts">
import { mergeProps, createVNode, defineComponent, computed, shallowRef } from "vue";
import MarkdownImage from "./MarkdownImage.vue";
import { refSetter } from "@/composables/component";
import Markdown, { type MarkdownComponents } from "./markdown";
import remarkGfm from "remark-gfm";
import remarkCjkFriendly from "remark-cjk-friendly";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import { Check, Copy } from "lucide-vue-next";
import { Prism as SyntaxHighlighter } from "./syntax-highlighter";
import { oneDark, oneLight } from "./syntax-highlighter";
import { Button } from "../ui/button.vue";
import { SourceCitation } from "./SourceCitation.vue";
import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/themeStore";
import type { SourceRef } from "@/types";
interface MarkdownRendererProps {
  content: string;
  messageId?: string;
  sources?: SourceRef[];
}

// 标题字号更大 中线更高 角标要比正文多抬一点 左侧也留稍多的气口
const headingCitationStyles =
  "markdown-renderer-heading-citation-styles";
interface MarkdownNode {
  type?: string;
  value?: string;
  url?: string;
  children?: MarkdownNode[];
}
function remarkPlainSourceCitations(options?: { indexes?: number[] }) {
  const indexes = new Set(options?.indexes ?? []);
  const markerPattern = /(?:\[([1-9]\d*)\]|【([1-9]\d*)】)/g;
  return (tree: MarkdownNode) => {
    const visit = (node: MarkdownNode) => {
      if (!Array.isArray(node.children)) return;
      node.children = node.children.flatMap((child) => {
        if (child.type !== "text" || typeof child.value !== "string") {
          visit(child);
          return [child];
        }
        const parts: MarkdownNode[] = [];
        let cursor = 0;
        markerPattern.lastIndex = 0;
        for (const match of child.value.matchAll(markerPattern)) {
          const index = Number(match[1] ?? match[2]);
          if (!indexes.has(index) || match.index == null) continue;
          if (match.index > cursor) {
            parts.push({
              type: "text",
              value: child.value.slice(cursor, match.index)
            });
          }
          parts.push({
            type: "link",
            url: `#cite-${index}`,
            children: [
              {
                type: "text",
                value: String(index)
              }
            ]
          });
          cursor = match.index + match[0].length;
        }
        if (parts.length === 0) return [child];
        if (cursor < child.value.length) {
          parts.push({
            type: "text",
            value: child.value.slice(cursor)
          });
        }
        return parts;
      });
    };
    visit(tree);
  };
}
function isCitationLink(node: MarkdownNode | undefined) {
  return node?.type === "link" && /^#cite-[1-9]\d*$/.test(node.url ?? "");
}
function isBlankText(node: MarkdownNode) {
  return node.type === "text" && typeof node.value === "string" && node.value.trim() === "";
}

/**
 * 找到能承接角标的段落：段落取自身，列表 / 列表项 / 引用块递归取视觉上的最后一段
 */
function citationAnchor(node: MarkdownNode | undefined): MarkdownNode | null {
  if (!node) return null;
  if (node.type === "paragraph") return node;
  if (node.type !== "list" && node.type !== "listItem" && node.type !== "blockquote") return null;
  const children = node.children ?? [];
  for (let i = children.length - 1; i >= 0; i -= 1) {
    const anchor = citationAnchor(children[i]);
    if (anchor) return anchor;
  }
  return null;
}

/**
 * 归位角标：把脱落成独立段落的角标收回行内，并抹掉角标左侧的空白
 *
 * 其一，模型偶尔会把角标当脚注、空一行单独成段（`...结论。\n\n[1](#cite-1)`），markdown 语义上
 * 这就是 list / paragraph 的兄弟块，渲染必然独占一行。这里在 AST 上把它挪回所支撑内容的
 * 末尾，还原成行内角标；找不到合适落点（前面是标题、表格或本身就是首个块）时保持原样
 *
 * 其二，模型写 `总经理 [2]` 或软换行时，那个空格 / 换行会被渲染成约一个字宽的空隙，
 * 角标看着像飘在句子外面。角标是句子的一部分，统一贴紧前文，间距只由 margin 决定
 */
function remarkNormalizeCitations() {
  return (tree: MarkdownNode) => {
    const visit = (node: MarkdownNode) => {
      const children = node.children;
      if (!Array.isArray(children)) return;
      children.forEach(visit);
      for (let i = children.length - 1; i >= 0; i -= 1) {
        const child = children[i];
        if (child.type !== "paragraph") continue;
        const inner = child.children ?? [];
        if (!inner.some(isCitationLink)) continue;
        if (!inner.every((item) => isCitationLink(item) || isBlankText(item))) continue;
        const anchor = citationAnchor(children[i - 1]);
        if (!anchor?.children) continue;
        const tail = anchor.children[anchor.children.length - 1];
        if (tail?.type === "text" && typeof tail.value === "string") {
          tail.value = tail.value.replace(/\s+$/, "");
        }
        anchor.children.push(...inner.filter(isCitationLink));
        children.splice(i, 1);
      }
      for (let i = children.length - 1; i > 0; i -= 1) {
        if (!isCitationLink(children[i])) continue;
        const prev = children[i - 1];
        if (prev.type !== "text" || typeof prev.value !== "string") continue;
        prev.value = prev.value.replace(/\s+$/, "");
        // 前面整段只有空白（如两个角标之间）时连节点一起去掉 免得留个空文本
        if (prev.value === "") children.splice(i - 1, 1);
      }
    };
    visit(tree);
  };
}
function parseCitationIndex(href: string | undefined) {
  if (!href) return null;
  const match = /^#cite-([1-9]\d*)$/.exec(href);
  return match ? Number(match[1]) : null;
}

/**
 * 收集本条回答里可渲染为角标的编号
 *
 * 只有正文出现过规范角标 `[N](#cite-N)`，才认为模型处于引用模式：此时把它漏写成
 * `[N]`、`【N】` 的兄弟角标一并补齐。引用功能关闭（或模型没有标注）时返回空集合，
 * 正文里的 `[1]` 保持原样，不会被误升级成来源角标
 */
function resolveCitationIndexes(content: string, sources?: SourceRef[]) {
  const result = new Set<number>();
  for (const match of content.matchAll(/\[([1-9]\d*)\]\(#cite-\1\)/g)) {
    result.add(Number(match[1]));
  }
  if (result.size === 0) {
    return [];
  }
  sources?.forEach((source) => {
    if (typeof source.index === "number") result.add(source.index);
  });
  return [...result];
}
export const MarkdownRenderer = defineComponent(
  (componentProps: MarkdownRendererProps) => {
    const theme = computed(() => ((state) => state.theme)(useThemeStore()));
    const citationIndexes = computed(() =>
      resolveCitationIndexes(componentProps.content, componentProps.sources)
    );
    return () => {
      return createVNode(
        Markdown,
        {
          remarkPlugins: [
            [
              remarkGfm,
              {
                singleTilde: false
              }
            ],
            remarkCjkFriendly,
            [
              remarkPlainSourceCitations,
              {
                indexes: citationIndexes.value
              }
            ],
            remarkNormalizeCitations
          ],
          rehypePlugins: [rehypeRaw, rehypeSanitize],
          components: {
            code({ class: codeClass, children, ...props }) {
              const match = /language-(\w+)/.exec(codeClass || "");
              const language = match?.[1] || "text";
              const value = String(children).replace(/\n$/, "");

              // 没有换行时按内联代码展示
              if (!value.includes("\n")) {
                return createVNode(
                  "code",
                  mergeProps(
                    {
                      class: cn(
                        "markdown-renderer-code",
                        "markdown-renderer-code-2",
                        codeClass
                      )
                    },
                    props
                  ),
                  [children]
                );
              }
              return createVNode(
                "div",
                {
                  class:
                    "markdown-renderer-content"
                },
                [
                  createVNode(
                    "div",
                    {
                      class:
                        "markdown-renderer-section"
                    },
                    [
                      createVNode(
                        "span",
                        {
                          class:
                            "markdown-renderer-label"
                        },
                        [language]
                      ),
                      createVNode(
                        CopyButton,
                        {
                          value: value
                        },
                        null
                      )
                    ]
                  ),
                  createVNode(
                    "div",
                    {
                      class: "markdown-renderer-content-2"
                    },
                    [
                      createVNode(
                        SyntaxHighlighter,
                        {
                          language: language,
                          theme: theme.value === "dark" ? oneDark : oneLight,
                          PreTag: "div",
                          customStyle: {
                            margin: 0,
                            padding: "0.75rem 1rem",
                            background: "transparent",
                            fontSize: "13px",
                            lineHeight: "1.5"
                          },
                          showLineNumbers: false,
                          wrapLines: true
                        },
                        {
                          default: () => [value]
                        }
                      )
                    ]
                  )
                ]
              );
            },
            img({ src, alt, ...props }) {
              return createVNode(
                MarkdownImage,
                mergeProps(
                  {
                    src: src
                  },
                  props
                ),
                null
              );
            },
            a({ children, href, ...props }) {
              const citationIndex = componentProps.messageId ? parseCitationIndex(href) : null;
              if (citationIndex != null) {
                const source = componentProps.sources?.find((item) => item.index === citationIndex);
                return createVNode(
                  SourceCitation,
                  {
                    index: citationIndex,
                    messageId: componentProps.messageId,
                    source: source
                  },
                  null
                );
              }
              return createVNode(
                "a",
                mergeProps(
                  {
                    class: "markdown-renderer-a",
                    target: "_blank",
                    rel: "noreferrer",
                    href: href
                  },
                  props
                ),
                [children]
              );
            },
            h1({ children, ...props }) {
              return createVNode(
                "h1",
                mergeProps(
                  {
                    class: cn(
                      "markdown-renderer-heading",
                      headingCitationStyles
                    )
                  },
                  props
                ),
                [children]
              );
            },
            h2({ children, ...props }) {
              return createVNode(
                "h2",
                mergeProps(
                  {
                    class: cn(
                      "markdown-renderer-heading-2",
                      headingCitationStyles
                    )
                  },
                  props
                ),
                [children]
              );
            },
            h3({ children, ...props }) {
              return createVNode(
                "h3",
                mergeProps(
                  {
                    class: cn(
                      "markdown-renderer-heading-3",
                      headingCitationStyles
                    )
                  },
                  props
                ),
                [children]
              );
            },
            h4({ children, ...props }) {
              return createVNode(
                "h4",
                mergeProps(
                  {
                    class: cn(
                      "markdown-renderer-heading-4",
                      headingCitationStyles
                    )
                  },
                  props
                ),
                [children]
              );
            },
            table({ children, ...props }) {
              return createVNode(
                "div",
                {
                  class: "markdown-renderer-content-3"
                },
                [
                  createVNode(
                    "table",
                    mergeProps(
                      {
                        class:
                          "markdown-renderer-table"
                      },
                      props
                    ),
                    [children]
                  )
                ]
              );
            },
            thead({ children, ...props }) {
              return createVNode(
                "thead",
                mergeProps(
                  {
                    class: "markdown-renderer-thead"
                  },
                  props
                ),
                [children]
              );
            },
            tr({ children, ...props }) {
              return createVNode(
                "tr",
                mergeProps(
                  {
                    class: "markdown-renderer-tr"
                  },
                  props
                ),
                [children]
              );
            },
            th({ children, ...props }) {
              return createVNode(
                "th",
                mergeProps(
                  {
                    class:
                      "markdown-renderer-th"
                  },
                  props
                ),
                [children]
              );
            },
            td({ children, ...props }) {
              return createVNode(
                "td",
                mergeProps(
                  {
                    class:
                      "markdown-renderer-td"
                  },
                  props
                ),
                [children]
              );
            },
            blockquote({ children, ...props }) {
              return createVNode(
                "blockquote",
                mergeProps(
                  {
                    class:
                      "markdown-renderer-blockquote"
                  },
                  props
                ),
                [children]
              );
            },
            ul({ children, ...props }) {
              return createVNode(
                "ul",
                mergeProps(
                  {
                    class:
                      "markdown-renderer-ul"
                  },
                  props
                ),
                [children]
              );
            },
            ol({ children, ...props }) {
              return createVNode(
                "ol",
                mergeProps(
                  {
                    class:
                      "markdown-renderer-ol"
                  },
                  props
                ),
                [children]
              );
            },
            hr({ ...props }) {
              return createVNode(
                "hr",
                mergeProps(
                  {
                    class: "markdown-renderer-hr"
                  },
                  props
                ),
                null
              );
            }
          } satisfies MarkdownComponents,
          class:
            "markdown-renderer-body",
          content: componentProps.content
        },
        null
      );
    };
  },
  {
    name: "MarkdownRenderer",
    inheritAttrs: false,
    props: ["content", "messageId", "sources"]
  }
);
const CopyButton = defineComponent(
  (componentProps: { value: string }) => {
    const copied = shallowRef(false),
      setCopied = refSetter(copied);
    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(componentProps.value);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      } catch {
        setCopied(false);
      }
    };
    return () => {
      return createVNode(
        Button,
        {
          variant: "ghost",
          size: "icon",
          onClick: handleCopy,
          "aria-label": "复制代码",
          className: "markdown-renderer-button"
        },
        {
          default: () => [
            copied.value
              ? createVNode(
                  Check,
                  {
                    class: "markdown-renderer-check"
                  },
                  null
                )
              : createVNode(
                  Copy,
                  {
                    class: "markdown-renderer-copy"
                  },
                  null
                )
          ]
        }
      );
    };
  },
  {
    name: "CopyButton",
    inheritAttrs: false,
    props: ["value"]
  }
);
export default MarkdownRenderer;
</script>

<style scoped>
:where(.markdown-renderer-body):is(.markdown-renderer-body) {
  color: var(--tw-prose-body);
  font-size: 1rem;
  --tw-prose-body: #374151;
  --tw-prose-headings: #111827;
  --tw-prose-lead: #4b5563;
  --tw-prose-links: #111827;
  --tw-prose-bold: #111827;
  --tw-prose-counters: #6b7280;
  --tw-prose-bullets: #d1d5db;
  --tw-prose-hr: #e5e7eb;
  --tw-prose-quotes: #111827;
  --tw-prose-quote-borders: #e5e7eb;
  --tw-prose-captions: #6b7280;
  --tw-prose-kbd: #111827;
  --tw-prose-kbd-shadows: rgb(17 24 39 / 10%);
  --tw-prose-code: #111827;
  --tw-prose-pre-code: #e5e7eb;
  --tw-prose-pre-bg: #1f2937;
  --tw-prose-th-borders: #d1d5db;
  --tw-prose-td-borders: #e5e7eb;
  --tw-prose-invert-body: #d1d5db;
  --tw-prose-invert-headings: #fff;
  --tw-prose-invert-lead: #9ca3af;
  --tw-prose-invert-links: #fff;
  --tw-prose-invert-bold: #fff;
  --tw-prose-invert-counters: #9ca3af;
  --tw-prose-invert-bullets: #4b5563;
  --tw-prose-invert-hr: #374151;
  --tw-prose-invert-quotes: #f3f4f6;
  --tw-prose-invert-quote-borders: #374151;
  --tw-prose-invert-captions: #9ca3af;
  --tw-prose-invert-kbd: #fff;
  --tw-prose-invert-kbd-shadows: rgb(255 255 255 / 10%);
  --tw-prose-invert-code: #fff;
  --tw-prose-invert-pre-code: #d1d5db;
  --tw-prose-invert-pre-bg: rgb(0 0 0 / 50%);
  --tw-prose-invert-th-borders: #4b5563;
  --tw-prose-invert-td-borders: #374151;
  max-width: none;
  overflow-wrap: break-word;
  line-height: 1.6;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(p):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 1.25em;
  margin-bottom: 1.25em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where([class~="lead"]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-lead);
  font-size: 1.25em;
  line-height: 1.6;
  margin-top: 1.2em;
  margin-bottom: 1.2em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(a):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-links);
  text-decoration: underline;
  font-weight: 500;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(strong):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-bold);
  font-weight: 600;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(a strong):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(blockquote strong):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(thead th strong):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: decimal;
  margin-top: 1.25em;
  margin-bottom: 1.25em;
  padding-inline-start: 1.625em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="A"]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: upper-alpha;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="a"]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: lower-alpha;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="A" s]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: upper-alpha;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="a" s]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: lower-alpha;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="I"]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: upper-roman;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="i"]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: lower-roman;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="I" s]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: upper-roman;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="i" s]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: lower-roman;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol[type="1"]):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: decimal;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ul):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  list-style-type: disc;
  margin-top: 1.25em;
  margin-bottom: 1.25em;
  padding-inline-start: 1.625em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol > li):not(:where([class~="not-prose"],[class~="not-prose"] *))::marker) {
  font-weight: 400;
  color: var(--tw-prose-counters);
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ul > li):not(:where([class~="not-prose"],[class~="not-prose"] *))::marker) {
  color: var(--tw-prose-bullets);
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(dt):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-headings);
  font-weight: 600;
  margin-top: 1.25em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(hr):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  border-color: var(--tw-prose-hr);
  border-top-width: 1px;
  margin-top: 3em;
  margin-bottom: 3em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(blockquote):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  font-weight: 500;
  font-style: italic;
  color: var(--tw-prose-quotes);
  border-inline-start-width: 0.25rem;
  border-inline-start-color: var(--tw-prose-quote-borders);
  quotes: "\201C""\201D""\2018""\2019";
  margin-top: 1.6em;
  margin-bottom: 1.6em;
  padding-inline-start: 1em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(blockquote p:first-of-type):not(:where([class~="not-prose"],[class~="not-prose"] *))::before) {
  content: open-quote;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(blockquote p:last-of-type):not(:where([class~="not-prose"],[class~="not-prose"] *))::after) {
  content: close-quote;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h1):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-headings);
  font-weight: 800;
  font-size: 2.25em;
  margin-top: 0;
  margin-bottom: 0.8888889em;
  line-height: 1.1111111;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h1 strong):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  font-weight: 900;
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h2):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-headings);
  font-weight: 700;
  font-size: 1.5em;
  margin-top: 2em;
  margin-bottom: 1em;
  line-height: 1.3333333;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h2 strong):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  font-weight: 800;
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h3):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-headings);
  font-weight: 600;
  font-size: 1.25em;
  margin-top: 1.6em;
  margin-bottom: 0.6em;
  line-height: 1.6;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h3 strong):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  font-weight: 700;
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h4):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-headings);
  font-weight: 600;
  margin-top: 1.5em;
  margin-bottom: 0.5em;
  line-height: 1.5;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h4 strong):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  font-weight: 700;
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(img):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 2em;
  margin-bottom: 2em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(picture):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  display: block;
  margin-top: 2em;
  margin-bottom: 2em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(video):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 2em;
  margin-bottom: 2em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(kbd):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  font-weight: 500;
  font-family: inherit;
  color: var(--tw-prose-kbd);
  box-shadow: 0 0 0 1px var(--tw-prose-kbd-shadows), 0 3px 0 var(--tw-prose-kbd-shadows);
  font-size: 0.875em;
  border-radius: 0.3125rem;
  padding-top: 0.1875em;
  padding-inline-end: 0.375em;
  padding-bottom: 0.1875em;
  padding-inline-start: 0.375em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-code);
  font-weight: 600;
  font-size: 0.875em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(code):not(:where([class~="not-prose"],[class~="not-prose"] *))::before) {
  content: "`";
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(code):not(:where([class~="not-prose"],[class~="not-prose"] *))::after) {
  content: "`";
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(a code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h1 code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h2 code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
  font-size: 0.875em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h3 code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
  font-size: 0.9em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h4 code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(blockquote code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(thead th code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(pre):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-pre-code);
  background-color: var(--tw-prose-pre-bg);
  overflow-x: auto;
  font-weight: 400;
  font-size: 0.875em;
  line-height: 1.7142857;
  margin-top: 1.7142857em;
  margin-bottom: 1.7142857em;
  border-radius: 0.375rem;
  padding-top: 0.8571429em;
  padding-inline-end: 1.1428571em;
  padding-bottom: 0.8571429em;
  padding-inline-start: 1.1428571em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(pre code):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  background-color: transparent;
  border-width: 0;
  border-radius: 0;
  padding: 0;
  font-weight: inherit;
  color: inherit;
  font-size: inherit;
  font-family: inherit;
  line-height: inherit;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(pre code):not(:where([class~="not-prose"],[class~="not-prose"] *))::before) {
  content: none;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(pre code):not(:where([class~="not-prose"],[class~="not-prose"] *))::after) {
  content: none;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(table):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  width: 100%;
  table-layout: auto;
  margin-top: 2em;
  margin-bottom: 2em;
  font-size: 0.875em;
  line-height: 1.7142857;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(thead):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  border-bottom-width: 1px;
  border-bottom-color: var(--tw-prose-th-borders);
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(thead th):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-headings);
  font-weight: 600;
  vertical-align: bottom;
  padding-inline-end: 0.5714286em;
  padding-bottom: 0.5714286em;
  padding-inline-start: 0.5714286em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(tbody tr):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  border-bottom-width: 1px;
  border-bottom-color: var(--tw-prose-td-borders);
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(tbody tr:last-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  border-bottom-width: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(tbody td):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  vertical-align: baseline;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(tfoot):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  border-top-width: 1px;
  border-top-color: var(--tw-prose-th-borders);
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(tfoot td):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  vertical-align: top;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(th, td):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  text-align: start;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(figure > *):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0;
  margin-bottom: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(figcaption):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  color: var(--tw-prose-captions);
  font-size: 0.875em;
  line-height: 1.4285714;
  margin-top: 0.8571429em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(picture > img):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0;
  margin-bottom: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(li):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0.5em;
  margin-bottom: 0.5em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ol > li):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  padding-inline-start: 0.375em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ul > li):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  padding-inline-start: 0.375em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(.markdown-renderer-body > ul > li p):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0.75em;
  margin-bottom: 0.75em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(.markdown-renderer-body > ul > li > p:first-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 1.25em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(.markdown-renderer-body > ul > li > p:last-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-bottom: 1.25em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(.markdown-renderer-body > ol > li > p:first-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 1.25em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(.markdown-renderer-body > ol > li > p:last-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-bottom: 1.25em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(ul ul, ul ol, ol ul, ol ol):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0.75em;
  margin-bottom: 0.75em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(dl):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 1.25em;
  margin-bottom: 1.25em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(dd):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0.5em;
  padding-inline-start: 1.625em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(hr + *):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h2 + *):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h3 + *):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(h4 + *):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(thead th:first-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  padding-inline-start: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(thead th:last-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  padding-inline-end: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(tbody td, tfoot td):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  padding-top: 0.5714286em;
  padding-inline-end: 0.5714286em;
  padding-bottom: 0.5714286em;
  padding-inline-start: 0.5714286em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(tbody td:first-child, tfoot td:first-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  padding-inline-start: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(tbody td:last-child, tfoot td:last-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  padding-inline-end: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(figure):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 2em;
  margin-bottom: 2em;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(.markdown-renderer-body > :first-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-top: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:where(.markdown-renderer-body > :last-child):not(:where([class~="not-prose"],[class~="not-prose"] *))) {
  margin-bottom: 0;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body):is(.dark *) {
  --tw-prose-body: var(--tw-prose-invert-body);
  --tw-prose-headings: var(--tw-prose-invert-headings);
  --tw-prose-lead: var(--tw-prose-invert-lead);
  --tw-prose-links: var(--tw-prose-invert-links);
  --tw-prose-bold: var(--tw-prose-invert-bold);
  --tw-prose-counters: var(--tw-prose-invert-counters);
  --tw-prose-bullets: var(--tw-prose-invert-bullets);
  --tw-prose-hr: var(--tw-prose-invert-hr);
  --tw-prose-quotes: var(--tw-prose-invert-quotes);
  --tw-prose-quote-borders: var(--tw-prose-invert-quote-borders);
  --tw-prose-captions: var(--tw-prose-invert-captions);
  --tw-prose-kbd: var(--tw-prose-invert-kbd);
  --tw-prose-kbd-shadows: var(--tw-prose-invert-kbd-shadows);
  --tw-prose-code: var(--tw-prose-invert-code);
  --tw-prose-pre-code: var(--tw-prose-invert-pre-code);
  --tw-prose-pre-bg: var(--tw-prose-invert-pre-bg);
  --tw-prose-th-borders: var(--tw-prose-invert-th-borders);
  --tw-prose-td-borders: var(--tw-prose-invert-td-borders);
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:is(:where(h1, h2, h3, h4, h5, h6, th):not(:where([class~="not-prose"],[class~="not-prose"] *)))) {
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:is(:where(p):not(:where([class~="not-prose"],[class~="not-prose"] *)))) {
  line-height: 1.625;
  --tw-text-opacity: 1;
  color: rgb(51 51 51 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:is(:where(strong):not(:where([class~="not-prose"],[class~="not-prose"] *)))) {
  --tw-text-opacity: 1;
  color: rgb(26 26 26 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:is(:where(li):not(:where([class~="not-prose"],[class~="not-prose"] *)))) {
  --tw-text-opacity: 1;
  color: rgb(51 51 51 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:is(:where(h1, h2, h3, h4, h5, h6, th):not(:where([class~="not-prose"],[class~="not-prose"] *))):is(.dark *)) {
  --tw-text-opacity: 1;
  color: rgb(238 238 238 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:is(:where(p):not(:where([class~="not-prose"],[class~="not-prose"] *))):is(.dark *)) {
  --tw-text-opacity: 1;
  color: rgb(204 204 204 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:is(:where(strong):not(:where([class~="not-prose"],[class~="not-prose"] *))):is(.dark *)) {
  --tw-text-opacity: 1;
  color: rgb(238 238 238 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(:is(:where(li):not(:where([class~="not-prose"],[class~="not-prose"] *))):is(.dark *)) {
  --tw-text-opacity: 1;
  color: rgb(204 204 204 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading-citation-styles [data-source-citation]) {
  top: -3px;
  margin-left: 0.25rem;
  margin-right: 0px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-code) {
  margin-left: 0.125rem;
  margin-right: 0.125rem;
  border-radius: 0.25rem;
  --tw-bg-opacity: 1;
  background-color: rgb(246 248 250 / var(--tw-bg-opacity, 1));
  padding-left: 0.375rem;
  padding-right: 0.375rem;
  padding-top: 0.125rem;
  padding-bottom: 0.125rem;
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 13px;
  --tw-text-opacity: 1;
  color: rgb(36 41 47 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-code-2:is(.dark *)) {
  --tw-bg-opacity: 1;
  background-color: rgb(22 27 34 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(201 209 217 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-content) {
  margin-top: 0.75rem;
  margin-bottom: 0.75rem;
  overflow: hidden;
  border-radius: 0.375rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(208 215 222 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(246 248 250 / var(--tw-bg-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-content:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(48 54 61 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(22 27 34 / var(--tw-bg-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-section) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(208 215 222 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(246 248 250 / var(--tw-bg-opacity, 1));
  padding-left: 0.75rem;
  padding-right: 0.75rem;
  padding-top: 0.375rem;
  padding-bottom: 0.375rem;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-section:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(48 54 61 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(22 27 34 / var(--tw-bg-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-label) {
  font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  --tw-text-opacity: 1;
  color: rgb(87 96 106 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-label:is(.dark *)) {
  --tw-text-opacity: 1;
  color: rgb(139 148 158 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-content-2) {
  overflow-x: auto;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-a) {
  --tw-text-opacity: 1;
  color: rgb(9 105 218 / var(--tw-text-opacity, 1));
  text-underline-offset: 4px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-a:hover) {
  text-decoration-line: underline;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-a:is(.dark *)) {
  --tw-text-opacity: 1;
  color: rgb(88 166 255 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading) {
  margin-top: 1.5rem;
  margin-bottom: 1rem;
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(208 215 222 / var(--tw-border-opacity, 1));
  padding-bottom: 0.5rem;
  font-size: 1.875rem;
  font-weight: 700;
  line-height: 1.25;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading:first-child) {
  margin-top: 0px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(48 54 61 / var(--tw-border-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading-2) {
  margin-top: 1.5rem;
  margin-bottom: 1rem;
  border-bottom-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(208 215 222 / var(--tw-border-opacity, 1));
  padding-bottom: 0.375rem;
  font-size: 1.5rem;
  font-weight: 700;
  line-height: 1.25;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading-2:first-child) {
  margin-top: 0px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading-2:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(48 54 61 / var(--tw-border-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading-3) {
  margin-top: 1.25rem;
  margin-bottom: 0.75rem;
  font-size: 1.25rem;
  font-weight: 700;
  line-height: 1.375;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading-3:first-child) {
  margin-top: 0px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading-4) {
  margin-top: 1rem;
  margin-bottom: 0.5rem;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.375;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-heading-4:first-child) {
  margin-top: 0px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-content-3) {
  margin-top: 1.5rem;
  margin-bottom: 1.5rem;
  width: 100%;
  min-width: 0px;
  overflow-x: auto;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-table) {
  width: 100%;
  border-collapse: separate;
  --tw-border-spacing-x: 0px;
  --tw-border-spacing-y: 0px;
  border-spacing: var(--tw-border-spacing-x) var(--tw-border-spacing-y);
  overflow: hidden;
  border-radius: 0.5rem;
  border-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(208 215 222 / var(--tw-border-opacity, 1));
  font-size: 0.875rem;
  line-height: 1.25rem;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-table:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(48 54 61 / var(--tw-border-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-table tr:last-child>td) {
  border-bottom-width: 0px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-thead) {
  --tw-bg-opacity: 1;
  background-color: rgb(234 238 242 / var(--tw-bg-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-thead:is(.dark *)) {
  --tw-bg-opacity: 1;
  background-color: rgb(33 38 45 / var(--tw-bg-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-tr) {
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-tr:hover) {
  background-color: rgb(246 248 250 / 0.6);
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-tr:hover:is(.dark *)) {
  background-color: rgb(22 27 34 / 0.6);
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-th) {
  overflow-wrap: break-word;
  border-bottom-width: 1px;
  border-right-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(208 215 222 / var(--tw-border-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  text-align: left;
  vertical-align: middle;
  font-size: 0.875rem;
  line-height: 1.25rem;
  font-weight: 600;
  --tw-text-opacity: 1;
  color: rgb(36 41 47 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-th:last-child) {
  border-right-width: 0px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-th:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(48 54 61 / var(--tw-border-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(201 209 217 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-td) {
  overflow-wrap: break-word;
  border-bottom-width: 1px;
  border-right-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(208 215 222 / var(--tw-border-opacity, 1));
  padding-left: 0.5rem;
  padding-right: 0.5rem;
  padding-top: 0.5rem;
  padding-bottom: 0.5rem;
  vertical-align: middle;
  font-size: 0.875rem;
  line-height: 1.25rem;
  --tw-text-opacity: 1;
  color: rgb(36 41 47 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-td:last-child) {
  border-right-width: 0px;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-td:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(48 54 61 / var(--tw-border-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(201 209 217 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-blockquote) {
  margin-top: 1.25rem;
  margin-bottom: 1.25rem;
  border-top-right-radius: 0.375rem;
  border-bottom-right-radius: 0.375rem;
  border-left-width: 4px;
  --tw-border-opacity: 1;
  border-color: rgb(9 105 218 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(246 248 250 / var(--tw-bg-opacity, 1));
  padding-left: 1.5rem;
  padding-right: 1.5rem;
  padding-top: 1rem;
  padding-bottom: 1rem;
  font-style: italic;
  --tw-text-opacity: 1;
  color: rgb(36 41 47 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-blockquote:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(88 166 255 / var(--tw-border-opacity, 1));
  --tw-bg-opacity: 1;
  background-color: rgb(22 27 34 / var(--tw-bg-opacity, 1));
  --tw-text-opacity: 1;
  color: rgb(201 209 217 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-blockquote p:first-of-type::before) {
  --tw-content: none;
  content: var(--tw-content);
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-blockquote p:last-of-type::after) {
  --tw-content: none;
  content: var(--tw-content);
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ul) {
  margin-top: 1rem;
  margin-bottom: 1rem;
  list-style-type: disc;
  padding-left: 1.5rem;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ul > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ul *::marker) {
  color: rgb(110 119 129 );
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ul::marker) {
  color: rgb(110 119 129 );
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ul *:is(.dark *)::marker) {
  color: rgb(139 148 158 );
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ul:is(.dark *)::marker) {
  color: rgb(139 148 158 );
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ul ol) {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ul ul) {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ol) {
  margin-top: 1rem;
  margin-bottom: 1rem;
  list-style-type: decimal;
  padding-left: 1.5rem;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ol > :not([hidden]) ~ :not([hidden])) {
  --tw-space-y-reverse: 0;
  margin-top: calc(0.5rem * calc(1 - var(--tw-space-y-reverse)));
  margin-bottom: calc(0.5rem * var(--tw-space-y-reverse));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ol *::marker) {
  color: rgb(110 119 129 );
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ol::marker) {
  color: rgb(110 119 129 );
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ol *:is(.dark *)::marker) {
  color: rgb(139 148 158 );
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ol:is(.dark *)::marker) {
  color: rgb(139 148 158 );
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ol ol) {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-ol ul) {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-hr) {
  margin-top: 1.5rem;
  margin-bottom: 1.5rem;
  border-width: 0px;
  border-top-width: 1px;
  --tw-border-opacity: 1;
  border-color: rgb(208 215 222 / var(--tw-border-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-hr:is(.dark *)) {
  --tw-border-opacity: 1;
  border-color: rgb(48 54 61 / var(--tw-border-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-button) {
  height: 1.75rem;
  width: 1.75rem;
  transition-property: color, background-color, border-color, text-decoration-color, fill, stroke;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: 150ms;
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-button:hover) {
  --tw-bg-opacity: 1;
  background-color: rgb(234 238 242 / var(--tw-bg-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-button:hover:is(.dark *)) {
  --tw-bg-opacity: 1;
  background-color: rgb(48 54 61 / var(--tw-bg-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-check) {
  height: 0.875rem;
  width: 0.875rem;
  --tw-text-opacity: 1;
  color: rgb(22 163 74 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-check:is(.dark *)) {
  --tw-text-opacity: 1;
  color: rgb(74 222 128 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-copy) {
  height: 0.875rem;
  width: 0.875rem;
  --tw-text-opacity: 1;
  color: rgb(87 96 106 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body) :deep(.markdown-renderer-copy:is(.dark *)) {
  --tw-text-opacity: 1;
  color: rgb(139 148 158 / var(--tw-text-opacity, 1));
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(code) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(pre) {
  background-color: #f9fafb;
  color: #1f2937;
}

/* 缩小 Markdown 元素之间的间距 */
:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(> * + *) {
  margin-top: 0.75rem;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(h1) {
  margin-top: 1rem;
  margin-bottom: 0.75rem;
}
:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(h2) {
  margin-top: 1rem;
  margin-bottom: 0.75rem;
}
:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(h3) {
  margin-top: 0.75rem;
  margin-bottom: 0.5rem;
}
:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(h4) {
  margin-top: 0.75rem;
  margin-bottom: 0.5rem;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(p) {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(ul),
:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(ol) {
  margin-top: 0.75rem;
  margin-bottom: 0.75rem;
}

:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(li) {
  margin-top: 0.5rem;
  margin-bottom: 0.5rem;
}

/* 表格间距优化 */
:where(.markdown-renderer-body):is(.markdown-renderer-body) :deep(table) {
  margin-top: 0.75rem;
  margin-bottom: 0.75rem;
}
</style>
