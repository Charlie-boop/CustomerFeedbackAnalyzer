/** Minimal typing for the JavaScript-only nspell package used by this app. */
declare module "nspell" {
  export default function nspell(dictionary: { aff: string; dic: string }): {
    correct(word: string): boolean;
    suggest(word: string): string[];
  };
}
