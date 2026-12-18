package com.doma.widget

import dev.convex.android.ConvexClientWithAuth

object DomaConvexClient {
    fun create(configuration: DomaConfiguration, deviceLogin: DomaDeviceLogin): ConvexClientWithAuth<String> {
        require(configuration.isConfigured) { "Doma Android companion is not configured" }

        return ConvexClientWithAuth(
            deploymentUrl = configuration.convexUrl,
            authProvider = DomaDeviceConvexAuthProvider(deviceLogin),
        )
    }
}
