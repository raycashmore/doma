package com.doma.app

import android.app.Application
import android.graphics.Bitmap
import android.graphics.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHostState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.ViewRootForTest
import androidx.compose.ui.test.isRoot
import androidx.compose.ui.test.junit4.v2.createComposeRule
import androidx.compose.ui.test.onLast
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipeLeft
import com.doma.app.home.FakeHomeClient
import com.doma.app.home.HomeScreen
import com.doma.app.home.HomeViewModel
import com.doma.app.home.board
import com.doma.app.lists.DomaList
import com.doma.app.lists.DomaListItem
import com.doma.app.lists.FakeListsClient
import com.doma.app.lists.ListItemsScreen
import com.doma.app.lists.ListVisibility
import com.doma.app.lists.ListsScreen
import com.doma.app.lists.eggs
import com.doma.app.lists.groceries
import com.doma.app.lists.inSection
import com.doma.app.lists.items
import com.doma.app.lists.listModel
import com.doma.app.lists.listsModel
import com.doma.app.lists.milk
import com.doma.app.lists.sectioned
import com.doma.app.ui.DomaTheme
import com.doma.widget.SignInResult
import java.io.File
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Draws each screen to app/build/renders, and the noticeboard and open list also in dark and large
 * text, to look at beside iOS without a device. It asserts only that each one draws.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(application = Application::class, sdk = [35], qualifiers = PHONE)
class ScreenRendersTest {
    @get:Rule
    val compose = createComposeRule()

    private val longItem = DomaListItem("long", "A longer item that needs to wrap over two lines on a phone", "A note cut off at the end of its one line, however long it is")

    /** The front window only, so an open sheet is drawn alone. captureToImage times out here. */
    private fun render(name: String, content: @Composable () -> Unit, prepare: () -> Unit = {}) {
        compose.setContent { DomaTheme(content) }
        prepare()
        compose.waitForIdle()
        val view = (compose.onAllNodes(isRoot()).onLast().fetchSemanticsNode().root as ViewRootForTest).view
        compose.runOnUiThread {
            val bitmap = Bitmap.createBitmap(view.width, view.height, Bitmap.Config.ARGB_8888)
            view.draw(Canvas(bitmap))
            val file = File("build/renders/$name.png").apply { parentFile!!.mkdirs() }
            file.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        }
    }

    private fun renderList(name: String, prepare: () -> Unit = {}) {
        val scope = CoroutineScope(Dispatchers.Main)
        val client = FakeListsClient(items(active = listOf(milk.copy(source = "paprika"), eggs, longItem), completed = listOf(DomaListItem("bread", "Bread"))))
        val model = listModel(client, scope)
        render(name, { ListItemsScreen(model, "Groceries", remember { SnackbarHostState() }, isOffline = false, onBack = {}) }, prepare)
    }

    private fun renderGroupedList(name: String, prepare: () -> Unit = {}) {
        val active = listOf(milk.inSection("dairy"), DomaListItem("carrots", "Carrots").inSection("produce"), eggs, longItem)
        val client = FakeListsClient(items(active, completed = listOf(DomaListItem("bread", "Bread"))).copy(properties = sectioned.properties))
        client.grouping.value = "section"
        val model = listModel(client, CoroutineScope(Dispatchers.Main))
        render(name, { ListItemsScreen(model, "Groceries", remember { SnackbarHostState() }, isOffline = false, onBack = {}) }, prepare)
    }

    private fun renderLists(name: String, prepare: () -> Unit = {}) {
        val client = FakeListsClient()
        client.lists.value = Result.success(listOf(groceries, DomaList("list_3", "Weekend away", ListVisibility.Shared)))
        val model = listsModel(client)
        render(name, { ListsScreen(model, remember { SnackbarHostState() }, isOffline = true, onOpen = {}, onSignOut = {}) }, prepare)
    }

