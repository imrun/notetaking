import type { Transcriber, TranscriptionResult } from "./types.js";

export class MockTranscriber implements Transcriber {
  async transcribeFile(_inputPath: string): Promise<TranscriptionResult> {
    return {
      language: "en",
      segments: [
        { startMs: 0, endMs: 4000, text: "Okay, quick status check on the launch timeline." },
        { startMs: 4000, endMs: 9000, text: "We agreed to move analytics tracking to next sprint." },
        { startMs: 9000, endMs: 14000, text: "Action item: Alex to draft the customer email by Friday." }
      ]
    };
  }
}

