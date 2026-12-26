package com.doma.app.home

import android.app.Application
import androidx.compose.ui.text.LinkAnnotation
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.font.FontStyle
import androidx.compose.ui.text.font.FontWeight
import java.io.File
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The rendering rules agreed for posted notices (RAY-338), with placeholder places and links, as in iOS `NoticeTextTests`. */
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class NoticeTextTest {
    private fun links(body: String) = noticeText(body).let { text ->
        text.getLinkAnnotations(0, text.length).associate { text.text.substring(it.start, it.end) to (it.item as LinkAnnotation.Url).url }
    }

    private fun styled(body: String, matches: (SpanStyle) -> Boolean) = noticeText(body).let { text ->
        text.spanStyles.filter { matches(it.item) }.map { text.text.substring(it.start, it.end) }
    }

    @Serializable
    private data class SharedCase(val case: String, val body: String, val shows: String)

    /** One-line cases the card preview's plain text must match too: the Convex and iOS tests read this file. */
    @Test
    fun `shared cases show the same text everywhere`() {
        val cases = Json.decodeFromString<List<SharedCase>>(File("../../../packages/convex/fixtures/noticeTextCases.json").readText())
        assertTrue(cases.size > 10)
        for (shared in cases) assertEquals(shared.case, shared.shows, noticeText(shared.body).text)
    }

    @Test(timeout = 5_000)
    fun `an unclosed mark before many links does not stall`() {
        val addresses = List(60) { "https://example.com/a_long/address-that-goes-on/$it" }.joinToString(" ")
        for (mark in listOf("_", "*", "**", "__", "***", "~~", "[")) assertTrue(mark, noticeText("${mark}Options: $addresses").text.startsWith(mark))
    }

    @Test
    fun `a named link opens its address`() =
        assertEquals(mapOf("Stay A — $216" to "https://example.com/rooms/1"), links("**My pick:** [Stay A — $216](https://example.com/rooms/1)"))

    @Test
    fun `bare web addresses link under their site`() {
        assertEquals(mapOf("example.com" to "https://www.example.com/rooms/123"), links("Book here: https://www.example.com/rooms/123."))
        assertEquals(setOf("one.example.com", "two.example.com"), links("A https://one.example.com/a then B https://two.example.com/b").keys)
        assertEquals(mapOf("other.example" to "https://example.com@other.example/a"), links("https://example.com@other.example/a"))
    }

    @Test
    fun `only web addresses link`() {
        for (body in listOf("[Call them](tel:0200000000)", "example.com or someone@example.com", "![Photo](https://example.com/p.jpg)")) {
            assertEquals(body, emptyMap<String, String>(), links(body))
        }
    }

    @Test
    fun `bold and italic are styled`() {
        assertEquals(listOf("My pick:"), styled("**My pick:** Stay A") { it.fontWeight == FontWeight.SemiBold })
        assertEquals(listOf("until 2 Jan"), styled("Free *until 2 Jan*") { it.fontStyle == FontStyle.Italic })
    }

    @Test
    fun `paragraphs, bullets and headings keep their lines`() {
        assertEquals("Option one.\n\nOption two.", noticeText("Option one.\n\nOption two.").text)
        assertEquals("Fallbacks:\n• Motel ~\$190\n• Cabin ~\$210", noticeText("Fallbacks:\n- Motel ~\$190\n- Cabin ~\$210").text)
        assertEquals("# Stays", noticeText("# Stays").text)
    }
}
