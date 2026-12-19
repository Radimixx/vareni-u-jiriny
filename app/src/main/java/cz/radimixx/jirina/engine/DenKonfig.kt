package cz.radimixx.jirina.engine

import cz.radimixx.jirina.data.Recept
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/** Parametry jednoho herního dne (kola). Obtížnost roste se dnem. */
data class DenKonfig(
    val den: Int,
    val pocetHostu: Int,
    val intervalHostu: Float,
    val zakladniTrpelivost: Float,
    val casDne: Float,
    val maxSoucasne: Int,
    val recepty: List<Recept>,
    val cilDvouHvezd: Int,
    val cilTriHvezd: Int,
    val minObslouzeno: Int
) {
    companion object {
        fun pro(den: Int, recepty: List<Recept>): DenKonfig {
            require(recepty.isNotEmpty()) { "Den $den nemá žádné recepty." }
            val pocet = min(4 + den, 14)
            val prumernaCena = recepty.map { it.cena }.average()
            val zaklad = pocet * prumernaCena
            return DenKonfig(
                den = den,
                pocetHostu = pocet,
                intervalHostu = max(5f, 11f - den * 0.5f),
                zakladniTrpelivost = max(40f, 72f - den * 2.5f),
                casDne = 70f + pocet * 15f,
                maxSoucasne = if (den < 3) 3 else 4,
                recepty = recepty,
                cilDvouHvezd = (zaklad * 0.85).roundToInt(),
                cilTriHvezd = (zaklad * 1.1).roundToInt(),
                minObslouzeno = (pocet + 1) / 2
            )
        }
    }
}
