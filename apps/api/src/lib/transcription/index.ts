import { env } from "../../env.js";
import type { Transcriber } from "./types.js";
import { MockTranscriber } from "./mock.js";
import { WhisperCppTranscriber } from "./whispercpp.js";

export function createTranscriber(): Transcriber {
  if (env.WHISPERCPP_BIN) {
    if (!env.WHISPERCPP_MODEL) {
      throw new Error("WHISPERCPP_BIN is set but WHISPERCPP_MODEL is missing");
    }
    return new WhisperCppTranscriber(env.WHISPERCPP_BIN, env.WHISPERCPP_MODEL);
  }
  return new MockTranscriber();
}
