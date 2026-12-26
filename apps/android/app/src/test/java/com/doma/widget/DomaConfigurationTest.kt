package com.doma.widget

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class DomaConfigurationTest {
    private fun budgetUrl(listsPwaUrl: String) =
        DomaConfiguration("", "", listsPwaUrl, DomaFirebaseConfiguration("", "", "", "")).budgetUrl

    @Test
    fun `the budget is on the domain the lists share`() {
        assertEquals("https://doma.example/budget", budgetUrl("https://doma.example/lists"))
        assertNull(budgetUrl(""))
    }
}
