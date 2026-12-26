package com.doma.app.lists

import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

/** Auto categorise on one list: whether it is running, and what the last run did. */
class Categorisation(private val scope: CoroutineScope, private val session: () -> Int) {
    /** Compared by identity: two runs can say the same thing. */
    class Report(val message: String)

    private val _isRunning = MutableStateFlow(false)
    val isRunning: StateFlow<Boolean> = _isRunning.asStateFlow()

    private val _report = MutableStateFlow<Report?>(null)

    /** Until [reportShown], or the next run starts. */
    val report: StateFlow<Report?> = _report.asStateFlow()

    /** [onCategorised] runs only when items were given a category. Does nothing during a run. */
    fun start(categorise: suspend () -> CategorisationResult, onCategorised: () -> Unit) {
        if (!_isRunning.compareAndSet(expect = false, update = true)) return
        _report.value = null
        val startedIn = session()
        scope.launch {
            try {
                val message = try {
                    val result = categorise()
                    if (result.hasCategorised && session() == startedIn) onCategorised()
                    result.message
                } catch (exception: CancellationException) {
                    throw exception
                } catch (_: Exception) {
                    "Categorisation could not start. Check the connection and try again."
                }
                // Someone who has signed out is not told, nor is whoever signs in next.
                if (session() == startedIn) _report.value = Report(message)
            } finally {
                _isRunning.value = false
            }
        }
    }

    fun reportShown(report: Report) {
        _report.compareAndSet(report, null)
    }
}
