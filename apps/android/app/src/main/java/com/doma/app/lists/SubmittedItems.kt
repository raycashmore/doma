package com.doma.app.lists

// The parsing rules of the web's `paste-parser.ts` and the iOS `PastedItems`; keep the three in step.
private val leadingMarker = Regex("""^\s*(?:[-*•·–—]|[☐☑☒✓✔]|\d+[.)])\s*""")

/** Checkbox glyphs split even when glued to the next word ("☐milk"). */
private val beforeGlyph = Regex("""\s*(?=[☐☑☒✓✔])""")

/** Bullets and numbers split only between spaces, so "low-fat" stays whole. */
private val beforeMarker = Regex("""\s+(?=(?:[-*•·–—]|\d+[.)])\s)""")
private val trailingPunctuation = Regex("""[,;]+$""")

/** The items typed or pasted into the add field: one per line and per comma, without list markers. */
fun submittedTitles(text: String): List<String> {
    val trimmed = text.trim()
    val lines = trimmed.replace(beforeGlyph, "\n").replace(beforeMarker, "\n").lines()
    val entries = when {
        lines.size > 1 -> lines.map(::withoutMarker)
        trimmed.count { it == ',' } >= 2 -> trimmed.split(',').map(::withoutMarker)
        else -> listOf(trimmed)
    }
    return entries.flatMap { it.split(',') }.map(String::trim).filter(String::isNotEmpty)
}

private fun withoutMarker(line: String) = line.replace(leadingMarker, "").replace(trailingPunctuation, "")
