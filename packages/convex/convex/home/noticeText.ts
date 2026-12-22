// A posted notice's body is a small Markdown subset: paragraphs, `**bold**`, `*italic*`,
// `[label](https://…)` links and `- ` bullet lines. Bare web addresses are links shown as their site.
// The iOS detail sheet renders it; everywhere else shows the plain text below. See docs/notice-webhook.md.

const markdownLink = /\[([^\]\n]+)\]\(([^)\s]+)\)/gu;
const bareUrl = /\bhttps?:\/\/[^\s<>()[\]]+/giu;
const trailingPunctuation = /[.,;:!?'"]+$/u;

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
  return body
    .replace(markdownLink, (_match, label: string) => label)
    .replace(bareUrl, (url) => {
      const trailing = trailingPunctuation.exec(url)?.[0] ?? '';
      return linkSite(url.slice(0, url.length - trailing.length)) + trailing;
    })
    .replace(/\*\*(?=\S)(.+?)\*\*/gu, '$1')
    .replace(/(^|[^\w*])\*(?=\S)([^*\n]+?)\*(?![\w*])/gu, '$1$2')
    .replace(/^[ \t]*- /gmu, '• ')
    .replace(/\s+/gu, ' ')
    .trim();
}
