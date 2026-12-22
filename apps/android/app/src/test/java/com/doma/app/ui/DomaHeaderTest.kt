package com.doma.app.ui

import android.app.Application
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.TopAppBarState
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.isHeading
import androidx.compose.ui.test.junit4.v2.createComposeRule
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

@OptIn(ExperimentalMaterial3Api::class)
@RunWith(RobolectricTestRunner::class)
@Config(application = Application::class, sdk = [35])
class DomaHeaderTest {
    @get:Rule
    val compose = createComposeRule()

    private fun show(state: TopAppBarState) = compose.setContent {
        DomaTheme { DomaHeader(title = { Text("Groceries") }, state, navigationIcon = {}, actions = {}) }
    }

    @Test
    fun `the title is one heading while open`() {
        show(TopAppBarState(-Float.MAX_VALUE, 0f, 0f))
        compose.onNode(isHeading()).assertIsDisplayed()
    }

    @Test
    fun `a collapse saved at a larger text size still shows one heading`() {
        show(TopAppBarState(-5_000f, -5_000f, 0f))
        compose.onNode(isHeading()).assertIsDisplayed()
    }
}
