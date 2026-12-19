package cz.radimixx.jirina.engine

import cz.radimixx.jirina.data.Bonusy
import cz.radimixx.jirina.data.Hlasky
import cz.radimixx.jirina.data.Katalog
import cz.radimixx.jirina.data.Krok
import cz.radimixx.jirina.data.Stanice
import cz.radimixx.jirina.data.Surovina
import cz.radimixx.jirina.data.TypHosta
import kotlin.math.roundToInt
import kotlin.random.Random

// ---------------------------------------------------------------------------
// Stavové modely (neměnné snímky, které čte UI)
// ---------------------------------------------------------------------------

enum class FazePolozky { ZPRACOVAVA, HOTOVO, SPALENO }

/** Surovina právě ležící na některé stanici. */
data class Polozka(
    val uid: Int,
    val surovinaId: String,
    val krokIndex: Int,
    val progres: Float = 0f,
    val prepal: Float = 0f,
    val faze: FazePolozky = FazePolozky.ZPRACOVAVA
) {
    val surovina: Surovina get() = Katalog.surovina(surovinaId)
    val krok: Krok get() = surovina.kroky[krokIndex]
    val jePosledniKrok: Boolean get() = krokIndex == surovina.kroky.lastIndex
}

/** Jedno pracovní místo (prkénko, plotýnka nebo trouba). */
data class Misto(val stanice: Stanice, val poradi: Int, val polozka: Polozka? = null)

/** Hotová složka čekající na výdejním pultu. [cerstvost] 1 = horké, 0 = studené. */
data class NaVydeji(val uid: Int, val surovinaId: String, val cerstvost: Float = 1f) {
    val surovina: Surovina get() = Katalog.surovina(surovinaId)
}

data class Host(
    val uid: Int,
    val typ: TypHosta,
    val receptId: String,
    val trpelivost: Float,
    val maxTrpelivost: Float
) {
    val pomer: Float get() = (trpelivost / maxTrpelivost).coerceIn(0f, 1f)
}

enum class DuvodRezervy { SRDCE, CAS }

data class VysledekDne(
    val vyhra: Boolean,
    val hvezdy: Int,
    val trzba: Int,
    val dysko: Int,
    val obslouzeno: Int,
    val odeslo: Int,
    val celkem: Int,
    val hlaska: String
) {
    val celkemPenez: Int get() = trzba + dysko
}

/** Zvukové / haptické události, které si vyzvedne UI vrstva. */
enum class Udalost { KLIK, KRAJENI, HOTOVO, SPALENO, OBSLOUZENO, HOST_PRISEL, HOST_ODESEL, CHYBA, ZACHRANA, REZERVA, VYHRA, PROHRA }

data class StavDne(
    val den: Int,
    val mista: List<Misto>,
    val vydej: List<NaVydeji>,
    val kapacitaVydeje: Int,
    val hoste: List<Host>,
    val zbyvaPrijit: Int,
    val celkemHostu: Int,
    val cas: Float,
    val casCelkem: Float,
    val srdce: Int,
    val trzba: Int,
    val dysko: Int,
    val obslouzeno: Int,
    val odeslo: Int,
    val deky: Int,
    val rezervy: Int,
    val rezervaPouzita: Boolean,
    val cekaRezerva: DuvodRezervy?,
    val vysledek: VysledekDne?,
    val hlaska: String,
    val spiz: List<Surovina>,
    val cilDvou: Int,
    val cilTri: Int
)

// ---------------------------------------------------------------------------
// Herní engine – čistá logika jednoho dne, řízená voláním tick(dt)
// ---------------------------------------------------------------------------

