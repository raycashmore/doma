package com.doma.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.doma.tokens.DomaColorPair
import com.doma.tokens.DomaColors
import com.doma.widget.R

/** This colour for the phone's current light or dark mode. */
val DomaColorPair.current: Color
    @Composable get() = Color(if (isSystemInDarkTheme()) dark else light)

private val DmSans = FontFamily(
    Font(R.font.dm_sans_regular, FontWeight.Normal),
    Font(R.font.dm_sans_semibold, FontWeight.SemiBold),
    Font(R.font.dm_sans_bold, FontWeight.Bold),
)
private val Merriweather = FontFamily(Font(R.font.merriweather_bold, FontWeight.Bold))

private fun sans(size: Int, lineHeight: Int, weight: FontWeight = FontWeight.Normal) =
    TextStyle(fontFamily = DmSans, fontWeight = weight, fontSize = size.sp, lineHeight = lineHeight.sp)

private fun serif(size: Int, lineHeight: Int) =
    TextStyle(fontFamily = Merriweather, fontWeight = FontWeight.Bold, fontSize = size.sp, lineHeight = lineHeight.sp)

private val DomaTypography = Typography(
    displaySmall = serif(26, 34),
    // The date picker's chosen date.
    headlineLarge = serif(28, 36),
    headlineMedium = serif(34, 42),
    headlineSmall = serif(24, 32),
    titleLarge = serif(17, 24),
    titleMedium = sans(18, 24, FontWeight.SemiBold),
    bodyLarge = sans(17, 22),
    bodyMedium = sans(15, 21),
    bodySmall = sans(13, 17),
    labelLarge = sans(15, 20, FontWeight.SemiBold),
    labelMedium = sans(12, 16, FontWeight.SemiBold),
)

/** The Today card's headline on the noticeboard. */
@Suppress("UnusedReceiverParameter")
val Typography.cardHeadline: TextStyle get() = CardHeadline
private val CardHeadline = serif(20, 28)

/** The small capitals line above a title. The text itself is upper-cased by whoever shows it. */
@Suppress("UnusedReceiverParameter")
val Typography.kicker: TextStyle get() = Kicker
private val Kicker = sans(12, 16, FontWeight.SemiBold).copy(letterSpacing = 1.sp)

/** Material 3 in Doma's colours and fonts, following the phone's light or dark mode. */
@Composable
fun DomaTheme(content: @Composable () -> Unit) {
    val base = if (isSystemInDarkTheme()) darkColorScheme() else lightColorScheme()
    MaterialTheme(
        colorScheme = base.copy(
            primary = DomaColors.warmTextPrimary.current,
            onPrimary = DomaColors.warmBgCardSoft.current,
            secondary = DomaColors.warmAccent.current,
            onSecondary = DomaColors.warmTextOnDark.current,
            secondaryContainer = DomaColors.warmChip.current,
            onSecondaryContainer = DomaColors.warmTextPrimary.current,
            background = DomaColors.warmBgDark.current,
            onBackground = DomaColors.warmTextOnDark.current,
            surface = DomaColors.warmBgCardSoft.current,
            onSurface = DomaColors.warmTextPrimary.current,
            onSurfaceVariant = DomaColors.warmTextSecondary.current,
            surfaceContainerLow = DomaColors.sheetBackground.current,
            surfaceContainer = DomaColors.warmBgCard.current,
            surfaceContainerHigh = DomaColors.warmBgCard.current,
            surfaceContainerHighest = DomaColors.warmChip.current,
            inverseSurface = DomaColors.warmTextPrimary.current,
            inverseOnSurface = DomaColors.warmBgCardSoft.current,
            inversePrimary = DomaColors.warmBgCardSoft.current,
            outline = DomaColors.checkRing.current,
            outlineVariant = DomaColors.warmBorder.current,
            error = DomaColors.warmNegativeText.current,
        ),
        typography = DomaTypography,
        content = content,
    )
}
