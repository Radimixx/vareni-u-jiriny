package cz.radimixx.jirina.ui

import android.app.Application
import android.net.Uri
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import cz.radimixx.jirina.data.Pokladna
import cz.radimixx.jirina.data.PostupHrace
import cz.radimixx.jirina.data.UlozisteRepo
import cz.radimixx.jirina.data.VysledekNakupu
import cz.radimixx.jirina.engine.DenKonfig
import cz.radimixx.jirina.engine.HerniEngine
import cz.radimixx.jirina.engine.StavDne
import cz.radimixx.jirina.feedback.ZvukAVibrace
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class Obrazovka { MENU, HRA, VYBER_DNE, OBCHOD, KUCHARKA, NASTAVENI }

/**
 * Spojuje herní engine, uložený postup a UI.
 * Herní smyčku pohání UI přes withFrameNanos → [tick].
 */
class HerniViewModel(app: Application) : AndroidViewModel(app) {

    private val repo = UlozisteRepo(app)
    private val zpetna = ZvukAVibrace(app)

    var obrazovka by mutableStateOf(Obrazovka.MENU)
        private set
    var postup by mutableStateOf(PostupHrace())
        private set
    var nacteno by mutableStateOf(false)
        private set
    var stavDne by mutableStateOf<StavDne?>(null)
        private set
    var pauza by mutableStateOf(false)
        private set
    var zprava by mutableStateOf<String?>(null)
        private set
    var checkpointPopis by mutableStateOf<String?>(null)
        private set

    private var engine: HerniEngine? = null
    private var vysledekZpracovan = false
    var hranyDen = 1
        private set

    init {
        viewModelScope.launch {
            postup = repo.nacist()
            checkpointPopis = repo.nacistCheckpoint()?.popis
            nacteno = true
        }
    }

    // ------------------------------------------------------------ navigace

    fun prejdi(cil: Obrazovka) {
        if (obrazovka == Obrazovka.HRA && cil != Obrazovka.HRA) ukoncitRozehranyDen()
        obrazovka = cil
    }

    fun zpravaZobrazena() { zprava = null }
    fun zpravaPrimo(text: String) { zprava = text }

    // ------------------------------------------------------------ hra

    fun spustitDen(den: Int) {
        val recepty = postup.receptyProDen(den)
        hranyDen = den
        engine = HerniEngine(DenKonfig.pro(den, recepty), postup.bonusy, postup.deky, postup.rezervy)
        vysledekZpracovan = false
        pauza = false
        stavDne = engine?.stav()
        obrazovka = Obrazovka.HRA
    }

    fun tick(dt: Float) {
        val e = engine ?: return
        if (pauza) return
        e.tick(dt)
        obnov()
    }

    fun nastavPauzu(ano: Boolean) {
        if (stavDne?.vysledek != null) return
        pauza = ano
    }

    fun vzitSurovinu(id: String) = akce { it.vzitSurovinu(id) }
    fun klepnoutNaMisto(i: Int) = akce { it.klepnoutNaMisto(i) }
    fun vyhoditZMista(i: Int) = akce { it.vyhoditZMista(i) }
    fun zachranit(i: Int) = akce { it.zachranitHasiciDekou(i) }
    fun vyhoditZVydeje(uid: Int) = akce { it.vyhoditZVydeje(uid) }
    fun obslouzit(uid: Int) = akce { it.obslouzit(uid) }
    fun pouzitRezervu() = akce { it.pouzitRezervu() }
    fun odmitnoutRezervu() = akce { it.odmitnoutRezervu() }

    fun vzdat() {
        pauza = false
        akce { it.vzdat() }
    }

    private inline fun akce(blok: (HerniEngine) -> Unit) {
        val e = engine ?: return
        if (pauza) return
        blok(e)
        obnov()
    }

    private fun obnov() {
        val e = engine ?: return
        val s = e.stav()
        stavDne = s
        val p = postup
        e.vyzvednoutUdalosti().forEach { zpetna.prehrat(it, p.zvuk, p.vibrace) }

        // Spotřebované záchrany se odečítají a ukládají hned.
        if (s.deky != p.deky || s.rezervy != p.rezervy) {
            uloz(p.copy(deky = s.deky, rezervy = s.rezervy))
        }
        val v = s.vysledek
        if (v != null && !vysledekZpracovan) {
            vysledekZpracovan = true
            val stare = postup
            val noveHvezdy = if (v.vyhra) stare.hvezdy + (hranyDen to maxOf(stare.hvezdy[hranyDen] ?: 0, v.hvezdy)) else stare.hvezdy
            val novy = stare.copy(
                penize = stare.penize + v.celkemPenez,
                dokoncenoDnu = if (v.vyhra) maxOf(stare.dokoncenoDnu, hranyDen) else stare.dokoncenoDnu,
                hvezdy = noveHvezdy,
                obslouzenoCelkem = stare.obslouzenoCelkem + v.obslouzeno,
                vydelanoCelkem = stare.vydelanoCelkem + v.celkemPenez
            )
            uloz(novy)
            if (v.vyhra) ulozCheckpoint(novy, "Po dni $hranyDen")
        }
    }

