package cz.radimixx.jirina.data

/**
 * Katalog hry – suroviny, recepty, stanice, hosté a hlášky Jiřiny.
 * Vše je čistý Kotlin bez závislosti na Androidu, aby šlo testovat.
 */

/** Krok zpracování suroviny. Každý krok patří k jedné kuchyňské stanici. */
enum class Krok(val stanice: Stanice, val popis: String) {
    KRAJET(Stanice.PRKENKO, "nakrájet"),
    VARIT(Stanice.PLOTYNKA, "uvařit / osmažit"),
    PECT(Stanice.TROUBA, "upéct")
}

/** Kuchyňské stanice. */
enum class Stanice(val nazev: String, val emoji: String) {
    PRKENKO("Prkénko", "🔪"),
    PLOTYNKA("Plotýnka", "🍳"),
    TROUBA("Trouba", "♨️")
}

/**
 * Surovina ve spíži. [kroky] je pořadí zpracování; prázdný seznam = jde rovnou na výdej.
 * [casVareni] je základní čas (s) pro vaření/pečení, [obtiznostKrajeni] kolik klepnutí zhruba potřebuje prkénko.
 */
data class Surovina(
    val id: String,
    val nazev: String,
    val emoji: String,
    val kroky: List<Krok>,
    val casVareni: Float = 6f,
    val obtiznostKrajeni: Float = 1f
)

/** Recept = jídlo, které si host objedná. */
data class Recept(
    val id: String,
    val nazev: String,
    val emoji: String,
    val slozky: List<String>,
    val cena: Int,
    val odDne: Int,
    val popis: String
) {
    val potrebujeTroubu: Boolean
        get() = slozky.any { id -> Katalog.surovina(id).kroky.contains(Krok.PECT) }
}

data class TypHosta(val jmeno: String, val emoji: String, val trpelivostNasobek: Float = 1f)

object Katalog {

    val suroviny: List<Surovina> = listOf(
        Surovina("chleb", "Chléb", "🍞", emptyList()),
        Surovina("vejce", "Vejce", "🥚", listOf(Krok.VARIT), casVareni = 5f),
        Surovina("sunka", "Šunka", "🥓", listOf(Krok.KRAJET), obtiznostKrajeni = 0.8f),
        Surovina("okurka", "Okurka", "🥒", listOf(Krok.KRAJET), obtiznostKrajeni = 0.8f),
        Surovina("cibule", "Cibule", "🧅", listOf(Krok.KRAJET), obtiznostKrajeni = 1f),
        Surovina("burt", "Buřt", "🌭", listOf(Krok.KRAJET), obtiznostKrajeni = 0.9f),
        Surovina("brambory", "Brambory na salát", "🥔", listOf(Krok.VARIT, Krok.KRAJET), casVareni = 7f, obtiznostKrajeni = 1.2f),
        Surovina("rizek", "Vepřový řízek", "🍖", listOf(Krok.KRAJET, Krok.VARIT), casVareni = 7f, obtiznostKrajeni = 1.1f),
        Surovina("omacka", "Svíčková omáčka", "🥕", listOf(Krok.KRAJET, Krok.VARIT), casVareni = 8f, obtiznostKrajeni = 1.2f),
        Surovina("hovezi", "Hovězí pečeně", "🥩", listOf(Krok.PECT), casVareni = 10f),
        Surovina("knedlik", "Knedlík", "🥟", listOf(Krok.VARIT), casVareni = 6f),
        Surovina("houby", "Houby", "🍄", listOf(Krok.KRAJET, Krok.VARIT), casVareni = 6f, obtiznostKrajeni = 0.9f),
        Surovina("smetana", "Smetana", "🥛", emptyList()),
        Surovina("jahody", "Jahody", "🍓", listOf(Krok.KRAJET), obtiznostKrajeni = 0.7f),
        Surovina("tvaroh", "Tvaroh", "🧀", emptyList()),
        Surovina("toast", "Toastový chléb", "🥖", listOf(Krok.PECT), casVareni = 6f),
        Surovina("avokado", "Avokádo", "🥑", listOf(Krok.KRAJET), obtiznostKrajeni = 0.9f),
        Surovina("kure", "Kuřecí prsa", "🍗", listOf(Krok.KRAJET, Krok.VARIT), casVareni = 7f, obtiznostKrajeni = 1f),
        Surovina("ryze", "Rýže", "🍚", listOf(Krok.VARIT), casVareni = 8f)
    )

