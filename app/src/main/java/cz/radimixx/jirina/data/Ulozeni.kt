package cz.radimixx.jirina.data

import org.json.JSONObject

/**
 * Trvalý postup hráče. Ukládá se jako JSON do DataStore,
 * stejný JSON slouží i pro ruční zálohu (export / import).
 */
data class PostupHrace(
    val penize: Int = 150,
    val dokoncenoDnu: Int = 0,
    val hvezdy: Map<Int, Int> = emptyMap(),
    val urovne: Map<String, Int> = emptyMap(),
    val deky: Int = 1,
    val rezervy: Int = 1,
    val zvuk: Boolean = true,
    val vibrace: Boolean = true,
    val obslouzenoCelkem: Int = 0,
    val vydelanoCelkem: Int = 0
) {
    val bonusy: Bonusy get() = Bonusy.z(urovne)
    val dalsiDen: Int get() = dokoncenoDnu + 1
    fun uroven(id: String): Int = urovne[id] ?: 0
    val hvezdCelkem: Int get() = hvezdy.values.sum()

    /** Recepty dostupné pro daný den (odemčené dnem a se splněnými zónami). */
    fun receptyProDen(den: Int): List<Recept> =
        Katalog.recepty.filter { it.odDne <= den && (!it.potrebujeTroubu || bonusy.mistTrouba > 0) }

    /** Recepty odemčené postupem (bez ohledu na troubu) – pro kuchařku. */
    fun jeReceptOdemcen(r: Recept): Boolean = r.odDne <= dalsiDen

    fun doJson(): String {
        val o = JSONObject()
        o.put("verze", VERZE)
        o.put("penize", penize)
        o.put("dokoncenoDnu", dokoncenoDnu)
        val h = JSONObject()
        hvezdy.forEach { (den, pocet) -> h.put(den.toString(), pocet) }
        o.put("hvezdy", h)
        val u = JSONObject()
        urovne.forEach { (id, lvl) -> u.put(id, lvl) }
        o.put("urovne", u)
        o.put("deky", deky)
        o.put("rezervy", rezervy)
        o.put("zvuk", zvuk)
        o.put("vibrace", vibrace)
        o.put("obslouzenoCelkem", obslouzenoCelkem)
        o.put("vydelanoCelkem", vydelanoCelkem)
        return o.toString(2)
    }

    companion object {
        const val VERZE = 1

        /** Načte postup z JSON; při chybě vyhodí výjimku (import ji zobrazí hráči). */
        fun zJson(text: String): PostupHrace {
            val o = JSONObject(text.trim())
            require(o.has("penize") && o.has("dokoncenoDnu")) { "Soubor není záloha Vaření u Jiřiny." }
            val hvezdy = mutableMapOf<Int, Int>()
            o.optJSONObject("hvezdy")?.let { h ->
                h.keys().forEach { k -> k.toIntOrNull()?.let { den -> hvezdy[den] = h.optInt(k).coerceIn(0, 3) } }
            }
            val urovne = mutableMapOf<String, Int>()
            o.optJSONObject("urovne")?.let { u ->
                u.keys().forEach { k ->
                    val def = Obchod.vylepseni.firstOrNull { it.id == k }
                    if (def != null) urovne[k] = u.optInt(k).coerceIn(0, def.maxUroven)
                }
            }
            return PostupHrace(
                penize = o.optInt("penize", 0).coerceAtLeast(0),
                dokoncenoDnu = o.optInt("dokoncenoDnu", 0).coerceAtLeast(0),
                hvezdy = hvezdy,
                urovne = urovne,
                deky = o.optInt("deky", 0).coerceAtLeast(0),
                rezervy = o.optInt("rezervy", 0).coerceAtLeast(0),
                zvuk = o.optBoolean("zvuk", true),
                vibrace = o.optBoolean("vibrace", true),
                obslouzenoCelkem = o.optInt("obslouzenoCelkem", 0),
                vydelanoCelkem = o.optInt("vydelanoCelkem", 0)
            )
        }
    }
}

/** Výsledek koupě v obchodě. */
sealed class VysledekNakupu {
    data class Ok(val postup: PostupHrace) : VysledekNakupu()
    data class Chyba(val zprava: String) : VysledekNakupu()
}

/** Čistá logika obchodu nad postupem. */
object Pokladna {
    fun koupitVylepseni(p: PostupHrace, id: String): VysledekNakupu {
        val v = Obchod.vylepseni(id)
        val lvl = p.uroven(id)
        if (lvl >= v.maxUroven) return VysledekNakupu.Chyba("Už je na maximu.")
        val cena = v.ceny[lvl]
        if (p.penize < cena) return VysledekNakupu.Chyba("Chybí ${cena - p.penize} Kč.")
        return VysledekNakupu.Ok(p.copy(penize = p.penize - cena, urovne = p.urovne + (id to lvl + 1)))
    }

    fun koupitSpotrebni(p: PostupHrace, id: String): VysledekNakupu {
        val s = Obchod.spotrebni.first { it.id == id }
        if (p.penize < s.cena) return VysledekNakupu.Chyba("Chybí ${s.cena - p.penize} Kč.")
        val nove = p.copy(penize = p.penize - s.cena)
        return VysledekNakupu.Ok(
            when (id) {
                Obchod.DEKA -> nove.copy(deky = nove.deky + 1)
                else -> nove.copy(rezervy = nove.rezervy + 1)
            }
        )
    }
}
