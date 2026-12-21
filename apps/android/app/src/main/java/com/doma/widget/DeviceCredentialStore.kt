package com.doma.widget

import android.content.Context
import android.util.AtomicFile
import kotlinx.serialization.json.Json

/** The device login, encrypted with its own Keystore key. App backups are off, so it never leaves the phone. */
class DeviceCredentialStore(context: Context) : DeviceCredentialStorage {
    private val file = AtomicFile(context.applicationContext.filesDir.resolve("device-login.bin"))
    private val cipher = KeystoreCipher(KEY_ALIAS)

    @Synchronized
    override fun read(): DeviceCredential? {
        if (!file.baseFile.exists()) return null
        val encrypted = file.openRead().use { stream -> stream.readBytes() }
        return Json.decodeFromString<DeviceCredential>(cipher.decrypt(encrypted))
    }

    @Synchronized
    override fun save(credential: DeviceCredential) {
        val stream = file.startWrite()
        try {
            stream.write(cipher.encrypt(Json.encodeToString(DeviceCredential.serializer(), credential)))
            file.finishWrite(stream)
        } catch (exception: Exception) {
            file.failWrite(stream)
            throw exception
        }
    }

    @Synchronized
    override fun delete() {
        file.delete()
    }

    private companion object {
        const val KEY_ALIAS = "doma_device_login"
    }
}
