import "dotenv/config";
import express from "express";
import cors from "cors";
import multer from "multer";
import { env } from "./env.js";
import { createDb } from "./lib/db.js";
import { runMigrations } from "./lib/migrate.js";
import { authRouter } from "./routes/auth.js";
import { meetingsRouter } from "./routes/meetings.js";
import { searchRouter } from "./routes/search.js";
import { templatesRouter } from "./routes/templates.js";
import { aiRouter } from "./routes/ai.js";
import { slackRouter } from "./routes/slack.js";
import { workspacesRouter } from "./routes/workspaces.js";

const app = express();
app.use(
  cors({
    origin: env.APP_ORIGIN,
    credentials: true
  })
);
app.use(express.json({ limit: "2mb" }));

const upload = multer({ dest: "./.local/uploads" });

const db = createDb(env.DATABASE_PATH);
runMigrations(db);

app.get("/health", (_req, res) => res.json({ ok: true }));

app.use("/auth", authRouter({ db }));
app.use("/meetings", meetingsRouter({ db, upload }));
app.use("/templates", templatesRouter({ db }));
app.use("/ai", aiRouter({ db }));
app.use("/search", searchRouter({ db }));
app.use("/slack", slackRouter({ db }));
app.use("/workspaces", workspacesRouter({ db }));

app.listen(env.PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`API listening on http://127.0.0.1:${env.PORT}`);
});
