import MarkdownImage from "@/components/ui/MarkdownImage.vue";
import { defineComponent } from "vue";
import Markdown from "@/components/ui/markdown";
import remarkGfm from "remark-gfm";
import remarkCjkFriendly from "remark-cjk-friendly";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
interface AgentMarkdownRendererProps {
  content: string;
}

/**
 * 模型文本按 .agent-md 的实验台排版渲染
 * react-markdown v9 不再收 className 必须自己包 div 否则排版全失效
 * 代码块不做语法高亮 走纸底 mono 素块；rehype-sanitize 兜底防注入
 * 流式半截 markdown 未闭合语法会退化成原文 不会炸
 */
export const AgentMarkdownRenderer = defineComponent((componentProps: AgentMarkdownRendererProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="agent-md">
      <Markdown remarkPlugins={[[remarkGfm, {
        singleTilde: false
      }], remarkCjkFriendly]} rehypePlugins={[rehypeRaw, rehypeSanitize]} components={{
        img({
          src,
          ...props
        }) {
          return <MarkdownImage src={src} agent {...props} />;
        },
        a({
          children,
          href,
          ...props
        }) {
          return <a target="_blank" rel="noreferrer" href={href} {...props}>
                {children}
              </a>;
        }
      }} content={componentProps.content}></Markdown>
    </div>;
  };
}, {
  name: "AgentMarkdownRenderer",
  inheritAttrs: false,
  props: ["content"]
});
