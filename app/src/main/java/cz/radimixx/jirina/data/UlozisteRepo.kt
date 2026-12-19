package cz.radimixx.jirina.data

import android.content.Context
import androidx.datastore.preferences.core.Preferences
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.emptyPreferences
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.first

private val Context.dataStore by preferencesDataStore(name = "vareni_u_jiriny")

/** Checkpoint = bezpečná kopie postupu s popisem, kdy vznikla. */
data class Checkpoint(val postup: PostupHrace, val popis: String)

/**
 * Ukládání přes DataStore Preferences.
 * - "postup": automatické ukládání po každé změně
 * - "checkpoint": poslední bezpečný bod (po dokončeném dni, před importem / smazáním)
 */
class UlozisteRepo(private val context: Context) {

    private val klicPostup = stringPreferencesKey("postup")
    private val klicCheckpoint = stringPreferencesKey("checkpoint")
    private val klicCheckpointPopis = stringPreferencesKey("checkpoint_popis")

    private suspend fun data(): Preferences =
        context.dataStore.data.catch { emit(emptyPreferences()) }.first()

    suspend fun nacist(): PostupHrace {
        val json = data()[klicPostup] ?: return PostupHrace()
        return runCatching { PostupHrace.zJson(json) }.getOrElse { PostupHrace() }
    }

    suspend fun ulozit(p: PostupHrace) {
        runCatching { context.dataStore.edit { it[klicPostup] = p.doJson() } }
    }

    suspend fun ulozitCheckpoint(p: PostupHrace, popis: String) {
        runCatching {
            context.dataStore.edit {
                it[klicCheckpoint] = p.doJson()
                it[klicCheckpointPopis] = popis
            }
        }
    }

    suspend fun nacistCheckpoint(): Checkpoint? {
        val d = data()
        val json = d[klicCheckpoint] ?: return null
        val postup = runCatching { PostupHrace.zJson(json) }.getOrNull() ?: return null
        return Checkpoint(postup, d[klicCheckpointPopis] ?: "Checkpoint")
    }
}
