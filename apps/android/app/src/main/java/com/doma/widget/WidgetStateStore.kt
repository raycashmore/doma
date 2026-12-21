package com.doma.widget

import android.content.Context
import android.util.AtomicFile
import java.util.UUID
import kotlinx.serialization.Serializable
import kotlinx.serialization.decodeFromString
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

@Serializable
data class WidgetListSelection(
    val appWidgetId: Int,
    val listPublicId: String,
)

@Serializable
data class WidgetSnapshotItem(
    val id: String,
    val title: String,
)

@Serializable
data class WidgetSnapshotList(
    val publicId: String,
    val name: String,
    val slug: String,
)

@Serializable
data class WidgetSnapshot(
    val list: WidgetSnapshotList,
    val activeItems: List<WidgetSnapshotItem>,
    val refreshedAt: Long,
)

@Serializable
data class WidgetSnapshotProjection(
    val list: WidgetSnapshotList,
    val activeItems: List<WidgetSnapshotItem>,
)

fun WidgetSnapshotProjection.toStoredSnapshot(refreshedAt: Long): WidgetSnapshot = WidgetSnapshot(
    list = list,
    activeItems = activeItems,
    refreshedAt = refreshedAt,
)

@Serializable
private data class WidgetState(
    val installationId: String,
    val selections: List<WidgetListSelection> = emptyList(),
    val snapshots: List<WidgetSnapshot> = emptyList(),
    val unavailableWidgetIds: List<Int> = emptyList(),
    /** The Home widget's last summary, kept for network failures and redraws between fetches. */
    val homeSummary: HomeWidgetSummary? = null,
)

class WidgetStateStore(context: Context) {
    private val applicationContext = context.applicationContext
    private val stateFile = AtomicFile(applicationContext.filesDir.resolve("widget-state.bin"))
    private val json = Json { ignoreUnknownKeys = false }
    private val cipher = KeystoreCipher(KEY_ALIAS)

    @Synchronized
    fun installationId(): String {
        val state = readState() ?: WidgetState(installationId = UUID.randomUUID().toString())
        writeState(state)
        return state.installationId
    }

    @Synchronized
    fun readInstallationId(): String? = readState()?.installationId

    @Synchronized
    fun readSelections(): List<WidgetListSelection> = readState()?.selections.orEmpty()

    @Synchronized
    fun readSelection(appWidgetId: Int): WidgetListSelection? =
        readState()?.selections?.firstOrNull { selection -> selection.appWidgetId == appWidgetId }

    @Synchronized
    fun isUnavailable(appWidgetId: Int): Boolean =
        readState()?.unavailableWidgetIds?.contains(appWidgetId) == true

    @Synchronized
    fun readSnapshot(listPublicId: String): WidgetSnapshot? =
        readState()?.snapshots?.firstOrNull { snapshot -> snapshot.list.publicId == listPublicId }

    @Synchronized
    fun selectList(selection: WidgetListSelection) {
        val state = stateOrNew()
        val selections = selectWidgetList(state.selections, selection)
        writeState(
            state.copy(
                selections = selections,
                unavailableWidgetIds = state.unavailableWidgetIds.filterNot { id -> id == selection.appWidgetId },
            ),
        )
    }

    @Synchronized
    fun saveSnapshot(snapshot: WidgetSnapshot) {
        // A snapshot only belongs to a selected list, so it never recreates state a sign-out cleared.
        val state = readState() ?: return
        val snapshots = state.snapshots.filterNot { item -> item.list.publicId == snapshot.list.publicId } + snapshot
        writeState(state.copy(snapshots = snapshots))
    }

    @Synchronized
    fun readHomeSummary(): HomeWidgetSummary? = readState()?.homeSummary

    /**
     * Checks [isCurrent] under the same lock as [clear]: a sign-out forgets the login before it
     * clears the store, so a summary fetched before it can never be written back after.
     */
    @Synchronized
    fun saveHomeSummary(summary: HomeWidgetSummary, isCurrent: () -> Boolean) {
        if (!isCurrent()) return
        writeState(stateOrNew().copy(homeSummary = summary))
    }

    @Synchronized
    fun clearWidget(appWidgetId: Int) {
        val state = readState() ?: return
        val selection = state.selections.firstOrNull { item -> item.appWidgetId == appWidgetId }
        val selections = removeWidgetList(state.selections, appWidgetId)
        val snapshots = if (selection == null || selections.any { it.listPublicId == selection.listPublicId }) {
            state.snapshots
        } else {
            state.snapshots.filterNot { item -> item.list.publicId == selection.listPublicId }
        }
        writeState(
            state.copy(
                selections = selections,
                snapshots = snapshots,
                unavailableWidgetIds = state.unavailableWidgetIds.filterNot { id -> id == appWidgetId },
            ),
        )
    }

    @Synchronized
    fun clearUnavailableList(listPublicId: String) {
        val state = readState() ?: return
        val transition = clearUnavailableListState(
            listPublicId = listPublicId,
            selections = state.selections,
            snapshots = state.snapshots,
            unavailableWidgetIds = state.unavailableWidgetIds,
        )
        writeState(
            state.copy(
                selections = transition.selections,
                snapshots = transition.snapshots,
                unavailableWidgetIds = transition.unavailableWidgetIds,
            ),
        )
    }

    @Synchronized
    fun clear() {
        stateFile.delete()
    }

    private fun stateOrNew(): WidgetState = readState() ?: WidgetState(installationId = UUID.randomUUID().toString())

    private fun readState(): WidgetState? = runCatching {
        if (!stateFile.baseFile.exists()) return null
        val encrypted = stateFile.openRead().use { stream -> stream.readBytes() }
        json.decodeFromString<WidgetState>(cipher.decrypt(encrypted))
    }.getOrNull()

    private fun writeState(state: WidgetState) {
        val stream = stateFile.startWrite()
        try {
            stream.write(cipher.encrypt(json.encodeToString(state)))
            stateFile.finishWrite(stream)
        } catch (exception: Exception) {
            stateFile.failWrite(stream)
            throw exception
        }
    }

    private companion object {
        const val KEY_ALIAS = "doma_widget_state"
    }
}
