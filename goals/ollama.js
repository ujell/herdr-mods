// Asks a model of Ollama. Another program can take its place with the same two functions:
// models() -> names, and ask(model, messages, schema) -> an object in the shape of `schema`.
// No imports from "herdr" here: test/ runs this file with node.

export const HOST = "http://127.0.0.1:11434";

export function ollama(host = HOST, fetcher = fetch) {
  const call = async (path, body) => {
    let r;
    try {
      r = await fetcher(`${host.replace(/\/+$/, "")}${path}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
    } catch { throw new Error("Ollama isn't running"); }
    const data = await r.json().catch(() => null);
    if (!r.ok || !data) throw new Error(data?.error ?? `Ollama answered ${r.status}`);
    return data;
  };
  return {
    // Only those that run on this computer: Ollama's cloud models would send your goals away.
    async models() {
      return ((await call("/api/tags")).models ?? []).filter((m) => !m.remote_host && !m.remote_model && !/cloud$/.test(m.name)).map((m) => m.name);
    },
    async ask(model, messages, schema) {
      const data = await call("/api/chat", { model, messages, stream: false, think: false, format: schema, options: { temperature: 0 } });
      try { return JSON.parse(data.message.content); } catch { throw new Error("The model's answer made no sense"); }
    },
  };
}