    @Test
    fun `sign-in`() = render("sign-in", { SignInScreen(SignInResult.NeedsGoogle(), onContinueWithGoogle = {}, onTryAgain = {}) })

    private fun renderHome(name: String, prepare: () -> Unit = {}) {
        val model = HomeViewModel(FakeHomeClient(board()), Saves(CoroutineScope(Dispatchers.Main)) { 1 })
        val screen = @Composable {
            Scaffold(bottomBar = { DomaTabBar(DomaTab.Home, onSelect = {}) }, contentWindowInsets = WindowInsets(0, 0, 0, 0)) { padding ->
                Box(Modifier.padding(padding)) {
                    HomeScreen(model, MutableStateFlow(null), "https://doma.example/budget", remember { SnackbarHostState() }, isOffline = false, onSignOut = {})
                }
            }
        }
        render(name, screen, prepare)
    }

    private fun openCard(title: String) = compose.onNodeWithText(title).performScrollTo().performClick()

    @Test
    fun home() = renderHome("home")

    @Test
    @Config(qualifiers = "w411dp-h891dp-night-xhdpi")
    fun `home in dark mode`() = renderHome("home-dark")

    @Test
    fun `home with large text`() {
        RuntimeEnvironment.setFontScale(2f)
        renderHome("home-large-text")
    }

    @Test
    fun `note card`() = renderHome("card-note") { openCard("Return the form") }

    @Test
    fun `today card`() = renderHome("card-today") { openCard("Swimming, then a quiet afternoon") }

    @Test
    fun `email card`() = renderHome("card-email") { openCard("Excursion") }

    @Test
    @Config(qualifiers = "w411dp-h1400dp-xhdpi")
    fun `spending card`() = renderHome("card-spending") { openCard("September spending") }

    @Test
    @Config(qualifiers = "w411dp-h1400dp-xhdpi")
    fun `posted notice card`() = renderHome("card-posted") { openCard("Be seated by 11:15") }

    @Test
    @Config(qualifiers = "w411dp-h1400dp-xhdpi")
    fun `note editor`() = renderHome("note-editor") {
        openCard("Return the form")
        compose.onNodeWithText("Edit note").performClick()
    }

    @Test
    fun lists() = renderLists("lists")

    @Test
    fun `new list`() = renderLists("new-list") { compose.onNodeWithContentDescription("New list").performClick() }

    @Test
    fun `list settings`() = renderList("list-settings") { compose.onNodeWithContentDescription("List settings").performClick() }

    @Test
    fun `list with an undo offer`() = renderList("list-undo") {
        compose.onNodeWithText("Eggs").performTouchInput { swipeLeft() }
    }

    @Test
    fun list() = renderList("list")

    @Test
    fun `grouped list`() = renderGroupedList("list-grouped") { compose.onNodeWithText("Dairy").performClick() }

    @Test
    @Config(qualifiers = "w411dp-h891dp-night-xhdpi")
    fun `grouped list in dark mode`() = renderGroupedList("list-grouped-dark")

    @Test
    fun `grouped list with large text`() {
        RuntimeEnvironment.setFontScale(2f)
        renderGroupedList("list-grouped-large-text")
    }

    @Test
    fun `group by menu`() = renderGroupedList("list-group-by") {
        compose.onNodeWithContentDescription("List settings").performClick()
        compose.onNodeWithText("Group by").performClick()
    }

    @Test
    fun `edit sheet`() = renderList("edit-sheet") { compose.onNodeWithText("Eggs").performClick() }

    @Test
    @Config(qualifiers = "w411dp-h891dp-night-xhdpi")
    fun `list in dark mode`() = renderList("list-dark")

    @Test
    @Config(qualifiers = "w800dp-h411dp-land-xhdpi")
    fun `list in landscape`() = renderList("list-landscape")

    @Test
    fun `list with large text`() {
        RuntimeEnvironment.setFontScale(2f)
        renderList("list-large-text")
    }
}

private const val PHONE = "w411dp-h891dp-xhdpi"
