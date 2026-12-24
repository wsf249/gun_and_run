/** Numbers inside sentences: `<!-- fact:key -->value<!-- /fact -->`. The value is filled in from the game. */
export type Facts = Readonly<Record<string, string>>;

const FACT = /<!-- fact:(\S+) -->([^\n]*?)<!-- \/fact -->/g;
const MARKER = /<!--\s*\/?\s*fact\b/;

export function fillFacts(words: string, facts: Facts): string {
  return words.replace(FACT, (all, key: string) => (Object.hasOwn(facts, key) ? `<!-- fact:${key} -->${facts[key]}<!-- /fact -->` : all));
}

export function factProblems(words: string, facts: Facts): string[] {
  const unknown = [...words.matchAll(FACT)].map(([, key]) => key!).filter((key) => !Object.hasOwn(facts, key));
  return [
    ...unknown.map((key) => `uses the fact "${key}", which doesn't exist`),
    ...(MARKER.test(withoutFacts(words)) ? ['has a fact without its other half'] : []),
    // GitHub takes such a line for HTML and leaves its links and stars as they are.
    ...(/^\s*(?:[-*>] |\d+\. )?\s*<!-- fact/m.test(words) ? ['starts a line with a fact: put a word before it'] : []),
  ];
}

export const withoutFacts = (words: string): string => words.replace(FACT, '');
/** The same whatever the facts are worth. */
export const sameFacts = (words: string): string => words.replace(FACT, (_, key: string) => `{${key}}`);
