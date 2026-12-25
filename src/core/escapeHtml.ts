/** Characters XML 1.0 does not allow, even escaped: controls, lone surrogates, U+FFFE and U+FFFF. */
// eslint-disable-next-line no-control-regex
const XML_ILLEGAL = /[\x00-\x08\x0B\x0C\x0E-\x1F\uD800-\uDFFF\uFFFE\uFFFF]/gu;

/**
 * Escapes text for HTML, SVG and XML, in element text and in quoted attributes, and drops the characters that would make
 * an XML file unopenable. Pure.
 */
export const escapeHtml = (s: string) =>
  s
    .replace(XML_ILLEGAL, '')
    .replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
    );
