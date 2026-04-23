import { z } from "zod";

export const IdSchema = z.string().min(10);

export const EnhancedNotesSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  decisions: z.array(z.object({ decision: z.string().min(1), rationale: z.string().optional() })),
  actionItems: z.array(
    z.object({
      owner: z.string().optional(),
      item: z.string().min(1),
      due: z.string().optional()
    })
  ),
  followUps: z.array(z.object({ item: z.string().min(1), when: z.string().optional() })),
  notes: z.array(z.object({ heading: z.string().min(1), bullets: z.array(z.string().min(1)) }))
});

export type EnhancedNotesFromSchema = z.infer<typeof EnhancedNotesSchema>;
