package com.doma.app

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.doma.widget.SignInResult
import kotlinx.coroutines.launch

class SignInViewModel(
    private val resume: suspend () -> SignInResult,
    private val withGoogle: suspend () -> SignInResult,
    private val onSignedIn: () -> Unit,
) : ViewModel() {
    /** Null while something is under way. */
    var result by mutableStateOf<SignInResult?>(null)
        private set

    init {
        start()
    }

    /** A sign-in that finished while this screen shows has since been signed out, so begin again. */
    fun startIfFinished() {
        if (result == SignInResult.SignedIn) start()
    }

    fun start() = run(resume)

    fun continueWithGoogle() = run(withGoogle)

    private fun run(step: suspend () -> SignInResult) {
        result = null
        viewModelScope.launch {
            result = step().also { if (it == SignInResult.SignedIn) onSignedIn() }
        }
    }
}
