package com.doma.widget

import java.net.HttpURLConnection
import java.net.URL
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.decodeFromJsonElement

/** Convex refused the token (401 or 403), or the function found no signed-in user. */
class ConvexUnauthenticatedException : Exception("Convex refused the sign-in")

/** Carries only the HTTP status: request and response bodies may hold secrets. */
class ConvexHttpException(status: Int) : Exception("Convex request failed with status $status")

/**
 * Calls one Convex function over HTTP, outside the Convex client, for the device-login calls that run
 * before (or after) this device has a token. Bodies and headers never reach a log or an error.
 */
class DomaConvexHttp(deploymentUrl: String) {
    private val baseUrl = deploymentUrl.trimEnd('/')
    private val json = Json { ignoreUnknownKeys = true }

    suspend fun call(kind: String, path: String, args: Map<String, String>, token: String?): JsonElement =
        withContext(Dispatchers.IO) {
            val connection = URL("$baseUrl/api/$kind").openConnection() as HttpURLConnection
            try {
                connection.requestMethod = "POST"
                connection.connectTimeout = TIMEOUT_MS
                connection.readTimeout = TIMEOUT_MS
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                if (token != null) connection.setRequestProperty("Authorization", "Bearer $token")

                val body = JsonObject(
                    mapOf(
                        "path" to JsonPrimitive(path),
                        "args" to JsonObject(args.mapValues { (_, value) -> JsonPrimitive(value) }),
                        "format" to JsonPrimitive("json"),
                    ),
                )
                connection.outputStream.use { stream -> stream.write(body.toString().encodeToByteArray()) }

                val status = connection.responseCode
                val stream = if (status in 200..299) connection.inputStream else connection.errorStream
                val text = stream?.use { input -> input.readBytes().decodeToString() }.orEmpty()
                val outcome = runCatching { json.decodeFromString<Outcome>(text) }.getOrNull()

                if (status == 200 && outcome?.status == "success") return@withContext outcome.value ?: JsonNull
                if (status == 401 || status == 403 || outcome?.errorMessage?.contains("Not authenticated") == true) {
                    throw ConvexUnauthenticatedException()
                }
                throw ConvexHttpException(status)
            } finally {
                connection.disconnect()
            }
        }

    @Serializable
    private data class Outcome(
        val status: String,
        val value: JsonElement? = null,
        val errorMessage: String? = null,
    )

    private companion object {
        /** Short enough that sign-out and a widget refresh never wait long on a dead connection. */
        const val TIMEOUT_MS = 15_000
    }
}

/** The device-login calls over [DomaConvexHttp]. */
class ConvexDeviceLoginTransport(private val http: DomaConvexHttp) : DeviceLoginTransport {
    private val json = Json { ignoreUnknownKeys = true }

    override suspend fun link(clerkToken: String, label: String): DeviceCredential =
        json.decodeFromJsonElement(http.call("action", "devices/login:link", mapOf("label" to label), clerkToken))

    override suspend fun exchange(secret: String): DeviceExchangeResult {
        val reply = json.decodeFromJsonElement<ExchangeReply>(
            http.call("action", "devices/login:exchange", mapOf("secret" to secret), token = null),
        )
        return when {
            reply.status == "issued" && reply.token != null && reply.expiresAt != null ->
                DeviceExchangeResult.Issued(reply.token, reply.expiresAt.toLong())

            reply.status == "rejected" -> DeviceExchangeResult.Rejected
            else -> throw ConvexHttpException(200)
        }
    }

    override suspend fun revoke(deviceId: String, token: String) {
        http.call("mutation", "devices/login:revoke", mapOf("deviceId" to deviceId), token)
    }

    @Serializable
    private class ExchangeReply(
        val status: String,
        val token: String? = null,
        val expiresAt: Double? = null,
    )
}
