"use client";

import { Fragment } from "react";

// Light text markup used by lessons: **bold**, *italic*, `code`, and [[phrase|note]] (rendered as the phrase).

export type Rich = string;

const TOKEN = /(\[\[[^\]|]+\|[^\]]+\]\]|\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g;
const LENS = /\[\[([^\]|]+)\|([^\]]+)\]\]/g;

/** Renders Rich markup. With `lens`, exam-lens phrases are highlighted and numbered; otherwise they read as plain text. */
export function RichText({ text, lens = false, lensClass }: { text: Rich; lens?: boolean; lensClass?: string }) {
  let n = 0;
  return (
    <>
      {text.split(TOKEN).map((part, i) => {
        if (!part) return null;
        const l = part.match(/^\[\[([^\]|]+)\|([^\]]+)\]\]$/);
        if (l) return lens ? <mark key={i} className={lensClass}>{l[1]}<sup>{++n}</sup></mark> : <Fragment key={i}>{l[1]}</Fragment>;
        if (part.startsWith("**") && part.endsWith("**")) return <b key={i}>{part.slice(2, -2)}</b>;
        if (part.startsWith("`") && part.endsWith("`")) return <code key={i}>{part.slice(1, -1)}</code>;
        if (/^\*[^*].*\*$/.test(part)) return <i key={i}>{part.slice(1, -1)}</i>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

export const lensNotes = (text: Rich) => [...text.matchAll(LENS)].map((m) => [m[1], m[2]] as const);
export const plainText = (text: Rich) => text.replace(LENS, "$1").replace(/\*\*|`/g, "");

export function cx(...names: (string | false | null | undefined)[]) {
  return names.filter(Boolean).join(" ");
}
