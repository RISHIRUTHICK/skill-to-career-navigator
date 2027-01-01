// Optional AI demo. Only fixed, fictional examples are sent to the provider.
// This module is mounted inside the authenticated careerReports router.
const examples = Object.freeze({
  web: { career: "Web Development", known: ["HTML / CSS"], learn: ["JavaScript", "Git", "React"], project: "A simple portfolio website" },
  data: { career: "Data Science & AI", known: ["SQL"], learn: ["Python", "Data Science", "Machine Learning"], project: "Analyze a public sample dataset" },
  design: { career: "UI/UX Design", known: [], learn: ["Figma", "HTML / CSS"], project: "Design an accessible student dashboard prototype" },
});

const instructions = [
  "Write career-learning guidance for a fictional beginner student.",
  "Use only the supplied fictional profile. Provide a short explanation, three manageable learning steps and one practice project.",
  "Use plain text and short paragraphs. Keep it under 220 words. No URLs, personal questions, or requests for personal data.",
  "Keep the advice safe and age-appropriate for students including minors. Recommend safe, lawful educational activities only.",
  "Do not guarantee employment, salary, admissions or career success. Do not assess personal worth or discourage education.",
  "Encourage exploration at the learner's own pace and discussion with a trusted teacher or career counselor when useful.",
].join(" ");

function createDemoHandler({ env = process.env, fetchImpl = globalThis.fetch } = {}) {
  // Development-only guardrails: one request in flight and ten attempts per
  // server process. This is not a production/distributed spending limit.
  let busy = false;
  let attempts = 0;
  return async function demo(req, res) {
    res.set("Cache-Control", "no-store");
    const { example, confirmDemo } = req.body || {};
    if (confirmDemo !== true || typeof example !== "string" || !Object.hasOwn(examples, example)) {
      return res.status(400).json({ success: false, message: "Select a fictional example and confirm the AI demo." });
    }
    const key = env.OPENAI_API_KEY?.trim();
    if (env.SKILLPATH_AI_DEMO_ENABLED !== "true" || !key) {
      return res.status(503).json({ success: false, message: "The optional AI demo is disabled. Your personalized local guidance is still available." });
    }
    if (busy || attempts >= 10) {
      return res.status(429).json({ success: false, message: "The local AI demo request limit has been reached or a request is already running." });
    }
    busy = true;
    attempts += 1;
    try {
      const response = await fetchImpl("https://api.openai.com/v1/responses", {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: env.OPENAI_MODEL?.trim() || "gpt-5.4-mini",
          instructions,
          input: JSON.stringify(examples[example]),
          store: false,
          max_output_tokens: 1200,
          reasoning: { effort: "low" },
        }),
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) {
        return res.status(502).json({ success: false, message: "The AI provider could not complete the request. Check the server's API configuration, model access or usage limits." });
      }
      const data = await response.json();
      if (data?.status !== "completed" || !Array.isArray(data.output)) throw new Error("Incomplete response");
      const parts = data.output.filter((item) => item.type === "message" && item.role === "assistant").flatMap((item) => Array.isArray(item.content) ? item.content : []);
      if (parts.some((part) => part.type === "refusal")) throw new Error("Unavailable response");
      const guidance = parts.filter((part) => part.type === "output_text" && typeof part.text === "string").map((part) => part.text).join("\n").trim();
      if (!guidance || guidance.length > 5000) throw new Error("Invalid response");
      return res.json({ success: true, source: "ai-demo", guidance });
    } catch {
      // Do not log provider bodies, authorization headers, or secrets.
      return res.status(502).json({ success: false, message: "AI guidance is temporarily unavailable. You can continue using your local roadmap." });
    } finally {
      busy = false;
    }
  };
}
module.exports = { createDemoHandler };
