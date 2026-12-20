"use client";

import { LessonPlayer, type LessonDef } from "./engine";
import { S3_LESSONS } from "./s3Lessons";
import { VPC_LESSONS } from "./vpcLessons";

// Each lesson has its own world type; the player only needs them to agree with themselves.
const DEFS = { ...VPC_LESSONS, ...S3_LESSONS } as unknown as Record<string, LessonDef<unknown>>;

export function LessonClient({ id, start }: { id: string; start: number }) {
  const def = DEFS[id];
  if (!def) return null;
  return <LessonPlayer key={`${id}-${start}`} def={def} start={start} />;
}
