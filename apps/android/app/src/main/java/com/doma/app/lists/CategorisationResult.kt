package com.doma.app.lists

import kotlinx.serialization.Serializable

/** What `autoCategoriseUnassignedItems` reports. [assignmentCount] comes with "applied", [reason] with the failures. */
@Serializable
data class CategorisationResult(val status: String, val assignmentCount: Double = 0.0, val reason: String? = null) {
    val hasCategorised: Boolean get() = status == "applied" && assignmentCount > 0

    /** The result in words, for the person who asked. */
    val message: String
        get() = when (status) {
            "applied" -> when (val count = assignmentCount.toInt()) {
                0 -> "The AI was not sure about these items, so they stay Unassigned."
                1 -> "1 item categorised."
                else -> "$count items categorised."
            }
            "idle" -> "There are no Unassigned items to categorise."
            "skipped" -> when (reason) {
                "missing_configuration" -> "Set up AI categorisation for this list on the web first."
                else -> "The AI gave an answer that could not be used. Try again."
            }
            else -> when (reason) {
                "provider_out_of_credits" -> "The AI account has run out of credits. Add credits to OpenAI, then try again."
                else -> "The AI could not be reached. Try again later."
            }
        }
}
