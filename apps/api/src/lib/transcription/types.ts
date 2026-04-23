export type TranscriptSegment = {
  startMs: number;
  endMs: number;
  speaker?: string;
  text: string;
};

export type TranscriptionResult = {
  language?: string;
  segments: TranscriptSegment[];
};

export type Transcriber = {
  transcribeFile(inputPath: string): Promise<TranscriptionResult>;
};

