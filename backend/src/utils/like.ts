/**
 * The LIKE pattern for "contains this text".
 * % and _ are wildcards in LIKE. Typed by a person they are ordinary characters.
 */
export const containsPattern = (text: string): string => `%${text.replace(/[\\%_]/g, '\\$&')}%`;
