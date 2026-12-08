import { readFile, readdir } from "node:fs/promises";
import { setTimeout as wait } from "node:timers/promises";

const apiBase = (process.env.RAGENT_API_BASE_URL || "http://127.0.0.1:9090/api/ragent").replace(/\/+$/, "");
const sourceDirectory = new URL("../ragent-server/resources/docs/knowledge/biz/emall/", import.meta.url);
const collectionName = "emall_customer_service";
const knowledgeBaseName = "E-MALL 商城客服";
const embeddingModel = process.env.RAGENT_EMBEDDING_MODEL || "qwen-emb-8b";

async function request(path, { method = "GET", token, body } = {}) {
  const headers = token ? { Authorization: token } : {};
  if (body && !(body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
    body = JSON.stringify(body);
  }
  const response = await fetch(apiBase + path, { method, headers, body, signal: AbortSignal.timeout(30_000) });
  const result = await response.json().catch(() => null);
  if (!response.ok || result?.code !== "0") {
    throw new Error(`${method} ${path}：${result?.message || `HTTP ${response.status}`}`);
  }
  return result.data;
}

async function getToken() {
  if (process.env.RAGENT_ADMIN_TOKEN) return process.env.RAGENT_ADMIN_TOKEN;
  const username = process.env.RAGENT_ADMIN_USERNAME;
  const password = process.env.RAGENT_ADMIN_PASSWORD;
  if (!username || !password) {
    throw new Error("请提供 RAGENT_ADMIN_TOKEN，或设置 RAGENT_ADMIN_USERNAME 和 RAGENT_ADMIN_PASSWORD。");
  }
  const login = await request("/auth/login", { method: "POST", body: { username, password } });
  if (!login?.token) throw new Error("登录返回中缺少管理员令牌。");
  return login.token;
}

async function listAll(path, token) {
  const records = [];
  for (let current = 1; ; current++) {
    const page = await request(`${path}?current=${current}&size=100`, { token });
    records.push(...page.records);
    if (!page.records.length || records.length >= Number(page.total)) return records;
  }
}

async function findKnowledgeBase(token) {
  if (process.env.RAGENT_EMALL_KB_ID) {
    const id = encodeURIComponent(process.env.RAGENT_EMALL_KB_ID);
    return request(`/knowledge-base/${id}`, { token });
  }
  const existing = (await listAll("/knowledge-base", token)).filter(kb =>
    kb.collectionName === collectionName || kb.name.replace(/\s/g, "") === "E-MALL商城客服"
  );
  if (existing.length > 1) {
    throw new Error("找到多个商城客服知识库，请通过 RAGENT_EMALL_KB_ID 指定目标。");
  }
  if (existing.length === 1) return existing[0];
  const id = await request("/knowledge-base", {
    method: "POST", token, body: { name: knowledgeBaseName, collectionName, embeddingModel }
  });
  return { id, name: knowledgeBaseName };
}

async function uploadDocument(knowledgeId, filename, token) {
  const contents = await readFile(new URL(filename, sourceDirectory));
  const form = new FormData();
  form.set("sourceType", "file");
  form.set("processMode", "chunk");
  form.set("ingestionSpec", JSON.stringify({ parseProfile: "fast", maxChars: 512, overlapChars: 64 }));
  form.set("file", new Blob([contents], { type: "text/markdown" }), filename);
  return request(`/knowledge-base/${knowledgeId}/docs/upload`, { method: "POST", token, body: form });
}

async function run() {
  const filenames = (await readdir(sourceDirectory)).filter(name => /^E-MALL-\d{2}-.+\.md$/u.test(name)).sort();
  if (!filenames.length) throw new Error("未找到 E-MALL 知识库文档。");
  const token = await getToken();
  const knowledgeBase = await findKnowledgeBase(token);
  const knowledgeId = encodeURIComponent(knowledgeBase.id);
  const existing = await listAll(`/knowledge-base/${knowledgeId}/docs`, token);
  const indexed = new Map();
  const pending = new Map();

  console.log(`导入到 ${knowledgeBase.name}（${knowledgeBase.id}）`);
  for (const filename of filenames) {
    const matches = existing.filter(doc => doc.docName === filename);
    if (matches.length > 1 || matches[0]?.enabled === false) {
      throw new Error(`${filename} 存在重名记录或已被停用，请在知识库后台核对。`);
    }
    const doc = matches[0] ?? await uploadDocument(knowledgeId, filename, token);
    const path = `/knowledge-base/docs/${encodeURIComponent(doc.id)}`;
    if (doc.status === "success" && Number(doc.chunkCount) > 0) {
      indexed.set(filename, doc.chunkCount);
      continue;
    }
    if (doc.status !== "running") await request(`${path}/chunk`, { method: "POST", token });
    pending.set(filename, path);
    console.log(`${filename} 等待分块`);
  }

  const deadline = Date.now() + 5 * 60_000;
  while (pending.size && Date.now() < deadline) {
    for (const [filename, path] of pending) {
      const doc = await request(path, { token });
      if (doc.status === "failed" || (doc.status === "success" && !Number(doc.chunkCount))) {
        throw new Error(`${filename} 分块失败，请查看该文档的分块日志。`);
      }
      if (doc.status === "success") {
        indexed.set(filename, doc.chunkCount);
        pending.delete(filename);
      }
    }
    if (pending.size) await wait(3000);
  }
  if (pending.size) throw new Error(`分块尚未结束：${[...pending.keys()].join("、")}。可稍后再次运行核对状态。`);
  for (const [filename, chunks] of indexed) console.log(`${filename} 已入库（${chunks} 个分块）`);
}

run().catch(error => {
  console.error(`商城知识库导入失败：${error.message}${error.cause ? ` (${error.cause.message})` : ""}`);
  process.exitCode = 1;
});