    /** Odchod ze hry uprostřed dne = vzdání (vydělané peníze zůstávají). */
    private fun ukoncitRozehranyDen() {
        val e = engine ?: return
        if (e.stav().vysledek == null) {
            pauza = false
            e.vzdat()
            obnov()
        }
        engine = null
        stavDne = null
    }

    // ------------------------------------------------------------ obchod

    fun koupitVylepseni(id: String) = nakup(Pokladna.koupitVylepseni(postup, id))
    fun koupitSpotrebni(id: String) = nakup(Pokladna.koupitSpotrebni(postup, id))

    private fun nakup(v: VysledekNakupu) {
        when (v) {
            is VysledekNakupu.Ok -> {
                uloz(v.postup)
                zprava = "Koupeno! Jiřina děkuje."
                zpetna.prehrat(cz.radimixx.jirina.engine.Udalost.OBSLOUZENO, postup.zvuk, postup.vibrace)
            }
            is VysledekNakupu.Chyba -> {
                zprava = v.zprava
                zpetna.prehrat(cz.radimixx.jirina.engine.Udalost.CHYBA, postup.zvuk, postup.vibrace)
            }
        }
    }

    // ------------------------------------------------------------ nastavení a záloha

    fun nastavZvuk(ano: Boolean) = uloz(postup.copy(zvuk = ano))
    fun nastavVibrace(ano: Boolean) = uloz(postup.copy(vibrace = ano))

    fun exportJson(): String = postup.doJson()

    fun exportDoSouboru(uri: Uri) {
        val json = postup.doJson()
        viewModelScope.launch {
            val ok = withContext(Dispatchers.IO) {
                runCatching {
                    getApplication<Application>().contentResolver.openOutputStream(uri, "wt")?.use {
                        it.write(json.toByteArray(Charsets.UTF_8))
                    } ?: error("nelze zapsat")
                }.isSuccess
            }
            zprava = if (ok) "Záloha uložena." else "Zálohu se nepodařilo uložit."
        }
    }

    fun importZeSouboru(uri: Uri) {
        viewModelScope.launch {
            val text = withContext(Dispatchers.IO) {
                runCatching {
                    getApplication<Application>().contentResolver.openInputStream(uri)?.use {
                        it.readBytes().toString(Charsets.UTF_8)
                    }
                }.getOrNull()
            }
            if (text == null) zprava = "Soubor se nepodařilo přečíst." else importJson(text)
        }
    }

    fun importJson(text: String) {
        val novy = runCatching { PostupHrace.zJson(text) }.getOrElse {
            zprava = "Neplatná záloha: ${it.message ?: "chybný formát"}"
            return
        }
        ulozCheckpoint(postup, "Před importem zálohy")
        uloz(novy)
        zprava = "Záloha načtena – den ${novy.dalsiDen}, ${novy.penize} Kč."
    }

    fun obnovitCheckpoint() {
        viewModelScope.launch {
            val cp = repo.nacistCheckpoint()
            if (cp == null) {
                zprava = "Zatím žádný checkpoint."
            } else {
                uloz(cp.postup)
                zprava = "Obnoveno: ${cp.popis}"
            }
        }
    }

    fun smazatPostup() {
        ulozCheckpoint(postup, "Před smazáním postupu")
        uloz(PostupHrace(zvuk = postup.zvuk, vibrace = postup.vibrace))
        zprava = "Postup smazán. Checkpoint ho umí vrátit."
    }

    // ------------------------------------------------------------ ukládání

    private fun uloz(p: PostupHrace) {
        postup = p
        viewModelScope.launch { repo.ulozit(p) }
    }

    private fun ulozCheckpoint(p: PostupHrace, duvod: String) {
        val cas = SimpleDateFormat("d. M. HH:mm", Locale("cs", "CZ")).format(Date())
        val popis = "$duvod ($cas)"
        checkpointPopis = popis
        viewModelScope.launch { repo.ulozitCheckpoint(p, popis) }
    }

    override fun onCleared() {
        zpetna.uvolnit()
        super.onCleared()
    }
}
