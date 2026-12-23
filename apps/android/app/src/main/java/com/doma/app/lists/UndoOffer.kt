package com.doma.app.lists

/** The last change that can still be undone. Compared by identity, so repeating a change makes a new offer. */
sealed class UndoOffer(val item: DomaListItem, val message: String) {
    class TickedOff(item: DomaListItem) : UndoOffer(item, "Ticked off “${item.title}”")

    /** Not sent to the server until the offer ends. */
    class Deleted(item: DomaListItem) : UndoOffer(item, "Deleted “${item.title}”")
}
