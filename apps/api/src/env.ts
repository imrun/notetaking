import { z } from "zod";

const EnvSchema = z.object({
  PORT: z.coerce.number().default(4321),
  DATABASE_PATH: z.string().default("./.local/ainote.sqlite"),
  JWT_SECRET: z.string().default("dev-secret-change-me"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
  WHISPERCPP_BIN: z.string().optional(),
  WHISPERCPP_MODEL: z.string().optional(),
  SLACK_CLIENT_ID: z.string().optional(),
  SLACK_CLIENT_SECRET: z.string().optional(),
  SLACK_REDIRECT_URI: z.string().optional(),
  APP_ORIGIN: z.string().default("http://localhost:1420")
});

export const env = EnvSchema.parse(process.env);