    val recepty: List<Recept> = listOf(
        Recept("chlebicek", "Chlebíček", "🥪", listOf("chleb", "sunka", "vejce"), 59, 1,
            "Rychlovka z výlohy – chléb, šunka a vajíčko natvrdo."),
        Recept("utopenec", "Utopenec", "🌭", listOf("burt", "cibule", "chleb"), 69, 1,
            "Nakládaný buřt s cibulí a kusem chleba k pivu."),
        Recept("kulajda", "Kulajda", "🥣", listOf("houby", "smetana", "vejce"), 119, 2,
            "Jihočeská polévka s houbami, smetanou a ztraceným vejcem."),
        Recept("rizek", "Řízek s bramborovým salátem", "🍽️", listOf("rizek", "brambory", "okurka"), 189, 3,
            "Nedělní klasika – smažený řízek, salát s okurkou."),
        Recept("ovocne", "Ovocné knedlíky", "🍡", listOf("knedlik", "jahody", "tvaroh"), 139, 4,
            "Jahodové knedlíky sypané tvarohem."),
        Recept("svickova", "Svíčková na smetaně", "🍛", listOf("hovezi", "omacka", "knedlik"), 229, 5,
            "Královna české kuchyně. Potřebuje troubu!"),
        Recept("toast", "Avokádový toast", "🥑", listOf("toast", "avokado", "vejce"), 149, 6,
            "Moderní snídaně pro mladé z města. Potřebuje troubu."),
        Recept("bowl", "Kuřecí bowl", "🥗", listOf("kure", "ryze", "avokado"), 179, 7,
            "Zdravá miska – kuře, rýže a avokádo.")
    )

    val typyHostu: List<TypHosta> = listOf(
        TypHosta("Pan Novák", "👨"),
        TypHosta("Paní Dvořáková", "👩"),
        TypHosta("Děda Franta", "👴", 1.15f),
        TypHosta("Babička Marie", "👵", 1.2f),
        TypHosta("Student Kuba", "🧑", 0.9f),
        TypHosta("Hasič Pepa", "👨‍🚒", 0.85f),
        TypHosta("Paní učitelka", "👩‍🏫"),
        TypHosta("Turista Hans", "🧔", 1.05f),
        TypHosta("Stavbyvedoucí Lojza", "👷", 0.85f),
        TypHosta("Slečna Týna", "👱‍♀️", 0.95f)
    )

    private val surovinyMapa = suroviny.associateBy { it.id }
    private val receptyMapa = recepty.associateBy { it.id }

    fun surovina(id: String): Surovina = surovinyMapa[id] ?: error("Neznámá surovina $id")
    fun recept(id: String): Recept = receptyMapa[id] ?: error("Neznámý recept $id")
}

/** Hlášky Jiřiny podle situace. */
object Hlasky {
    val zacatekDne = listOf(
        "Tak jdeme na to, zlatíčko! Plotny jsou rozpálený.",
        "Zástěru na sebe a hurá do práce!",
        "Dneska to bude fofr, cítím to v kostech.",
        "Hosté už klepou na dveře, šup šup!"
    )
    val obslouzeno = listOf(
        "Ať vám chutná!", "Dobrou chuť přeju!", "To je paráda, jen se zapráší!",
        "Pochutnejte si, je to jak od babičky.", "Hotovo a ještě teplý!"
    )
    val spaleno = listOf(
        "Jéžiš, to se nám připálilo!", "Cítíš to? To je spálenina, zlato!",
        "Jejda, spálený na uhel!"
    )
    val hostOdesel = listOf(
        "No, ten odešel jak spráskanej pes…", "Tak ten už k nám nepřijde.",
        "Čekat nechtěl, škoda ho."
    )
    val studene = listOf("Brr, to už bylo studený.", "Příště dřív, ať to nevychladne!")
    val chybi = "Ještě chybí: "
    val zachraneno = "Hasicí deku sem! …Uf, zachráněno."
    val rezerva = "Jiřinina rezerva! Na chvilku zavřu oči a… máme to pod kontrolou."
    val vyhra = listOf("Šikula! Den jak z partesu.", "Takovou kuchařku bych brala hned!")
    val prohra = listOf("Nevadí, zítra to dáme líp.", "Hlavu vzhůru, i svíčková se někdy nepovede.")
}
