import { categoryOf, servicesIn } from "./awsServices";
import { areaOf, areasFor } from "./areas";
import type { Question } from "./questions";

/**
 * Each question's AWS service, for practising by service: the main service it tests (the first one its correct answer
 * names, else the first one the scenario names) and, when it involves another, a second one. A question that names no
 * service is a concept question: it's labelled with its study area ("Prompt Engineering") in the "Concepts" category.
 */
export interface ServiceTag {
  main: string;
  mainCategory: string;
  second?: string;
  secondCategory?: string;
}

const memo = new WeakMap<Question, ServiceTag>();

export function serviceTag(exam: string, q: Question): ServiceTag {
  const hit = memo.get(q);
  if (hit) return hit;
  const answer = q.options.filter((o) => o.correct).map((o) => o.text).join(" ");
  const names = [...new Set([...servicesIn(answer), ...servicesIn(`${q.stem} ${q.prompt}`)].map((s) => s.name))];
  let tag: ServiceTag;
  if (names.length) {
    tag = { main: names[0], mainCategory: categoryOf(names[0]) };
    if (names[1]) Object.assign(tag, { second: names[1], secondCategory: categoryOf(names[1]) });
  } else {
    const area = areaOf(exam, q.topic);
    tag = { main: areasFor(exam).find((a) => a.id === area)?.name ?? q.topic, mainCategory: "Concepts" };
  }
  memo.set(q, tag);
  return tag;
}

/** The services a question counts under: its main one, plus its second one when that's switched on. */
export function servicesOf(exam: string, q: Question, second: boolean): string[] {
  const t = serviceTag(exam, q);
  return second && t.second ? [t.main, t.second] : [t.main];
}
