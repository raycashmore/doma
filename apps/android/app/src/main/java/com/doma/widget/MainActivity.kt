package com.doma.widget

import android.content.Intent
import android.graphics.Color
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import com.doma.app.DomaApp

/** Stays in this package because launchers remember the app's icon by this name. */
class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // Light status bar icons in either mode, over the dark header.
        enableEdgeToEdge(statusBarStyle = SystemBarStyle.dark(Color.TRANSPARENT))
        openList(ListLink.launchedWith(intent, isRestored = savedInstanceState != null))
        setContent { DomaApp(application as DomaApplication) }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        openList(ListLink.publicId(intent))
    }

    private fun openList(publicId: String?) {
        publicId?.let { (application as DomaApplication).listToOpen.value = it }
    }
}
