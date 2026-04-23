import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export type PromptBundle = {
  id: string;
  system: string;
  enhanceUser: string;
  chatSystem: string;
};

export function loadPrompt(promptId: string): PromptBundle {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const repoRoot = path.resolve(here, "../../../..");
  const promptPath = path.join(repoRoot, "packages/prompts", `${promptId}.json`);
  const raw = fs.readFileSync(promptPath, "utf-8");
  return JSON.parse(raw) as PromptBundle;
}
