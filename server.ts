import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import askHandler from "./api/ask.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";

async function startServer() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  // Mount the exact same serverless handler used by Vercel
  app.all("/api/ask", async (req, res) => {
    await askHandler(req, res);
  });

  // Catch-all for unknown /api routes
  app.all("/api/*", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Study with AI running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start Study with AI:", err);
  process.exit(1);
});