class HerniEngine(
    private val konfig: DenKonfig,
    private val bonusy: Bonusy,
    deky: Int,
    rezervy: Int,
    private val random: Random = Random.Default
) {
    companion object {
        const val MAX_SRDCI = 3
        const val PRVNI_HOST_ZA = 1.5f
        const val PRIDAVEK_CASU_REZERVA = 45f
    }

    private var dalsiUid = 1
    private val mista = mutableListOf<Misto>()
    private val vydej = mutableListOf<NaVydeji>()
    private val hoste = mutableListOf<Host>()
    private val udalosti = mutableListOf<Udalost>()

    private var zbyvaPrijit = konfig.pocetHostu
    private var doDalsihoHosta = PRVNI_HOST_ZA
    private var cas = konfig.casDne
    private var srdce = MAX_SRDCI
    private var trzba = 0
    private var dysko = 0
    private var obslouzeno = 0
    private var odeslo = 0
    private var deky = deky
    private var rezervy = rezervy
    private var rezervaPouzita = false
    private var cekaRezerva: DuvodRezervy? = null
    private var vysledek: VysledekDne? = null
    private var hlaska = Hlasky.zacatekDne.random(random)

    private val spiz: List<Surovina> = run {
        val potrebne = konfig.recepty.flatMap { it.slozky }.toSet()
        Katalog.suroviny.filter { it.id in potrebne }
    }

    init {
        repeat(bonusy.mistPrkenko) { mista += Misto(Stanice.PRKENKO, it) }
        repeat(bonusy.mistPlotynky) { mista += Misto(Stanice.PLOTYNKA, it) }
        repeat(bonusy.mistTrouba) { mista += Misto(Stanice.TROUBA, it) }
    }

    val bezi: Boolean get() = vysledek == null && cekaRezerva == null

    fun stav(): StavDne = StavDne(
        den = konfig.den,
        mista = mista.toList(),
        vydej = vydej.toList(),
        kapacitaVydeje = bonusy.kapacitaVydeje,
        hoste = hoste.toList(),
        zbyvaPrijit = zbyvaPrijit,
        celkemHostu = konfig.pocetHostu,
        cas = cas,
        casCelkem = konfig.casDne,
        srdce = srdce,
        trzba = trzba,
        dysko = dysko,
        obslouzeno = obslouzeno,
        odeslo = odeslo,
        deky = deky,
        rezervy = rezervy,
        rezervaPouzita = rezervaPouzita,
        cekaRezerva = cekaRezerva,
        vysledek = vysledek,
        hlaska = hlaska,
        spiz = spiz,
        cilDvou = konfig.cilDvouHvezd,
        cilTri = konfig.cilTriHvezd
    )

    /** Vrátí a vyprázdní nasbírané události. */
    fun vyzvednoutUdalosti(): List<Udalost> {
        val kopie = udalosti.toList()
        udalosti.clear()
        return kopie
    }

    // ------------------------------------------------------------------ smyčka

    fun tick(dtVstup: Float) {
        if (!bezi) return
        val dt = dtVstup.coerceIn(0f, 0.1f)
        cas -= dt

        aktualizujStanice(dt)
        aktualizujVydej(dt)
        aktualizujHosty(dt)
        if (!bezi) return
        prichodHostu(dt)
        kontrolaKonce()
    }

    private fun aktualizujStanice(dt: Float) {
        for (i in mista.indices) {
            val misto = mista[i]
            val p = misto.polozka ?: continue
            if (misto.stanice == Stanice.PRKENKO) continue // krájí se klepáním
            val (nasobek, tolerance) = if (misto.stanice == Stanice.TROUBA)
                bonusy.nasobekPeceni to bonusy.tolerancePeceni
            else bonusy.nasobekVareni to bonusy.toleranceVareni
            when (p.faze) {
                FazePolozky.ZPRACOVAVA -> {
                    val novy = p.progres + dt / (p.surovina.casVareni * nasobek)
                    if (novy >= 1f) {
                        mista[i] = misto.copy(polozka = p.copy(progres = 1f, faze = FazePolozky.HOTOVO))
                        udalosti += Udalost.HOTOVO
                        if (bonusy.autoOhrivac && p.jePosledniKrok && vydej.size < bonusy.kapacitaVydeje) {
                            presunDal(i, tise = true)
                        }
                    } else {
                        mista[i] = misto.copy(polozka = p.copy(progres = novy))
                    }
                }
                FazePolozky.HOTOVO -> {
                    if (bonusy.autoOhrivac && p.jePosledniKrok && vydej.size < bonusy.kapacitaVydeje) {
                        presunDal(i, tise = true)
                        continue
                    }
                    val prepal = p.prepal + dt / tolerance
                    if (prepal >= 1f) {
                        mista[i] = misto.copy(polozka = p.copy(prepal = 1f, faze = FazePolozky.SPALENO))
                        udalosti += Udalost.SPALENO
                        hlaska = Hlasky.spaleno.random(random)
                    } else {
                        mista[i] = misto.copy(polozka = p.copy(prepal = prepal))
                    }
                }
                FazePolozky.SPALENO -> Unit
            }
        }
    }

    private fun aktualizujVydej(dt: Float) {
        for (i in vydej.indices) {
            val v = vydej[i]
            vydej[i] = v.copy(cerstvost = (v.cerstvost - dt / bonusy.casChladnuti).coerceAtLeast(0f))
        }
    }

    private fun aktualizujHosty(dt: Float) {
        val iter = hoste.listIterator()
        while (iter.hasNext()) {
            val h = iter.next()
            val t = h.trpelivost - dt
            if (t <= 0f) {
                iter.remove()
                srdce -= 1
                odeslo += 1
                udalosti += Udalost.HOST_ODESEL
                hlaska = Hlasky.hostOdesel.random(random)
            } else {
                iter.set(h.copy(trpelivost = t))
            }
        }
        if (srdce <= 0) {
            srdce = 0
            if (!rezervaPouzita && rezervy > 0) cekaRezerva = DuvodRezervy.SRDCE
            else ukonci(vyhra = false)
        }
    }

    private fun prichodHostu(dt: Float) {
        if (zbyvaPrijit <= 0 || hoste.size >= konfig.maxSoucasne) return
        doDalsihoHosta -= dt
        if (doDalsihoHosta > 0f) return
        val typ = Katalog.typyHostu.random(random)
        val recept = konfig.recepty.random(random)
        // Složitější jídla dostanou víc času (počet kroků zpracování).
        val kroky = recept.slozky.sumOf { Katalog.surovina(it).kroky.size }
        val max = (konfig.zakladniTrpelivost + kroky * 4f) * typ.trpelivostNasobek * bonusy.nasobekTrpelivosti
        hoste += Host(dalsiUid++, typ, recept.id, max, max)
        zbyvaPrijit -= 1
        doDalsihoHosta = konfig.intervalHostu * (0.8f + random.nextFloat() * 0.4f)
        udalosti += Udalost.HOST_PRISEL
    }

    private fun kontrolaKonce() {
        if (zbyvaPrijit == 0 && hoste.isEmpty()) {
            ukonci(vyhra = obslouzeno >= konfig.minObslouzeno)
            return
        }
        if (cas <= 0f) {
            cas = 0f
            if (!rezervaPouzita && rezervy > 0) cekaRezerva = DuvodRezervy.CAS
            else zavriPoCase()
        }
    }

    private fun zavriPoCase() {
        // Kdo nestihl být obsloužen, odchází – ale už to nestojí srdíčka.
        odeslo += hoste.size + zbyvaPrijit
        hoste.clear()
        zbyvaPrijit = 0
        ukonci(vyhra = srdce > 0 && obslouzeno >= konfig.minObslouzeno)
    }

    private fun ukonci(vyhra: Boolean) {
        if (vysledek != null) return
        cekaRezerva = null
        val celkem = trzba + dysko
        val hvezdy = when {
            !vyhra -> 0
            celkem >= konfig.cilTriHvezd && odeslo == 0 -> 3
            celkem >= konfig.cilDvouHvezd -> 2
            else -> 1
        }
        val text = if (vyhra) Hlasky.vyhra.random(random) else Hlasky.prohra.random(random)
        vysledek = VysledekDne(vyhra, hvezdy, trzba, dysko, obslouzeno, odeslo, konfig.pocetHostu, text)
        hlaska = text
        udalosti += if (vyhra) Udalost.VYHRA else Udalost.PROHRA
    }

    // ------------------------------------------------------------------ akce hráče

    /** Hráč vzal surovinu ze spíže. */
    fun vzitSurovinu(id: String) {
        if (!bezi) return
        val s = Katalog.surovina(id)
        val polozka = Polozka(dalsiUid++, id, 0)
        if (s.kroky.isEmpty()) {
            if (vydej.size >= bonusy.kapacitaVydeje) {
                chyba("Výdej je plný! Obsluž hosta nebo něco vyhoď.")
                return
            }
            vydej += NaVydeji(polozka.uid, id)
            udalosti += Udalost.KLIK
            return
        }
        val stanice = s.kroky.first().stanice
        val index = mista.indexOfFirst { it.stanice == stanice && it.polozka == null }
        if (index < 0) {
            val existuje = mista.any { it.stanice == stanice }
            chyba(if (existuje) "${stanice.nazev}: všechno obsazené!" else "Na tohle potřebuješ ${stanice.nazev.lowercase()}!")
            return
        }
        mista[index] = mista[index].copy(polozka = polozka)
        udalosti += Udalost.KLIK
    }

    /** Klepnutí na pracovní místo. */
    fun klepnoutNaMisto(index: Int) {
        if (!bezi) return
        val misto = mista.getOrNull(index) ?: return
        val p = misto.polozka ?: return
        when (p.faze) {
            FazePolozky.ZPRACOVAVA -> {
                if (misto.stanice == Stanice.PRKENKO) {
                    val novy = p.progres + bonusy.krajeniZaKlepnuti / p.surovina.obtiznostKrajeni
                    udalosti += Udalost.KRAJENI
                    if (novy >= 1f) {
                        mista[index] = misto.copy(polozka = p.copy(progres = 1f, faze = FazePolozky.HOTOVO))
                        presunDal(index, tise = true)
                    } else {
                        mista[index] = misto.copy(polozka = p.copy(progres = novy))
                    }
                } else {
                    hlaska = "Ještě to není hotové, chvilku strpení."
                }
            }
            FazePolozky.HOTOVO -> presunDal(index, tise = false)
            FazePolozky.SPALENO -> hlaska = "Spálené! Použij hasicí deku, nebo to vyhoď."
        }
    }

    /** Vyhodí obsah místa do koše. */
    fun vyhoditZMista(index: Int) {
        if (!bezi) return
        val misto = mista.getOrNull(index) ?: return
        if (misto.polozka == null) return
        mista[index] = misto.copy(polozka = null)
        udalosti += Udalost.KLIK
    }

    /** Hasicí deka – připálené jídlo je zase hotové a odpočet spálení začíná znovu. */
    fun zachranitHasiciDekou(index: Int) {
        if (!bezi) return
        val misto = mista.getOrNull(index) ?: return
        val p = misto.polozka ?: return
        if (p.faze != FazePolozky.SPALENO) return
        if (deky <= 0) {
            chyba("Nemáš hasicí deku – kup ji v obchodě.")
            return
        }
        deky -= 1
        mista[index] = misto.copy(polozka = p.copy(faze = FazePolozky.HOTOVO, prepal = 0f))
        hlaska = Hlasky.zachraneno
        udalosti += Udalost.ZACHRANA
    }

    fun vyhoditZVydeje(uid: Int) {
        if (!bezi) return
        if (vydej.removeAll { it.uid == uid }) udalosti += Udalost.KLIK
    }

    /** Pokus o obsloužení hosta tím, co leží na výdeji. */
    fun obslouzit(uidHosta: Int) {
        if (!bezi) return
        val host = hoste.firstOrNull { it.uid == uidHosta } ?: return
        val recept = Katalog.recept(host.receptId)
        val vybrane = vyberZVydeje(recept.slozky)
        if (vybrane == null) {
            val chybi = chybejiciSlozky(recept.slozky).joinToString(", ") { Katalog.surovina(it).nazev }
            chyba(Hlasky.chybi + chybi)
            return
        }
        vydej.removeAll { v -> vybrane.any { it.uid == v.uid } }
        hoste.remove(host)
        val cerstvost = vybrane.map { it.cerstvost }.average().toFloat()
        val tip = if (cerstvost < 0.15f) 0 else
            (recept.cena * 0.3f * host.pomer * cerstvost * bonusy.nasobekDyska).roundToInt()
        trzba += recept.cena
        dysko += tip
        obslouzeno += 1
        hlaska = if (cerstvost < 0.15f) Hlasky.studene.random(random)
        else "${Hlasky.obslouzeno.random(random)} (+${recept.cena} Kč${if (tip > 0) ", dýško $tip Kč" else ""})"
        udalosti += Udalost.OBSLOUZENO
        kontrolaKonce()
    }

    /** Lze hosta obsloužit hned teď? (pro zvýraznění v UI) */
    fun lzeObslouzit(host: Host): Boolean = vyberZVydeje(Katalog.recept(host.receptId).slozky) != null

    fun pouzitRezervu() {
        val duvod = cekaRezerva ?: return
        if (rezervy <= 0) { odmitnoutRezervu(); return }
        rezervy -= 1
        rezervaPouzita = true
        cekaRezerva = null
        when (duvod) {
            DuvodRezervy.SRDCE -> srdce = 2
            DuvodRezervy.CAS -> cas += PRIDAVEK_CASU_REZERVA
        }
        for (i in hoste.indices) hoste[i] = hoste[i].copy(trpelivost = hoste[i].maxTrpelivost)
        hlaska = Hlasky.rezerva
        udalosti += Udalost.REZERVA
    }

    fun odmitnoutRezervu() {
        val duvod = cekaRezerva ?: return
        cekaRezerva = null
        rezervaPouzita = true
        when (duvod) {
            DuvodRezervy.SRDCE -> ukonci(vyhra = false)
            DuvodRezervy.CAS -> zavriPoCase()
        }
    }

    /** Hráč to vzdal – den končí prohrou. */
    fun vzdat() {
        if (vysledek == null) ukonci(vyhra = false)
    }

    // ------------------------------------------------------------------ pomocné

    private fun presunDal(index: Int, tise: Boolean) {
        val misto = mista[index]
        val p = misto.polozka ?: return
        if (p.jePosledniKrok) {
            if (vydej.size >= bonusy.kapacitaVydeje) {
                if (!tise) chyba("Výdej je plný!")
                return
            }
            vydej += NaVydeji(p.uid, p.surovinaId)
            mista[index] = misto.copy(polozka = null)
            if (!tise) udalosti += Udalost.KLIK
            return
        }
        val dalsiKrok = p.surovina.kroky[p.krokIndex + 1]
        val cil = mista.indexOfFirst { it.stanice == dalsiKrok.stanice && it.polozka == null }
        if (cil < 0) {
            if (!tise) chyba("${dalsiKrok.stanice.nazev}: není volné místo.")
            else hlaska = "${p.surovina.nazev} čeká – ${dalsiKrok.stanice.nazev.lowercase()} je obsazená."
            return
        }
        mista[cil] = mista[cil].copy(polozka = Polozka(p.uid, p.surovinaId, p.krokIndex + 1))
        mista[index] = misto.copy(polozka = null)
        if (!tise) udalosti += Udalost.KLIK
    }

    /** Vybere z výdeje nejčerstvější kusy pro dané složky, nebo null, když něco chybí. */
    private fun vyberZVydeje(slozky: List<String>): List<NaVydeji>? {
        val dostupne = vydej.sortedByDescending { it.cerstvost }.toMutableList()
        val vybrane = mutableListOf<NaVydeji>()
        for (s in slozky) {
            val kus = dostupne.firstOrNull { it.surovinaId == s } ?: return null
            dostupne.remove(kus)
            vybrane += kus
        }
        return vybrane
    }

    private fun chybejiciSlozky(slozky: List<String>): List<String> {
        val dostupne = vydej.map { it.surovinaId }.toMutableList()
        val chybi = mutableListOf<String>()
        for (s in slozky) if (!dostupne.remove(s)) chybi += s
        return chybi
    }

    private fun chyba(text: String) {
        hlaska = text
        udalosti += Udalost.CHYBA
    }
}
