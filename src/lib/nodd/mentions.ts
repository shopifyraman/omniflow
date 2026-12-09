/**
 * Finds "@Name" mentions in a comment. Names can have spaces ("@Riya Shah"), so we look for
 * each person's full name after an @, longest names first so "@Riya Shah" beats "@Riya".
 */
export function findMentions(text: string, people: { userId: string; name: string }[]): string[] {
  const lower = text.toLowerCase();
  const found = new Set<string>();
  const sorted = [...people].sort((a, b) => b.name.length - a.name.length);
  let rest = lower;
  for (const p of sorted) {
    const tag = `@${p.name.toLowerCase()}`;
    if (p.name && rest.includes(tag)) {
      found.add(p.userId);
      rest = rest.split(tag).join(' ');
    }
  }
  return [...found];
}
