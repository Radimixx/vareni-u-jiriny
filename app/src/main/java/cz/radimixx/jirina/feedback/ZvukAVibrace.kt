package cz.radimixx.jirina.feedback

import android.content.Context
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import cz.radimixx.jirina.engine.Udalost

/**
 * Jednoduché zvukové efekty (systémové tóny – žádné soubory navíc) a vibrace.
 * Obojí jde vypnout v nastavení.
 */
class ZvukAVibrace(context: Context) {

    private val tony: ToneGenerator? = runCatching { ToneGenerator(AudioManager.STREAM_MUSIC, 55) }.getOrNull()

    private val vibrator: Vibrator? = runCatching {
        if (Build.VERSION.SDK_INT >= 31) {
            (context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
        }
    }.getOrNull()

    private var posledniTon = 0L

    fun prehrat(udalost: Udalost, zvuk: Boolean, vibrace: Boolean) {
        if (zvuk) ton(udalost)
        if (vibrace) vibruj(udalost)
    }

    private fun ton(u: Udalost) {
        val gen = tony ?: return
        val ted = SystemClock.elapsedRealtime()
        // Rychlé klepání na prkénku nesmí zahltit reproduktor.
        if (u == Udalost.KRAJENI && ted - posledniTon < 60) return
        posledniTon = ted
        val (typ, delka) = when (u) {
            Udalost.KLIK -> ToneGenerator.TONE_PROP_BEEP to 40
            Udalost.KRAJENI -> ToneGenerator.TONE_DTMF_1 to 25
            Udalost.HOTOVO -> ToneGenerator.TONE_PROP_BEEP2 to 120
            Udalost.SPALENO -> ToneGenerator.TONE_SUP_ERROR to 300
            Udalost.OBSLOUZENO -> ToneGenerator.TONE_PROP_ACK to 160
            Udalost.HOST_PRISEL -> ToneGenerator.TONE_PROP_PROMPT to 90
            Udalost.HOST_ODESEL -> ToneGenerator.TONE_SUP_BUSY to 350
            Udalost.CHYBA -> ToneGenerator.TONE_PROP_NACK to 120
            Udalost.ZACHRANA, Udalost.REZERVA -> ToneGenerator.TONE_CDMA_CONFIRM to 300
            Udalost.VYHRA -> ToneGenerator.TONE_CDMA_ALERT_INCALL_LITE to 600
            Udalost.PROHRA -> ToneGenerator.TONE_SUP_CONGESTION to 500
        }
        runCatching { gen.startTone(typ, delka) }
    }

    private fun vibruj(u: Udalost) {
        val v = vibrator ?: return
        val ms = when (u) {
            Udalost.KRAJENI -> 12L
            Udalost.OBSLOUZENO -> 40L
            Udalost.CHYBA -> 60L
            Udalost.SPALENO -> 220L
            Udalost.HOST_ODESEL -> 300L
            Udalost.ZACHRANA, Udalost.REZERVA -> 120L
            Udalost.VYHRA, Udalost.PROHRA -> 250L
            else -> return
        }
        runCatching { v.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE)) }
    }

    fun uvolnit() {
        runCatching { tony?.release() }
    }
}
