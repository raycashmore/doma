package com.doma.app.lists

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

@Serializable
enum class ListPropertyKind {
    @SerialName("text")
    Text,

    @SerialName("number")
    Number,

    @SerialName("date")
    Date,

    @SerialName("select")
    Select,

    @SerialName("checkbox")
    Checkbox,
}

@Serializable
data class ListPropertyOption(val id: String, val label: String)

/** A field a list's items can have, such as Section. They are set up on the web. */
@Serializable
data class DomaListProperty(
    @SerialName("_id") val id: String,
    val name: String,
    @SerialName("type") val kind: ListPropertyKind,
    val options: List<ListPropertyOption>? = null,
    /** Set on the one select property the server categorises items into. */
    val categorisationInstruction: String? = null,
) {
    val isCategorised: Boolean
        get() = kind == ListPropertyKind.Select && !categorisationInstruction.isNullOrEmpty() && !options.isNullOrEmpty()
}

/** Only the field matching the property's kind is set. */
@Serializable
data class ListItemPropertyValue(
    @SerialName("listPropertyId") val propertyId: String,
    val textValue: String? = null,
    val numberValue: Double? = null,
    /** Milliseconds since 1970. */
    val dateValue: Double? = null,
    val selectOptionId: String? = null,
    val checkboxValue: Boolean? = null,
)
