<script lang="ts">
import { createVNode, createTextVNode, defineComponent, shallowRef, Fragment } from "vue";
import { refSetter, mountEffect, watchEffectWithCleanup } from "@/composables/component";
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
// worker 走 Vite 产物，不依赖运行时从 CDN 取
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import { fetchDocumentFile } from "@/services/knowledgeService";
GlobalWorkerOptions.workerSrc = workerUrl;

// 视口外提前一屏开始渲染，滚动时不至于看到空白
const PRERENDER_MARGIN = "600px";

// 高分屏按 2 倍图封顶，再高只是徒增显存
const MAX_PIXEL_RATIO = 2;
interface PdfPreviewProps {
  docId: string;
}
interface PdfPageProps {
  pdf: PDFDocumentProxy;
  pageNumber: number;
  width: number;
  aspect: number;
}

/**
 * 单页：滚动到附近才真正绘制，避免长文档一次性吃掉几百张 canvas 的显存
 */
const PdfPage = defineComponent(
  (componentProps: PdfPageProps) => {
    const canvasRef = shallowRef<HTMLCanvasElement | null>(null);
    const visible = shallowRef(false),
      setVisible = refSetter(visible);
    watchEffectWithCleanup(
      () => {
        const canvas = canvasRef.value;
        if (!canvas || visible.value) return;
        const observer = new IntersectionObserver(
          (entries) => {
            if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
          },
          {
            rootMargin: PRERENDER_MARGIN
          }
        );
        observer.observe(canvas);
        return () => observer.disconnect();
      },
      () => [visible.value]
    );
    watchEffectWithCleanup(
      () => {
        if (!visible.value || componentProps.width <= 0) return;
        let cancelled = false;
        let task: RenderTask | null = null;
        (async () => {
          const page = await componentProps.pdf.getPage(componentProps.pageNumber);
          const canvas = canvasRef.value;
          if (cancelled || !canvas) return;
          const context = canvas.getContext("2d");
          if (!context) return;
          const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO);
          const scale =
            componentProps.width /
            page.getViewport({
              scale: 1
            }).width;
          const viewport = page.getViewport({
            scale: scale * ratio
          });
          canvas.width = Math.floor(viewport.width);
          canvas.height = Math.floor(viewport.height);
          // 页面尺寸可能与首页不一致，绘制后按真实高度纠正占位值
          canvas.style.height = `${Math.floor(viewport.height / ratio)}px`;
          task = page.render({
            canvasContext: context,
            viewport
          });
          // 宽度变化触发重绘时旧任务会被 cancel，抛出的是取消而非失败
          await task.promise.catch(() => undefined);
        })();
        return () => {
          cancelled = true;
          task?.cancel();
        };
      },
      () => [componentProps.pdf, componentProps.pageNumber, visible.value, componentProps.width]
    );
    return () => {
      return createVNode(
        "canvas",
        {
          ref: canvasRef,
          class: "pdf-preview-canvas",
          style: {
            height: Math.round(componentProps.width * componentProps.aspect)
          }
        },
        null
      );
    };
  },
  {
    name: "PdfPage",
    inheritAttrs: false,
    props: ["pdf", "pageNumber", "width", "aspect"]
  }
);
/**
 * PDF 在线预览：拉取鉴权后的源文件，用 pdf.js 自行绘制
 * 不走 iframe 是因为浏览器原生阅读器自带背景、页面外框与悬浮工具栏，样式不可控且各家不一致
 */
export const PdfPreview = defineComponent(
  (componentProps: PdfPreviewProps) => {
    const listRef = shallowRef<HTMLDivElement | null>(null);
    const pdf = shallowRef<PDFDocumentProxy | null>(null),
      setPdf = refSetter(pdf);
    const aspect = shallowRef(0),
      setAspect = refSetter(aspect);
    const width = shallowRef(0),
      setWidth = refSetter(width);
    const status = shallowRef<"loading" | "done" | "error">("loading"),
      setStatus = refSetter(status);
    watchEffectWithCleanup(
      () => {
        let cancelled = false;
        let loaded: PDFDocumentProxy | null = null;
        setPdf(null);
        setStatus("loading");
        (async () => {
          try {
            const buffer = await fetchDocumentFile(componentProps.docId);
            if (cancelled) return;
            loaded = await getDocument({
              data: buffer
            }).promise;
            // 首页尺寸用作全部页面的占位高宽比，省掉逐页取元数据
            const first = await loaded.getPage(1);
            const viewport = first.getViewport({
              scale: 1
            });
            if (cancelled) return;
            setAspect(viewport.height / viewport.width);
            setPdf(loaded);
            setStatus("done");
          } catch {
            if (!cancelled) setStatus("error");
          }
        })();
        return () => {
          cancelled = true;
          loaded?.destroy();
        };
      },
      () => [componentProps.docId]
    );
    mountEffect(() => {
      const list = listRef.value;
      if (!list) return;
      const observer = new ResizeObserver(() => setWidth(list.clientWidth));
      observer.observe(list);
      setWidth(list.clientWidth);
      return () => observer.disconnect();
    });
    return () => {
      const document = pdf.value;
      return (
        // 页面自带页边距，容器再留白会把正文挤成窄条，这里让整页铺满对话框
        createVNode(
          "div",
          {
            class: "pdf-preview-content"
          },
          [
            status.value !== "done"
              ? createVNode(
                  "div",
                  {
                    class:
                      "pdf-preview-section"
                  },
                  [status.value === "loading" ? "正在加载 PDF…" : "PDF 预览失败"]
                )
              : null,
            createVNode(
              "div",
              {
                ref: listRef,
                class: "pdf-preview-stack"
              },
              [
                document && aspect.value > 0 && width.value > 0
                  ? Array.from(
                      {
                        length: document.numPages
                      },
                      (_, index) =>
                        createVNode(
                          Fragment,
                          {
                            key: index
                          },
                          [
                            index > 0
                              ? createVNode(
                                  "div",
                                  {
                                    class: "doc-page-divider pdf-preview-section-2"
                                  },
                                  [createTextVNode("第 "), index + 1, createTextVNode(" 页")]
                                )
                              : null,
                            createVNode(
                              PdfPage,
                              {
                                pdf: document,
                                pageNumber: index + 1,
                                width: width.value,
                                aspect: aspect.value
                              },
                              null
                            )
                          ]
                        )
                    )
                  : null
              ]
            )
          ]
        )
      );
    };
  },
  {
    name: "PdfPreview",
    inheritAttrs: false,
    props: ["docId"]
  }
);
export default PdfPreview;
</script>

<style scoped>
:global(.pdf-preview-canvas) {
  width: 100%;
  --tw-bg-opacity: 1;
  background-color: rgb(255 255 255 / var(--tw-bg-opacity, 1));
}

:where(.pdf-preview-content):is(.pdf-preview-content) {
  position: relative;
  flex: 1 1 0%;
  overflow: auto;
}

:where(.pdf-preview-section):is(.pdf-preview-section) {
  position: absolute;
  inset: 0px;
  z-index: 10;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.875rem;
  line-height: 1.25rem;
  color: var(--ragent-muted-text, hsl(var(--muted-foreground)));
}

:where(.pdf-preview-stack):is(.pdf-preview-stack) {
  display: flex;
  flex-direction: column;
}

:where(.pdf-preview-section-2):is(.pdf-preview-section-2) {
  padding-left: 2rem;
  padding-right: 2rem;
}
</style>
