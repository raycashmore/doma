package com.doma.app.home

import kotlinx.serialization.KSerializer
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.JsonTransformingSerializer
import kotlinx.serialization.json.contentOrNull
import kotlinx.serialization.json.JsonContentPolymorphicSerializer
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject

/** The household noticeboard, as `packages/convex/convex/home/activeBoard.ts` returns it. */
@Serializable
data class HomeBoard(
    /** Today in the household's time zone, `YYYY-MM-DD`. */
    val localDate: String,
    val timeZone: String,
    /** In the server's order. Kinds this app does not know are dropped. */
    @Serializable(with = KnownItemsSerializer::class) val items: List<BoardItem>,
)

/** One card on the board. */
sealed interface BoardItem {
    /** The occurrence ID the board and archives share, such as `manualNote:<id>`. */
    val id: String

    /** The `sourceKind` that `home/archives:archiveBoardItem` expects. */
    val archiveSourceKind: String

    @Serializable
    data class Today(
        override val id: String,
        val briefingStatus: BriefingStatus,
        val headline: String,
        /** Milliseconds since 1970, or null before the morning briefing runs. */
        val generatedAt: Double? = null,
        val morning: List<Line>,
        val laterToday: List<Event>,
        val watchouts: List<Line>,
    ) : BoardItem {
        override val archiveSourceKind get() = "today"

        @Serializable
        enum class BriefingStatus {
            @SerialName("missing")
            Missing,

            @SerialName("empty")
            Empty,

            @SerialName("available")
            Available,
        }

        @Serializable
        data class Line(val text: String, val who: List<String>)

        @Serializable
        data class Event(val title: String, val start: Double, val allDay: Boolean, val who: List<String>)
    }

    @Serializable
    data class Meals(
        override val id: String,
        /** Null when nothing is planned. */
        val schoolLunch: String? = null,
        val dinner: String? = null,
    ) : BoardItem {
        override val archiveSourceKind get() = "meals"
    }

    @Serializable
    data class Note(
        override val id: String,
        /** The `manualNotes` document ID, for editing. */
        val noteId: String,
        val title: String,
        val detail: String? = null,
        /** `YYYY-MM-DD`. */
        val dueDate: String? = null,
        val dueState: DueState,
    ) : BoardItem {
        override val archiveSourceKind get() = "manualNote"
    }

    @Serializable
    data class EmailNotice(
        override val id: String,
        val priority: Priority,
        val title: String,
        val detail: String,
        val facts: List<Fact>,
        /** `YYYY-MM-DD`, set when the email asks for something by a date. */
        val dueDate: String? = null,
        val dueState: DueState = DueState.None,
        /** When the email arrived, in milliseconds since 1970. */
        val occurredAt: Double,
    ) : BoardItem {
        override val archiveSourceKind get() = "forwardedEmail"

        @Serializable
        enum class Priority {
            @SerialName("high")
            High,

            @SerialName("medium")
            Medium,

            @SerialName("low")
            Low,
        }

        @Serializable
        data class Fact(val label: String, val value: String)
    }

    @Serializable
    data class SpendingInsight(
        override val id: String,
        /** The generated headline: a sentence, not a title. */
        val title: String,
        val detail: String,
        /** The month it covers, `YYYY-MM`. */
        val period: String,
    ) : BoardItem {
        override val archiveSourceKind get() = "monthlySpendingInsight"
    }

    /** A notice a trusted caller posted through the notice webhook. Its text is the caller's. */
    @Serializable
    data class PostedNotice(
        override val id: String,
        /** The caller's own label. */
        val from: String,
        val title: String,
        /** The body as one line of plain text, for the card. */
        val detail: String? = null,
        /** The body as posted, in the small Markdown subset of docs/notice-webhook.md, for the detail sheet. */
        val richDetail: String? = null,
        /** `YYYY-MM-DD`, the day of the event the notice is about. */
        val dueDate: String? = null,
        val dueState: DueState,
    ) : BoardItem {
        override val archiveSourceKind get() = "webhookNotice"
    }
}

@Serializable
enum class DueState {
    @SerialName("none")
    None,

    @SerialName("overdue")
    Overdue,

    @SerialName("dueToday")
    DueToday,

    @SerialName("upcoming")
    Upcoming,
}

/** The serializer for a card's kind, or null for one this app does not know. */
private fun serializerFor(item: JsonElement): KSerializer<out BoardItem>? {
    fun field(name: String) = (item.jsonObject[name] as? JsonPrimitive)?.contentOrNull
    return when (field("kind")) {
        "today" -> BoardItem.Today.serializer()
        "meals" -> BoardItem.Meals.serializer()
        "manualNote" -> BoardItem.Note.serializer()
        "sourceNotice" -> when (field("sourceKind")) {
            "forwardedEmail" -> BoardItem.EmailNotice.serializer()
            "monthlySpendingInsight" -> BoardItem.SpendingInsight.serializer()
            "webhookNotice" -> BoardItem.PostedNotice.serializer()
            else -> null
        }
        else -> null
    }
}

private object BoardItemSerializer : JsonContentPolymorphicSerializer<BoardItem>(BoardItem::class) {
    override fun selectDeserializer(element: JsonElement) = checkNotNull(serializerFor(element)) { "Unknown board item" }
}

/** Drops kinds this app does not know, so a new kind on the server leaves the rest of the board readable. */
private object KnownItemsSerializer : JsonTransformingSerializer<List<BoardItem>>(ListSerializer(BoardItemSerializer)) {
    override fun transformDeserialize(element: JsonElement) = JsonArray(element.jsonArray.filter { serializerFor(it) != null })
}
