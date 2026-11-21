/**
 * Browser-only spellchecker. Vite embeds the dictionary files as raw strings,
 * avoiding dictionary-en's Node-only entry point and any remote downloads.
 * nspell/dictionary-en must already be installed in the project.
 */
import aff from "../../../node_modules/dictionary-en/index.aff?raw";
import dic from "../../../node_modules/dictionary-en/index.dic?raw";
import type { SpellChecker } from "./text";

let cached: Promise<SpellChecker> | undefined;

export function loadSpellChecker(): Promise<SpellChecker> {
  if (!cached) {
    cached = import("nspell").then(({ default: nspell }) =>
      nspell({ aff, dic }),
    );
  }
  return cached;
}
