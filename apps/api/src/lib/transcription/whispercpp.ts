import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import type { Transcriber, TranscriptionResult } from "./types.js";

// MVP: minimal adapter. In production, prefer JSON output from whisper.cpp or a wrapper.
export class WhisperCppTranscriber implements Transcriber {
  constructor(
    private readonly binPath: string,
    private readonly modelPath: string
  ) {}

  private async ensureWav16kMono(inputPath: string): Promise<string> {
    const ext = path.extname(inputPath).toLowerCase();
    if (ext === ".wav") return inputPath;

    const wavPath = `${inputPath}.wav`;
    const args = ["-y", "-i", inputPath, "-ar", "16000", "-ac", "1", "-c:a", "pcm_s16le", wavPath];

    await new Promise<void>((resolve, reject) => {
      const proc = spawn("ffmpeg", args);
      let err = "";
      proc.stderr.on("data", (d) => (err += String(d)));
      proc.on("error", (e: any) => {
        if (e?.code === "ENOENT") {
          return reject(
            new Error(
              `Input audio is ${ext || "non-wav"}, but ffmpeg is not installed. Install ffmpeg or record/export WAV before transcription.`
            )
          );
        }
        return reject(e);
      });
      proc.on("close", (code) => {
        if (code === 0) return resolve();
        return reject(new Error(`ffmpeg failed (${code}): ${err}`));
      });
    });

    return wavPath;
  }

  async transcribeFile(inputPath: string): Promise<TranscriptionResult> {
    const wavPath = await this.ensureWav16kMono(inputPath);

    const outPrefix = wavPath; // whisper.cpp writes `${outPrefix}.txt` when using -otxt
    const outTxtPath = `${outPrefix}.txt`;
    const args = ["-m", this.modelPath];
    // whisper.cpp defaults language to English in some builds; force auto-detect for multilingual models.
    if (!this.modelPath.endsWith(".en.bin")) args.push("-l", "auto");
    args.push("-f", wavPath, "-otxt", "-of", outPrefix, "-nt");

    const { stdoutText, stderrText } = await new Promise<{ stdoutText: string; stderrText: string }>((resolve, reject) => {
      const proc = spawn(this.binPath, args);
      let out = "";
      let err = "";
      proc.stdout.on("data", (d) => (out += String(d)));
      proc.stderr.on("data", (d) => (err += String(d)));
      proc.on("error", reject);
      proc.on("close", (code) => {
        if (code === 0) return resolve({ stdoutText: out.trim(), stderrText: err.trim() });
        return reject(new Error(`whisper.cpp failed (${code}): ${err}`));
      });
    });

    let text = "";
    try {
      text = (await fs.readFile(outTxtPath, "utf8")).trim();
    } catch {
      // Fallback: some builds print the transcript to stdout.
      text = stdoutText.trim();
    }

    if (!text) {
      const base = path.basename(inputPath);
      const extra = stderrText ? ` (stderr: ${stderrText.slice(0, 500)})` : "";
      throw new Error(`whisper.cpp produced empty transcript for ${base}${extra}`);
    }

    return {
      segments: [{ startMs: 0, endMs: 0, text }]
    };
  }
}
