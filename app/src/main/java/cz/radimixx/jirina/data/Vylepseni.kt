package cz.radimixx.jirina.data

/** Sekce obchodu. */
enum class SekceObchodu(val nazev: String) {
    KUCHYNE("Vylepšení kuchyně"),
    ZONY("Kuchyňské zóny"),
    JIDELNA("Jídelna"),
    ZACHRANA("Záchrana")
}

/** Trvalé vylepšení s úrovněmi. [ceny] má délku = max úroveň. */
data class Vylepseni(
    val id: String,
    val nazev: String,
    val emoji: String,
    val popis: String,
    val sekce: SekceObchodu,
    val ceny: List<Int>,
    val popisUrovni: List<String>
) {
    val maxUroven: Int get() = ceny.size
}

/** Spotřební předmět (kupuje se po kusech). */
data class Spotrebni(
    val id: String,
    val nazev: String,
    val emoji: String,
    val popis: String,
    val cena: Int
)

object Obchod {
    const val PLOTYNKY = "plotynky"
    const val TROUBA_RYCHLOST = "trouba_rychlost"
    const val NOZE = "noze"
    const val PRKENKO = "prkenko"
    const val DALSI_PLOTYNKA = "dalsi_plotynka"
    const val TROUBA = "trouba"
    const val LAMPA = "lampa"
    const val OHRIVAC = "ohrivac"
    const val DEKORACE = "dekorace"
    const val PULT = "pult"

    const val DEKA = "deka"
    const val REZERVA = "rezerva"

    val vylepseni: List<Vylepseni> = listOf(
        Vylepseni(PLOTYNKY, "Rychlejší plotýnky", "🍳",
            "Kratší vaření a delší čas, než se jídlo připálí.", SekceObchodu.KUCHYNE,
            listOf(300, 750, 1600), listOf("-15 % času", "-30 % času", "-45 % času, indukce")),
        Vylepseni(TROUBA_RYCHLOST, "Horkovzdušná trouba", "♨️",
            "Rychlejší pečení a větší tolerance proti spálení.", SekceObchodu.KUCHYNE,
            listOf(450, 1000, 2000), listOf("-15 % času", "-30 % času", "-45 % času")),
        Vylepseni(NOZE, "Ostřejší nože", "🔪",
            "Každé klepnutí na prkénku nakrájí víc.", SekceObchodu.KUCHYNE,
            listOf(250, 600, 1300), listOf("Ocelový nůž", "Japonský nůž", "Mistrovská sada")),
        Vylepseni(PRKENKO, "Velké dubové prkénko", "🥢",
            "Druhé místo na krájení.", SekceObchodu.KUCHYNE,
            listOf(500), listOf("2 místa na krájení")),
        Vylepseni(DALSI_PLOTYNKA, "Další plotýnka", "🔥",
            "Víc hrnců najednou.", SekceObchodu.ZONY,
            listOf(450, 1100), listOf("3 plotýnky", "4 plotýnky")),
        Vylepseni(TROUBA, "Trouba", "🥧",
            "Odemkne pečení – svíčková, avokádový toast.", SekceObchodu.ZONY,
            listOf(600, 1400), listOf("1 trouba", "2 trouby")),
        Vylepseni(PULT, "Větší výdejní pult", "🧺",
            "Na výdej se vejde víc hotových složek.", SekceObchodu.ZONY,
            listOf(350, 800), listOf("8 míst", "10 míst")),
        Vylepseni(LAMPA, "Výdejní lampa", "💡",
            "Hotové jídlo na výdeji chladne pomaleji.", SekceObchodu.ZONY,
            listOf(300, 700, 1500), listOf("+50 % tepla", "+100 % tepla", "Jídlo skoro nechladne")),
        Vylepseni(OHRIVAC, "Automatický ohřívač", "🤖",
            "Hotové jídlo z plotýnky a trouby samo přejde na výdej – nic se nepřipálí, když je místo.",
            SekceObchodu.ZONY, listOf(900), listOf("Automatický přesun")),
        Vylepseni(DEKORACE, "Dekorace jídelny", "🌼",
            "Ubrusy, kytky a obrázky. Hosté vydrží déle a dávají větší dýško.", SekceObchodu.JIDELNA,
            listOf(400, 900, 1800), listOf("Kostkované ubrusy", "Kytky a krajky", "Kachlová kamna"))
    )

    val spotrebni: List<Spotrebni> = listOf(
        Spotrebni(DEKA, "Hasicí deka", "🧯",
            "Okamžitě zachrání připálené jídlo, místo aby šlo do koše.", 120),
        Spotrebni(REZERVA, "Jiřinina rezerva", "💪",
            "Jednou za den zachrání kolo – při ztrátě všech srdíček nebo když dojde čas.", 250)
    )

    fun vylepseni(id: String): Vylepseni = vylepseni.first { it.id == id }
}

/**
 * Konkrétní herní bonusy spočítané z úrovní vylepšení.
 * Engine dostává jen tento objekt – nemusí znát obchod.
 */
data class Bonusy(
    val nasobekVareni: Float = 1f,
    val toleranceVareni: Float = 4f,
    val nasobekPeceni: Float = 1f,
    val tolerancePeceni: Float = 5f,
    val krajeniZaKlepnuti: Float = 0.2f,
    val mistPrkenko: Int = 1,
    val mistPlotynky: Int = 2,
    val mistTrouba: Int = 0,
    val kapacitaVydeje: Int = 6,
    val casChladnuti: Float = 25f,
    val autoOhrivac: Boolean = false,
    val nasobekTrpelivosti: Float = 1f,
    val nasobekDyska: Float = 1f
) {
    companion object {
        fun z(urovne: Map<String, Int>): Bonusy {
            fun u(id: String) = urovne[id] ?: 0
            val plot = u(Obchod.PLOTYNKY)
            val trou = u(Obchod.TROUBA_RYCHLOST)
            val lampa = u(Obchod.LAMPA)
            val dek = u(Obchod.DEKORACE)
            return Bonusy(
                nasobekVareni = 1f - 0.15f * plot,
                toleranceVareni = 4f + 1.5f * plot,
                nasobekPeceni = 1f - 0.15f * trou,
                tolerancePeceni = 5f + 1.5f * trou,
                krajeniZaKlepnuti = listOf(0.2f, 0.28f, 0.36f, 0.5f)[u(Obchod.NOZE).coerceIn(0, 3)],
                mistPrkenko = 1 + u(Obchod.PRKENKO),
                mistPlotynky = 2 + u(Obchod.DALSI_PLOTYNKA),
                mistTrouba = u(Obchod.TROUBA),
                kapacitaVydeje = 6 + 2 * u(Obchod.PULT),
                casChladnuti = when (lampa) { 0 -> 25f; 1 -> 37f; 2 -> 50f; else -> 200f },
                autoOhrivac = u(Obchod.OHRIVAC) > 0,
                nasobekTrpelivosti = 1f + 0.15f * dek,
                nasobekDyska = 1f + 0.2f * dek
            )
        }
    }
}
