package com.doma.app.home

import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.serialization.json.Json

/** Records the calls. [beforeSave] can hold a save open or fail it. Tests push server values themselves. */
class FakeHomeClient(initial: HomeBoard? = null) : HomeClient {
    val server = MutableStateFlow(initial?.let { Result.success(it) })
    val refreshTokens = mutableListOf<Long>()
    val calls = mutableListOf<String>()

    /** As the Convex client does with a value it cannot decode. */
    var isUnreadable = false
    var beforeSave: suspend (String) -> Unit = {}

    override fun board(refreshToken: Long): Flow<Result<HomeBoard>> {
        refreshTokens += refreshToken
        return if (isUnreadable) callbackFlow { cancel("cannot decode") } else server.filterNotNull()
    }

    override suspend fun createNote(title: String, detail: String?, dueDate: String?) = save("create $title|$detail|$dueDate")
    override suspend fun updateNote(noteId: String, title: String, detail: String?, dueDate: String?) =
        save("update $noteId $title|$detail|$dueDate")

    override suspend fun archive(item: BoardItem) = save("archive ${item.archiveSourceKind} ${item.id}")

    private suspend fun save(call: String) {
        beforeSave(call)
        calls += call
    }
}

/** Shaped like `home/activeBoard:activeBoard` on 15 November 2026, with placeholder content. The same board as iOS `HomeBoardTests`. */
val BOARD_JSON = """
    {"localDate":"2026-11-15","timeZone":"Australia/Sydney","items":[
      {"kind":"today","id":"today:2026-11-15","sourceKind":"today","sourceApp":"schedule","destination":"/schedule",
       "briefingStatus":"available","headline":"Swimming, then a quiet afternoon","generatedAt":1794691800000.0,
       "morning":[{"text":"swimming bag","who":["Child A"],"sourceIds":["event-1"]}],
       "laterToday":[{"id":"event-2","title":"Dentist","start":1794725100000.0,"end":1794727800000.0,"allDay":false,
         "who":["Adult B"],"destination":"/schedule"}],
       "watchouts":[{"text":"Bins go out tonight","who":[],"sourceIds":[]}]},
      {"kind":"meals","id":"meals:2026-11-15","sourceKind":"meals","sourceApp":"meals","destination":"/meals",
       "schoolLunch":"Chicken wraps","dinner":null},
      {"kind":"manualNote","id":"manualNote:n1","noteId":"n1","sourceKind":"manualNote","sourceApp":"home",
       "display":"wide","priority":"high","title":"Return the form","dueDate":"2026-11-13","dueState":"overdue",
       "authorUserId":"user","createdAt":1,"updatedAt":2},
      {"kind":"sourceNotice","id":"emailNotice:e1","sourceKind":"forwardedEmail","sourceApp":"home","display":"standard",
       "priority":"medium","title":"Excursion","detail":"Sign and pay","facts":[{"label":"From","value":"School office"}],
       "dueDate":"2026-11-17","dueState":"upcoming","obligationAction":"pay","occurredAt":1794363120000.0,
       "destination":"/notices/e1"},
      {"kind":"sourceNotice","id":"spendingInsight:2026-09","sourceKind":"monthlySpendingInsight","sourceApp":"budget",
       "display":"standard","priority":"medium","title":"This month, spending was a bit higher.",
       "detail":"Groceries rose.","occurredAt":1,"period":"2026-09","destination":"/budget"},
      {"kind":"sourceNotice","id":"webhookNotice:w1","sourceKind":"webhookNotice","sourceApp":"home","from":"Example Agent",
       "display":"standard","priority":"medium","title":"Be seated by 11:15","detail":"Parking: example.com",
       "richDetail":"**Parking:** https://www.example.com/car-park\n\n- Level 2\n- Lift to foyer",
       "dueDate":"2026-11-15","dueState":"dueToday","occurredAt":1},
      {"kind":"sourceNotice","id":"future:2","sourceKind":"someFutureSource","sourceApp":"home"},
      {"kind":"someFutureCard","id":"future:1"}
    ]}
""".trimIndent()

private val json = Json { ignoreUnknownKeys = true }

fun board(text: String = BOARD_JSON): HomeBoard = json.decodeFromString(text)

fun HomeBoard.without(itemId: String) = copy(items = items.filter { it.id != itemId })

inline fun <reified T : BoardItem> HomeBoard.card(): T = items.filterIsInstance<T>().single()
