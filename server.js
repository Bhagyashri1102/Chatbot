// import express from "express";
// import cors from "cors";
// import dotenv from "dotenv";
// import OpenAI from "openai";
// import path from "path";
// import { fileURLToPath } from "url";

// dotenv.config();

// const app = express();
// app.use(cors({
//   origin: true,
//   methods: ["GET", "POST", "OPTIONS"],
//   allowedHeaders: ["Content-Type"],
// }));
// app.use(express.json({ limit: "1mb" }));

// // Simple request logger to debug method/path/status
// app.use((req, res, next) => {
//   const start = Date.now();
//   res.on('finish', () => {
//     const ms = Date.now() - start;
//     console.log(`${req.method} ${req.url} -> ${res.statusCode} ${ms}ms`);
//   });
//   next();
// });

// const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// // Guard: only block GET; let POST and preflight (OPTIONS) through
// app.all("/api/chat", (req, res, next) => {
//   if (req.method === "GET") {
//     return res.status(405).json({ error: { message: "Use POST /api/chat", allow: "POST" } });
//   }
//   return next();
// });

// // Optional explicit GET for clarity if accessed directly
// app.get("/api/chat", (req, res) => {
//   res.status(405).json({ error: { message: "Use POST /api/chat", allow: "POST" } });
// });

// app.post("/api/chat", async (req, res) => {
//   try {
//     const { messages } = req.body ?? {};
//     if (!Array.isArray(messages) || messages.length === 0) {
//       return res.status(400).json({ error: { message: "messages array required" } });
//     }

//     const completion = await openai.chat.completions.create({
//       model: "gpt-4o",
//       messages
//     });

//     res.json(
//       completion.choices?.[0]?.message ?? {
//         role: "assistant",
//         content: "Sorry, no response."
//       }
//     );
//   } catch (err) {
//     // Log more details for debugging
//     const upstream = err?.response?.data || undefined;
//     const message = upstream?.error?.message || err?.message || (typeof err === "string" ? err : "Upstream error");
//     const code = upstream?.error?.code || err?.code;
//     const type = upstream?.error?.type;
//     console.error("/api/chat error:", { message, code, type, upstream });
//     res.status(500).json({ error: { message, code, type } });
//   }
// });

// // Simple health check to verify server and env
// app.get("/api/health", (req, res) => {
//   const hasKey = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.startsWith("sk-"));
//   res.json({ ok: true, openaiKeyLoaded: hasKey });
// });

// // Deep health check: attempt a small upstream call and return detailed error info
// app.get("/api/health/openai", async (req, res) => {
//   try {
//     // Light-weight call: list models metadata
//     const models = await openai.models.list();
//     const first = models?.data?.[0]?.id || null;
//     res.json({ ok: true, sampleModel: first, count: Array.isArray(models?.data) ? models.data.length : undefined });
//   } catch (err) {
//     const upstream = err?.response?.data || undefined;
//     const message = upstream?.error?.message || err?.message || (typeof err === "string" ? err : "Upstream error");
//     const code = upstream?.error?.code || err?.code;
//     const type = upstream?.error?.type;
//     res.status(500).json({ ok: false, error: { message, code, type }, upstream });
//   }
// });

// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// app.use(express.static(path.join(__dirname, "public")));
// app.get(/^(?!\/api).*/, (req, res) => {
//   res.sendFile(path.join(__dirname, "index.html"));
// });

// const port = process.env.PORT || 3000;
// app.listen(port, () => console.log(`API server running on http://localhost:${port}`));







import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();

const app = express();

// --- CORS Setup ---
app.use(cors({
  origin: process.env.NODE_ENV === "development" ? "http://localhost:5176" : undefined,
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type"],
}));

app.use(express.json({ limit: "1mb" }));

// --- Request logger ---
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    console.log(`${req.method} ${req.url} -> ${res.statusCode} ${Date.now() - start}ms`);
  });
  next();
});

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// --- Offline fallback replies ---
function offlineReply(prompt) {
  const lower = String(prompt || "").toLowerCase();
  if (lower.includes("water") || lower.includes("irrigation")) {
    return "Aim for consistent moisture; early mornings are best for watering.";
  }
  if (lower.includes("soil")) {
    return "Use well-draining loam enriched with 3–5% organic matter.";
  }
  if (lower.includes("fertilizer")) {
    return "Apply balanced NPK (e.g., 10-10-10) according to crop stage and soil test.";
  }
  if (lower.includes("pest") || lower.includes("disease")) {
    return "Monitor weekly; use integrated pest management and rotate actives.";
  }
  if (lower.includes("tomato")) {
    return "Tomatoes prefer 18–27°C, full sun, deep but infrequent watering, and staking.";
  }
  return "I'm offline right now. Ask about watering, soil, fertilizer, pests, or tomatoes.";
}

// --- API Routes ---

// Block GET on /api/chat
app.all("/api/chat", (req, res, next) => {
  if (req.method === "GET") {
    return res.status(405).json({ error: { message: "Use POST /api/chat", allow: "POST" } });
  }
  next();
});

// Chat endpoint
app.post("/api/chat", async (req, res) => {
  try {
    const { messages } = req.body ?? {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: { message: "messages array required" } });
    }

    let assistantMessage;
    try {
      // Call OpenAI API
      const completion = await openai.chat.completions.create({
        model: "gpt-4o",
        messages
      });
      assistantMessage = completion.choices?.[0]?.message ?? { role: "assistant", content: "Sorry, no response." };
    } catch (err) {
      // If OpenAI fails, use offline fallback
      const lastMessage = messages[messages.length - 1]?.content || "";
      assistantMessage = { role: "assistant", content: offlineReply(lastMessage) };
    }

    res.json(assistantMessage);
  } catch (err) {
    console.error("/api/chat error:", err);
    res.status(500).json({ error: { message: err.message || "Server error" } });
  }
});

// Health checks
app.get("/api/health", (req, res) => {
  const hasKey = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.startsWith("sk-"));
  res.json({ ok: true, openaiKeyLoaded: hasKey });
});

app.get("/api/health/openai", async (req, res) => {
  try {
    const models = await openai.models.list();
    const first = models?.data?.[0]?.id || null;
    res.json({ ok: true, sampleModel: first, count: Array.isArray(models?.data) ? models.data.length : undefined });
  } catch (err) {
    const upstream = err?.response?.data || undefined;
    const message = upstream?.error?.message || err?.message || "Upstream error";
    const code = upstream?.error?.code || err?.code;
    const type = upstream?.error?.type;
    res.status(500).json({ ok: false, error: { message, code, type }, upstream });
  }
});

// Serve React build
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use(express.static(path.join(__dirname, "public")));
app.get(/^(?!\/api).*/, (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

// Start server
const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`API server running on http://localhost:${port}`));
