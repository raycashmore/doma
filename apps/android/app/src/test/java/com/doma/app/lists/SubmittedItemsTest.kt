package com.doma.app.lists

import org.junit.Assert.assertEquals
import org.junit.Test

/** The first four repeat the iOS `SubmittedItemsTests`. */
class SubmittedItemsTest {
    @Test
    fun `one title stays one`() = assertEquals(listOf("low-fat milk"), submittedTitles(" low-fat milk "))

    @Test
    fun `every comma splits`() {
        assertEquals(listOf("milk", "eggs"), submittedTitles("milk, eggs"))
        assertEquals(listOf("milk", "eggs", "bread"), submittedTitles("milk,eggs,, bread,"))
    }

    @Test
    fun `every line splits and loses its marker`() =
        assertEquals(listOf("bread", "milk", "eggs", "oats"), submittedTitles("bread\nmilk, eggs\n- oats"))

    @Test
    fun `blank input adds nothing`() = assertEquals(emptyList<String>(), submittedTitles(" , \n "))

    @Test
    fun `a list flattened to one line splits at its markers`() {
        assertEquals(listOf("milk", "oats"), submittedTitles("☐milk ☑ oats"))
        assertEquals(listOf("milk", "oats"), submittedTitles("1. milk 2. oats"))
    }
}
