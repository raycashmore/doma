package com.doma.app

import androidx.annotation.DrawableRes
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.painterResource
import com.doma.app.ui.current
import com.doma.tokens.DomaColors
import com.doma.widget.R

enum class DomaTab(@param:DrawableRes val icon: Int) {
    Home(R.drawable.ic_home),
    Lists(R.drawable.ic_checklist),
}

/** Dark like the header, so the two frame the page and the bar does not read as another card. */
@Composable
fun DomaTabBar(selected: DomaTab, onSelect: (DomaTab) -> Unit) {
    val onDark = DomaColors.warmTextOnDark.current
    val unselected = onDark.copy(alpha = 0.65f)
    NavigationBar(containerColor = DomaColors.warmBgDark.current) {
        DomaTab.entries.forEach { tab ->
            NavigationBarItem(
                selected = tab == selected,
                onClick = { onSelect(tab) },
                icon = { Icon(painterResource(tab.icon), contentDescription = null) },
                label = { Text(tab.name) },
                colors = NavigationBarItemDefaults.colors(
                    selectedIconColor = onDark,
                    selectedTextColor = onDark,
                    indicatorColor = onDark.copy(alpha = 0.16f),
                    unselectedIconColor = unselected,
                    unselectedTextColor = unselected,
                ),
            )
        }
    }
}
