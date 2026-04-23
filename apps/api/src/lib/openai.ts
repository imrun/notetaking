import OpenAI from "openai";
import { env } from "../env.js";

export function getOpenAI(): OpenAI | null {
  if (!env.OPENAI_API_KEY) return null;
  return new OpenAI({ apiKey: env.OPENAI_API_KEY });
}

