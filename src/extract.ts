import { z } from "zod";

const item = z.object({
  type: z.enum(["skill", "interest", "experience", "goal"]),
  value: z.string().trim().min(1).max(120),
  action: z.enum(["add", "drop"]),
  replaces: z.boolean().optional(),
});
export const extraction = z.object({ items: z.array(item).max(30) });
export type Extraction = z.infer<typeof extraction>;

// Extractors are treated as untrusted: their output is validated before any database write.
export type Extractor = (note: string) => Promise<unknown>;

const SKILLS = [
  "TypeScript", "JavaScript", "Python", "Java", "C++", "React",
  "Node.js", "SQL", "PostgreSQL", "Docker", "Git",
];
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const ruleExtractor: Extractor = async (note) => {
  const items: Extraction["items"] = [];
  const clauses = note.split(/[,;!?]|\.(?:\s|$)|\band\b|\bbut\b/i);

  for (const clause of clauses) {
    const text = clause.trim().replace(/\bnot only\b/gi, "");
    if (!text) continue;
    const negated = /\b(dropped|quit|left|stopped|no longer|don't|do not|not|hate|dislike)\b/i.test(text);
    const action = negated ? "drop" : "add";

    for (const skill of SKILLS) {
      if (new RegExp(`(?<![\\w+])${escape(skill)}(?![\\w+])`, "i").test(text)) {
        items.push({ type: "skill", value: skill, action });
      }
    }

    let match: RegExpMatchArray | null;
    if ((match = text.match(/\b(?:built|made|created|developed)\s+(?:a|an)?\s*(.+)/i))) {
      items.push({ type: "experience", value: match[1].trim(), action });
    }

    if ((match = text.match(/\b(?:want|aim|hope)(?:\s+to\s+(?:get|be|become))?\s+(?:a|an)?\s*(.+)/i))) {
      items.push({
        type: "goal",
        value: match[1].trim().replace(/\s+(?:instead|now)$/i, ""),
        action,
        replaces: !negated && /\b(now|instead)\b/i.test(note),
      });
    }

    if (
      (match = text.match(/\b(?:interested in|love|enjoy|joined|dropped(?:\s+out\s+of)?|quit|left)\s+(.+?)(?:\s+club)?$/i)) &&
      !SKILLS.some((skill) => skill.toLowerCase() === match![1].toLowerCase())
    ) {
      items.push({ type: "interest", value: match[1].trim(), action });
    }
  }

  // Remove duplicate extractions produced by overlapping rules in the same note.
  const seen = new Set<string>();
  return {
    items: items.filter((entry) => {
      const key = `${entry.type}:${entry.action}:${entry.value.toLowerCase()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }),
  };
};
