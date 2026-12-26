// yoru/helfer.mjs imports this file with plain Node, so it takes no "~" imports.

/** What fills the context, read from a Claude Code transcript. */
export interface Verlauf {
  /** Tokens sent before the conversation: system prompt, tool definitions, instructions, skills. */
  readonly system: number;
  /** Characters since the last compaction. */
  readonly tools: number;
  readonly nachrichten: number;
  readonly denken: number;
}

export type Art = keyof Verlauf;

interface Block {
  readonly type?: string;
  readonly text?: string;
  readonly thinking?: string;
  readonly input?: unknown;
  readonly content?: unknown;
}
interface Zeile {
  readonly type?: string;
  readonly subtype?: string;
  readonly isSidechain?: boolean;
  readonly isMeta?: boolean;
  readonly message?: {
    readonly content?: string | ReadonlyArray<Block>;
    readonly usage?: {
      readonly input_tokens?: number;
      readonly cache_creation_input_tokens?: number;
      readonly cache_read_input_tokens?: number;
    };
  };
}

// An image costs tokens by its size in pixels, not by the length of its base64.
const BILD_ZEICHEN = 5_000;
const ZEICHEN_JE_TOKEN = 4;

function zeichen(wert: unknown): number {
  if (typeof wert === "string") return wert.length;
  if (typeof wert !== "object" || wert === null) return 0;
  if ("type" in wert && wert.type === "image") return BILD_ZEICHEN;
  return Object.values(wert).reduce<number>((summe, teil) => summe + zeichen(teil), 0);
}

function lies(zeile: string): Zeile | null {
  try {
    return JSON.parse(zeile) as Zeile;
  } catch {
    // Claude Code may still be writing the last line.
    return null;
  }
}

// shortcut: messages of a rewound branch count too; follow parentUuid if the shares look wrong.
export function zaehleVerlauf(jsonl: string): Verlauf {
  let system: number | null = null;
  let summe = { tools: 0, nachrichten: 0, denken: 0 };
  for (const text of jsonl.split("\n")) {
    const zeile = lies(text);
    if (zeile === null || zeile.isSidechain) continue;
    if (zeile.subtype === "compact_boundary") summe = { tools: 0, nachrichten: 0, denken: 0 };
    if (zeile.type !== "user" && zeile.type !== "assistant") continue;
    const { content = [], usage } = zeile.message ?? {};
    if (system === null && usage !== undefined) {
      const gelesen =
        (usage.input_tokens ?? 0) +
        (usage.cache_creation_input_tokens ?? 0) +
        (usage.cache_read_input_tokens ?? 0);
      // Error messages Claude Code writes itself report zero.
      if (gelesen > 0)
        system = Math.max(0, gelesen - Math.round(summe.nachrichten / ZEICHEN_JE_TOKEN));
    }
    const bloecke = typeof content === "string" ? [{ type: "text", text: content }] : content;
    for (const block of bloecke) {
      if (block.type === "thinking") summe.denken += zeichen(block.thinking);
      else if (block.type === "tool_use") summe.tools += zeichen(block.input);
      else if (block.type === "tool_result") summe.tools += zeichen(block.content);
      // Meta text is what a tool or skill loaded, not something anyone wrote in the chat.
      else if (zeile.isMeta) summe.tools += zeichen(block);
      else summe.nachrichten += block.type === "text" ? zeichen(block.text) : zeichen(block);
    }
  }
  return { system: system ?? 0, ...summe };
}

/** Splits the reported total: the fixed part first, the rest in proportion to its characters. */
export function kontextTeile(
  verlauf: Verlauf,
  verbraucht: number,
): ReadonlyArray<{ readonly art: Art; readonly tokens: number }> {
  const gespraech = verlauf.tools + verlauf.nachrichten + verlauf.denken;
  const system = gespraech === 0 ? verbraucht : Math.min(verlauf.system, verbraucht);
  const jeZeichen = gespraech === 0 ? 0 : (verbraucht - system) / gespraech;
  return [
    { art: "system" as const, tokens: system },
    { art: "tools" as const, tokens: verlauf.tools * jeZeichen },
    { art: "nachrichten" as const, tokens: verlauf.nachrichten * jeZeichen },
    { art: "denken" as const, tokens: verlauf.denken * jeZeichen },
  ].filter(({ tokens }) => tokens > 0);
}
