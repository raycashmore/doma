// A posted notice's body is a small Markdown subset: paragraphs, `**bold**`, `*italic*`,
// `[label](https://…)` links and `- ` bullet lines. Bare web addresses are links shown as their site.
// The iOS and Android detail sheets render it; everywhere else shows the plain text below. See docs/notice-webhook.md.
// The iOS parser also understands other inline Markdown, so their marks are dropped here too.

// A destination may hold balanced parentheses, as Wikipedia addresses do, and an optional title.
const markdownLink = /!?\[([^\]\n]+)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"\n]*")?\)/gu;
const angleLink = /<(https?:\/\/[^\s<>]+)>/giu;
const bareUrl = /\bhttps?:\/\/(?:[^\s<>()[\]*]|\([^\s()]*\))+/giu;
const trailingPunctuation = /[.,;:!?'"]+$/u;
const escaped = /\\([\\`*_{}[\]()#+\-.!~<>])/gu;

/** The site a link points at, such as `example.com` for `https://www.example.com/rooms/1`. */
export function linkSite(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./u, '');
  } catch {
    return url;
  }
}

/** One line of text, for the card preview, the web board and push alerts. */
export function plainNoticeText(body: string) {
  // Escaped characters are set aside so the formatting passes leave them alone.
  const literals: string[] = [];
  const text = body
    .replace(escaped, (_match, character: string) => `\uE000${literals.push(character) - 1}\uE000`)
    .replace(markdownLink, (_match, label: string) => label)
    .replace(angleLink, (_match, url: string) => linkSite(url))
    .replace(bareUrl, (url) => {
      const trailing = trailingPunctuation.exec(url)?.[0] ?? '';
      return linkSite(url.slice(0, url.length - trailing.length)) + trailing;
    })
    .replace(/(\*\*|__)(?=\S)(.+?)\1/gu, '$2')
    .replace(/(^|[^\w*])\*(?=\S)([^*\n]+?)\*(?![\w*])/gu, '$1$2')
    .replace(/(^|[^\w])_(?=\S)([^_\n]+?)_(?!\w)/gu, '$1$2')
    .replace(/~~(?=\S)(.+?)~~/gu, '$1')
    .replace(/`([^`\n]+)`/gu, '$1')
    .replace(/^[ \t]*- /gmu, '• ')
    .replace(/\s+/gu, ' ')
    .trim();
  return text.replace(/\uE000(\d+)\uE000/gu, (_match, index: string) => literals[Number(index)] ?? '');
}
