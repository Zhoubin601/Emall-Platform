import { API_BASE_URL } from "@/services/baseUrl";
import { refSetter, watchEffectWithCleanup } from "@/composables/component";
import { defineComponent, defineAsyncComponent, computed, shallowRef, type VNodeChild } from "vue";
import { AsyncBoundary as Suspense } from "@/components/ui/async-boundary";
import { Download } from "lucide-vue-next";
import { MarkdownRenderer } from "@/components/chat/MarkdownRenderer";
import { csvToMarkdown } from "@/lib/csvToMarkdown";
import { fetchDocumentFile, previewDocument } from "@/services/knowledgeService";

// xlsx 预览依赖较重(exceljs + x-data-spreadsheet)，懒加载避免拖累主包
const SpreadsheetPreview = defineAsyncComponent(() => import("@/components/admin/SpreadsheetPreview.vue"));

// docx-preview 只在预览 Word 时加载，避免增大知识库列表首包
const DocxPreview = defineAsyncComponent(() => import("@/components/document/DocxPreview.vue"));

// pdf.js 同理，含 worker 体积不小
const PdfPreview = defineAsyncComponent(() => import("@/components/document/PdfPreview").then(m => m.PdfPreview));
const IMAGE_EXTS = ["png", "jpg", "jpeg", "svg", "gif", "webp", "bmp"];
export const isSpreadsheetType = (ext?: string | null) => {
  const e = (ext || "").toLowerCase();
  return e === "xlsx" || e === "xls";
};
export const isImageType = (ext?: string | null) => IMAGE_EXTS.includes((ext || "").toLowerCase());
export const isDocxType = (ext?: string | null) => (ext || "").toLowerCase() === "docx";
export const isPreviewableType = (ext?: string | null) => {
  const type = (ext || "").toLowerCase();
  return ["pdf", "csv", "markdown", "txt"].includes(type) || isDocxType(type) || isSpreadsheetType(type) || isImageType(type);
};

// 剥离 markdown 头部的 front-matter，单独展示
export const parseFrontMatter = (content: string): {
  head: string | null;
  body: string;
} => {
  if (content.startsWith("---\n")) {
    const end = content.indexOf("\n---\n", 4);
    if (end > 0) {
      return {
        head: content.substring(4, end),
        body: content.substring(end + 5)
      };
    }
  }
  return {
    head: null,
    body: content
  };
};
interface DocumentPreviewProps {
  docId: string;
  fileType?: string | null;
  docName?: string | null;
}
const Centered = defineComponent((componentProps: {
  children?: VNodeChild;
}, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  return () => {
    return <div class="flex flex-1 items-center justify-center py-16 text-sm text-muted-foreground">{componentSlots.default?.()}</div>;
  };
}, {
  name: "Centered",
  inheritAttrs: false,
  props: []
});
const DownloadFallback = defineComponent((componentProps: DocumentPreviewProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const handleDownload = async () => {
    const buffer = await fetchDocumentFile(componentProps.docId);
    const url = URL.createObjectURL(new Blob([buffer]));
    const anchor = document.createElement("a");
    anchor.href = url;
    const name = componentProps.docName || `document-${componentProps.docId}`;
    const hasExt = /\.[^./\\]+$/.test(name);
    anchor.download = !hasExt && componentProps.fileType ? `${name}.${componentProps.fileType.toLowerCase()}` : name;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
  };
  return () => {
    return <div class="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-sm text-muted-foreground">
      <span>该格式暂不支持在线预览</span>
      <button type="button" onClick={handleDownload} class="inline-flex items-center gap-1.5 rounded-full border border-[#EAEAEA] bg-[#F7F7F8] px-3 py-1.5 text-[#666666] transition-colors hover:border-[#DCDCDC] hover:bg-[#F0F0F1] hover:text-[#1A1A1A]">
        <Download class="h-3.5 w-3.5" />
        下载原文件
      </button>
    </div>;
  };
}, {
  name: "DownloadFallback",
  inheritAttrs: false,
  props: ["docId", "fileType", "docName"]
});
/**
 * 文档预览：按文件类型直出原文件
 * pdf→canvas、docx→HTML、xlsx/xls→表格预览、图片→img、csv→表格化 markdown、markdown→正文、txt→纯文本；其余类型给下载入口
 */
