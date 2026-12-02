/**
 * JSON for an inline <script type="application/json"> or ld+json block.
 * Plain JSON.stringify would let a value containing "</script>" close the
 * tag and run as HTML, so the characters that matter there are escaped
 * (the result still parses to the same value).
 */
// < > & and the two JavaScript line separators (U+2028, U+2029).
const unsafe = new RegExp(`[<>&${String.fromCharCode(0x2028, 0x2029)}]`, 'g');
const hex = (c: string) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0');

export const safeJson = (v: unknown): string => JSON.stringify(v).replace(unsafe, hex);
