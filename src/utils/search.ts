/** Lets "الامارات" find "الإمارات" and "القاهره" find "القاهرة". */
export const normalizeSearch = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFKD")
    // Accents, tashkeel, tatweel, and the hamza split off by NFKD.
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .trim();
