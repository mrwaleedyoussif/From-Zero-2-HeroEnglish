/** Words in a piece of writing or a transcript (safe for the browser: no task data). */
export const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
