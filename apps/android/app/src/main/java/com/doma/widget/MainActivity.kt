package com.doma.widget

import android.os.Bundle
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private lateinit var content: LinearLayout
    private lateinit var domaApplication: DomaApplication

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        domaApplication = application as DomaApplication
        content = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER_HORIZONTAL
            setPadding(48, 64, 48, 48)
        }
        setContentView(content)
    }

    override fun onResume() {
        super.onResume()
        render()
    }

    private fun render() {
        content.removeAllViews()
        when {
            !domaApplication.configuration.isConfigured -> addText("Add Doma client configuration to local.properties.")
            domaApplication.account.isSignedIn -> {
                addText("Signed in to Doma. Your list widgets stay up to date.")
                content.addView(
                    Button(this).apply {
                        text = "Sign out"
                        setOnClickListener { signOut() }
                    },
                )
            }

            else -> addText("Signed out. Add the Doma list widget, or tap one, to sign in.")
        }
    }

    private fun signOut() {
        lifecycleScope.launch {
            domaApplication.account.signOut()
            render()
        }
    }

    private fun addText(text: String) {
        content.addView(
            TextView(this).apply {
                this.text = text
                textSize = 18f
                setPadding(0, 24, 0, 24)
            },
        )
    }
}
