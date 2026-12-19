package cz.radimixx.jirina

import cz.radimixx.jirina.data.Bonusy
import cz.radimixx.jirina.data.Katalog
import cz.radimixx.jirina.data.Obchod
import cz.radimixx.jirina.data.Pokladna
import cz.radimixx.jirina.data.PostupHrace
import cz.radimixx.jirina.data.Stanice
import cz.radimixx.jirina.data.VysledekNakupu
import cz.radimixx.jirina.engine.DenKonfig
import cz.radimixx.jirina.engine.DuvodRezervy
import cz.radimixx.jirina.engine.FazePolozky
import cz.radimixx.jirina.engine.HerniEngine
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.random.Random

class HerniEngineTest {

    private fun engine(
        recepty: List<String> = listOf("chlebicek"),
        bonusy: Bonusy = Bonusy(),
        deky: Int = 1,
        rezervy: Int = 1
    ): HerniEngine {
        val konfig = DenKonfig.pro(1, recepty.map { Katalog.recept(it) })
        return HerniEngine(konfig, bonusy, deky, rezervy, Random(42))
    }

    private fun HerniEngine.cekej(sekund: Float) {
        var t = 0f
        while (t < sekund) { tick(0.05f); t += 0.05f }
    }

    @Test
    fun chlebicekLzeUvaritAObslouzit() {
        val e = engine()
        e.cekej(2f) // přijde první host
        val host = e.stav().hoste.first()
        e.vzitSurovinu("chleb")
        e.vzitSurovinu("sunka")
        e.vzitSurovinu("vejce")
        // krájení šunky klepáním
        val prkenko = e.stav().mista.indexOfFirst { it.stanice == Stanice.PRKENKO }
        repeat(10) { e.klepnoutNaMisto(prkenko) }
        // vejce se uvaří, pak ho přesuneme na výdej
        e.cekej(5.5f)
        val plotynka = e.stav().mista.indexOfFirst { it.polozka?.surovinaId == "vejce" }
        assertEquals(FazePolozky.HOTOVO, e.stav().mista[plotynka].polozka?.faze)
        e.klepnoutNaMisto(plotynka)
        assertEquals(3, e.stav().vydej.size)
        e.obslouzit(host.uid)
        val s = e.stav()
        assertEquals(1, s.obslouzeno)
        assertEquals(59, s.trzba)
        assertTrue(s.dysko > 0)
        assertTrue(s.vydej.isEmpty())
    }

    @Test
    fun jidloSePripaliAHasiciDekaHoZachrani() {
        val e = engine()
        e.vzitSurovinu("vejce")
        e.cekej(5f + 4.5f)
        val i = e.stav().mista.indexOfFirst { it.polozka != null }
        assertEquals(FazePolozky.SPALENO, e.stav().mista[i].polozka?.faze)
        e.zachranitHasiciDekou(i)
        assertEquals(FazePolozky.HOTOVO, e.stav().mista[i].polozka?.faze)
        assertEquals(0, e.stav().deky)
    }

    @Test
    fun automatickyOhrivacPresuneHotoveNaVydej() {
        val e = engine(bonusy = Bonusy(autoOhrivac = true))
        e.vzitSurovinu("vejce")
        e.cekej(6f)
        assertEquals(1, e.stav().vydej.size)
        assertTrue(e.stav().mista.all { it.polozka == null })
    }

    @Test
    fun rezervaZachraniDenPoZtrateSrdicek() {
        val e = engine()
        // nikoho neobsluhujeme – hosté odcházejí
        var bezpecnost = 0
        while (e.stav().cekaRezerva == null && e.stav().vysledek == null && bezpecnost < 100_000) {
            e.tick(0.1f); bezpecnost++
        }
        val s = e.stav()
        assertNull(s.vysledek)
        assertNotNull(s.cekaRezerva)
        e.pouzitRezervu()
        assertTrue(e.stav().srdce > 0 || e.stav().cekaRezerva == null)
        assertEquals(0, e.stav().rezervy)
    }

    @Test
    fun bezRezervyDenKonciProhrou() {
        val e = engine(rezervy = 0)
        var bezpecnost = 0
        while (e.stav().vysledek == null && bezpecnost < 100_000) { e.tick(0.1f); bezpecnost++ }
        val v = e.stav().vysledek
        assertNotNull(v)
        assertEquals(false, v!!.vyhra)
        assertEquals(0, v.hvezdy)
    }

    @Test
    fun rezervaPriVyprseniCasuPridaCas() {
        val e = engine()
        // simulujeme konec času s hosty, kteří mají obrovskou trpělivost
        val e2 = HerniEngine(
            DenKonfig.pro(1, listOf(Katalog.recept("chlebicek"))).copy(casDne = 3f),
            Bonusy(nasobekTrpelivosti = 100f), 0, 1, Random(1)
        )
        e2.cekej(3.2f)
        assertEquals(DuvodRezervy.CAS, e2.stav().cekaRezerva)
        e2.pouzitRezervu()
        assertTrue(e2.stav().cas > 40f)
        assertNull(e.stav().vysledek)
    }

    @Test
    fun obchodAUlozeniDoJson() {
        val p = PostupHrace(penize = 1000)
        val r = Pokladna.koupitVylepseni(p, Obchod.TROUBA)
        assertTrue(r is VysledekNakupu.Ok)
        val p2 = (r as VysledekNakupu.Ok).postup
        assertEquals(400, p2.penize)
        assertEquals(1, p2.bonusy.mistTrouba)
        val zpet = PostupHrace.zJson(p2.copy(hvezdy = mapOf(1 to 3)).doJson())
        assertEquals(400, zpet.penize)
        assertEquals(1, zpet.uroven(Obchod.TROUBA))
        assertEquals(3, zpet.hvezdy[1])
    }

    @Test
    fun receptySTroubouJenSTroubou() {
        val bez = PostupHrace(dokoncenoDnu = 10)
        assertTrue(bez.receptyProDen(10).none { it.potrebujeTroubu })
        val s = bez.copy(urovne = mapOf(Obchod.TROUBA to 1))
        assertTrue(s.receptyProDen(10).any { it.id == "svickova" })
    }
}
