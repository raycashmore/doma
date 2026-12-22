package com.doma.widget

import android.content.Intent
import android.os.Bundle
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

/** Debug builds only: `doma-debug://sign-in?ticket=…` signs in, then opens the app. */
class DebugSignInActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val ticket = intent.data?.getQueryParameter("ticket").orEmpty()
        lifecycleScope.launch {
            val result = (application as DomaApplication).signInWithTicket(ticket)
            if (result is SignInResult.Failed) Toast.makeText(this@DebugSignInActivity, result.message, Toast.LENGTH_LONG).show()
            startActivity(Intent(this@DebugSignInActivity, MainActivity::class.java))
            finish()
        }
    }
}
