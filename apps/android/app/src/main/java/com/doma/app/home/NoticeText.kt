package com.doma.app.home

import android.net.Uri
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextLinkStyles
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.withStyle

/**
 * Renders a posted notice's body, the small Markdown subset in docs/notice-webhook.md: paragraphs,
 * bold, italic, `- ` bullets and web links. A bare web address becomes a link named after its site.
 * Anything else stays literal, and a link that is not a web address stays as plain text. Its marks
 * match `packages/convex/convex/home/noticeText.ts`, which writes the card's one-line preview.
 */
fun noticeText(body: String, linkStyle: SpanStyle = SpanStyle()): AnnotatedString {
    val links = TextLinkStyles(linkStyle.merge(SpanStyle(textDecoration = TextDecoration.Underline)))
    return buildAnnotatedString { appendInline(body.replace(BULLET, "• "), links) }
}

/** [links] is null inside a link, whose label cannot hold another. */
private fun AnnotatedString.Builder.appendInline(text: String, links: TextLinkStyles?) {
    var index = 0
    while (index < text.length) {
        val found = MARKS.firstNotNullOfOrNull { mark -> mark.pattern.matchAt(text, index)?.let { mark to it } }
        if (found == null) {
            append(text[index])
            index++
        } else {
            val (mark, match) = found
            with(mark) { render(match, links) }
            index = match.range.last + 1
        }
    }
}

private class Mark(val pattern: Regex, val render: AnnotatedString.Builder.(MatchResult, TextLinkStyles?) -> Unit)

/**
 * Tried in order at each character. An escaped character never ends a mark. The choices inside a
 * repeat must not overlap, or a long body with an unclosed mark takes exponential time. They take
 * plain text a run at a time (`++`), since each step of a repeat can use stack.
 */
private val MARKS = listOf(
    Mark(Regex("""\\([\\`*_{}\[\]()#+\-.!~<>])""")) { match, _ -> append(match.groupValues[1]) },
    // A destination may hold balanced parentheses, as Wikipedia addresses do, and an optional title.
    Mark(Regex("""(!?)\[((?:\\.|[^\]\n\\]++)+)]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+"[^"\n]*")?\)""")) { match, links ->
        val (image, label, url) = match.destructured
        if (links == null || image.isNotEmpty() || !WEB_ADDRESS.matches(url)) {
            appendInline(label, links = null)
        } else {
            withLink(LinkAnnotation.Url(url, links)) { appendInline(label, links = null) }
        }
    },
    Mark(Regex("""<(https?://[^\s<>]+)>""", RegexOption.IGNORE_CASE)) { match, links -> appendAddress(match.groupValues[1], links) },
    Mark(Regex("""\bhttps?://(?:[^\s<>()\[\]*]|\([^\s()]*\))+""", RegexOption.IGNORE_CASE)) { match, links ->
        val url = match.value.trimEnd(*TRAILING_PUNCTUATION)
        appendAddress(url, links)
        append(match.value.substring(url.length))
    },
    Mark(Regex("""\*\*\*(?=\S)((?:\\.|[^*\n\\]++)+?)\*\*\*""")) { match, links ->
        withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, fontStyle = FontStyle.Italic)) { appendInline(match.groupValues[1], links) }
    },
    Mark(Regex("""___(?=\S)((?:\\.|[^_\n\\]++)+?)___""")) { match, links ->
        withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, fontStyle = FontStyle.Italic)) { appendInline(match.groupValues[1], links) }
    },
    Mark(Regex("""\*\*(?![\s*])((?:\\.|[^*\n\\]++|\*)+?)\*\*(?!\*)""")) { match, links ->
        withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { appendInline(match.groupValues[1], links) }
    },
    Mark(Regex("""__(?![\s_])((?:\\.|[^_\n\\]++|_)+?)__(?!_)""")) { match, links ->
        withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { appendInline(match.groupValues[1], links) }
    },
    Mark(Regex("""(?<![\w*])\*(?=\S)((?:\\.|\*\*[^*\n]+\*\*|[^*\n\\]++)+?)\*(?![\w*])""")) { match, links ->
        withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { appendInline(match.groupValues[1], links) }
    },
    Mark(Regex("""(?<!\w)_(?=\S)((?:https?://(?:[^\s_]++|_(?=\w))++|__[^_\n]+__|\\.|[^_h\n\\]++|h(?!ttps?://))+?)_(?!\w)""")) { match, links ->
        withStyle(SpanStyle(fontStyle = FontStyle.Italic)) { appendInline(match.groupValues[1], links) }
    },
    Mark(Regex("""~~(?=\S)((?:\\.|[^~\n\\]++|~)+?)~~""")) { match, links ->
        withStyle(SpanStyle(textDecoration = TextDecoration.LineThrough)) { appendInline(match.groupValues[1], links) }
    },
    Mark(Regex("""`([^`\n]+)`""")) { match, _ -> append(match.groupValues[1]) },
)

private val BULLET = Regex("""^[ \t]*- """, RegexOption.MULTILINE)
private val WEB_ADDRESS = Regex("""https?://.+""", RegexOption.IGNORE_CASE)
private val TRAILING_PUNCTUATION = ".,;:!?'\"".toCharArray()

/** Shows `example.com` for `https://www.example.com/rooms/1`. */
private fun AnnotatedString.Builder.appendAddress(url: String, links: TextLinkStyles?) {
    val site = Uri.parse(url).host?.removePrefix("www.") ?: url
    if (links == null) append(site) else withLink(LinkAnnotation.Url(url, links)) { append(site) }
}