export const DocumentPreview = defineComponent((componentProps: DocumentPreviewProps, {
  attrs: componentAttrs,
  slots: componentSlots,
  expose
}) => {
  const type = computed(() => (componentProps.fileType || "").toLowerCase());
  const isPdf = computed(() => type.value === "pdf");
  const isDocx = computed(() => isDocxType(type.value));
  const isSheet = computed(() => isSpreadsheetType(type.value));
  const isImage = computed(() => isImageType(type.value));
  const isCsv = computed(() => type.value === "csv");
  const isMarkdown = computed(() => type.value === "markdown");
  const isPlainText = computed(() => type.value === "txt");
  const needsText = computed(() => isCsv.value || isMarkdown.value || isPlainText.value);
  const content = shallowRef(""),
    setContent = refSetter(content);
  const status = shallowRef<"loading" | "done" | "error">("loading"),
    setStatus = refSetter(status);
  const fileUrl = computed(() => `${API_BASE_URL}/knowledge-base/docs/${componentProps.docId}/file`);
  watchEffectWithCleanup(() => {
    if (!needsText.value) {
      return;
    }
    let cancelled = false;
    setStatus("loading");
    (async () => {
      try {
        if (isCsv.value || isPlainText.value) {
          const buffer = await fetchDocumentFile(componentProps.docId);
          if (cancelled) return;
          const text = new TextDecoder("utf-8").decode(buffer);
          setContent(isCsv.value ? csvToMarkdown(text) : text);
        } else {
          const text = await previewDocument(componentProps.docId);
          if (cancelled) return;
          setContent(text);
        }
        if (!cancelled) setStatus("done");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, () => [componentProps.docId, isCsv.value, isPlainText.value, needsText.value]);
  return () => {
    if (isPdf.value) {
      return <Suspense fallback={<Centered v-slots={{
        default: () => ["\u52A0\u8F7D\u4E2D\u2026"]
      }} />} v-slots={{
        default: () => [<PdfPreview docId={componentProps.docId} />]
      }} />;
    }
    if (isDocx.value) {
      return <Suspense fallback={<Centered v-slots={{
        default: () => ["\u52A0\u8F7D\u4E2D\u2026"]
      }} />} v-slots={{
        default: () => [<DocxPreview docId={componentProps.docId} />]
      }} />;
    }
    if (isSheet.value) {
      return <Suspense fallback={<Centered v-slots={{
        default: () => ["\u52A0\u8F7D\u4E2D\u2026"]
      }} />} v-slots={{
        default: () => [<SpreadsheetPreview docId={componentProps.docId} />]
      }} />;
    }
    if (isImage.value) {
      return <div class="flex flex-1 items-center justify-center overflow-auto bg-[#F7F7F8] p-4">
        <img class="max-h-full max-w-full object-contain" src={fileUrl.value} alt={componentProps.docName || ""} />
      </div>;
    }
    if (!needsText.value) {
      return <DownloadFallback docId={componentProps.docId} docName={componentProps.docName} fileType={componentProps.fileType} />;
    }
    if (status.value === "loading") {
      return <Centered v-slots={{
        default: () => ["\u6B63\u5728\u52A0\u8F7D\u6587\u6863\u5185\u5BB9\u2026"]
      }} />;
    }
    if (status.value === "error") {
      return <DownloadFallback docId={componentProps.docId} docName={componentProps.docName} fileType={componentProps.fileType} />;
    }
    if (isPlainText.value) {
      return <div class="flex-1 overflow-auto px-6 py-4">
        <pre class="whitespace-pre-wrap break-words font-mono text-sm leading-6 text-foreground">{content.value}</pre>
      </div>;
    }
    const _derived = computed(() => parseFrontMatter(content.value));
    return <div class="flex-1 overflow-y-auto">
      {_derived.value.head ? <pre class="mx-6 mt-4 overflow-auto rounded-lg border bg-slate-50 px-4 py-3 font-mono text-xs leading-relaxed text-slate-600">
          {_derived.value.head}
        </pre> : null}
      <div class="px-6 py-4">
        <MarkdownRenderer content={_derived.value.body} />
      </div>
    </div>;
  };
}, {
  name: "DocumentPreview",
  inheritAttrs: false,
  props: ["docId", "fileType", "docName"]
});
