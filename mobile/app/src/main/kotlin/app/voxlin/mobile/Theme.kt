package app.voxlin.mobile

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.ui.unit.dp
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.graphics.RectangleShape
import androidx.compose.ui.graphics.drawscope.Stroke

/**
 * The desktop launcher's "Voxlin" theme, carried over to Android (values from launcher/src/renderer/voxlin.css):
 * near-black violet background, square corners (--r: 0), accent-coloured 1px borders at 38% and a soft accent glow,
 * default accent #a855f7, slowly drifting cube outlines in the background (the desktop VoxFX background).
 */
object Vox {
    val Bg = Color(0xFF040208)
    val Card = Color(0xFF0A0612)
    val Card2 = Color(0xFF1E1232)
    val Tx = Color(0xFFECE6FF)
    val Mu = Color(0xFFA094C0)
    val DefaultAccent = Color(0xFFA855F7)
    /** Same accent choices idea as the desktop settings: violet (default), green, blue, red, amber. */
    val Accents = listOf(Color(0xFFA855F7), Color(0xFF4ADE80), Color(0xFF38BDF8), Color(0xFFF87171), Color(0xFFFBBF24))
}

val LocalAccent = staticCompositionLocalOf { Vox.DefaultAccent }

@Composable
fun VoxTheme(accent: Color, content: @Composable () -> Unit) {
    val scheme = darkColorScheme(
        primary = accent, onPrimary = Color(0xFF0A0412),
        secondary = accent, onSecondary = Color(0xFF0A0412),
        background = Vox.Bg, onBackground = Vox.Tx,
        surface = Vox.Card, onSurface = Vox.Tx,
        surfaceVariant = Vox.Card2, onSurfaceVariant = Vox.Mu,
        outline = accent.copy(alpha = 0.38f)
    )
    val sq = RoundedCornerShape(0.dp)
    val square = Shapes(sq, sq, sq, sq, sq)
    CompositionLocalProvider(LocalAccent provides accent) {
        MaterialTheme(colorScheme = scheme, shapes = square) {
            Box(Modifier.fillMaxSize().background(Vox.Bg)) {
                VoxBackdrop()
                content()
            }
        }
    }
}

/** Card with the desktop look: dark glass, thin accent border, accent glow. */
@Composable
fun VoxCard(modifier: Modifier = Modifier, content: @Composable ColumnScope.() -> Unit) {
    val ac = LocalAccent.current
    Card(
        modifier = modifier.shadow(10.dp, RectangleShape, ambientColor = ac, spotColor = ac),
        shape = RectangleShape,
        colors = CardDefaults.cardColors(containerColor = Vox.Card, contentColor = Vox.Tx),
        border = BorderStroke(1.dp, ac.copy(alpha = 0.38f)),
        content = content
    )
}

/** Drifting cube outlines behind everything (kept faint and cheap: 7 hexagons, one animated float). */
@Composable
fun VoxBackdrop() {
    val ac = LocalAccent.current
    val t by rememberInfiniteTransition(label = "bg").animateFloat(0f, 1f, infiniteRepeatable(tween(70000, easing = LinearEasing), RepeatMode.Restart), label = "t")
    Canvas(Modifier.fillMaxSize()) {
        val seeds = listOf(0.12f to 0.2f, 0.82f to 0.1f, 0.5f to 0.45f, 0.2f to 0.72f, 0.9f to 0.65f, 0.62f to 0.9f, 0.36f to 0.05f)
        seeds.forEachIndexed { i, (sx, sy) ->
            val s = size.minDimension * (0.07f + 0.03f * (i % 3))
            val cx = size.width * sx
            val span = size.height + 2 * s
            val cy = ((size.height * sy + t * span * (1 + i % 2)) % span) - s
            val p = Path()
            for (k in 0 until 6) {
                val a = Math.toRadians(60.0 * k - 30.0)
                val x = cx + (s * Math.cos(a)).toFloat(); val y = cy + (s * Math.sin(a)).toFloat()
                if (k == 0) p.moveTo(x, y) else p.lineTo(x, y)
            }
            p.close()
            drawPath(p, ac.copy(alpha = 0.10f), style = Stroke(1.5f))
            for (k in 0 until 3) {                                   // the three inner edges of a cube seen from the corner
                val a = Math.toRadians(90.0 + 120.0 * k)
                drawLine(ac.copy(alpha = 0.07f), androidx.compose.ui.geometry.Offset(cx, cy), androidx.compose.ui.geometry.Offset(cx + (s * Math.cos(a)).toFloat(), cy + (s * Math.sin(a)).toFloat()), 1.2f)
            }
        }
    }
}
