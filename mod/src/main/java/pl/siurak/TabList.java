package pl.siurak;

import java.util.Comparator;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.multiplayer.PlayerInfo;

/** Czarno-czerwona lista graczy zamiast zwyklej (klawisz TAB). */
final class TabList {
	private static final int WHITE = 0xFFFFFFFF, GREY = 0xFF8E8E99;
	private static final int PANEL = 0xE00C0C0F, ROW = 0xFF17171C;

	static void draw(Minecraft mc, GuiGraphicsExtractor g) {
		List<PlayerInfo> players = mc.player.connection.getListedOnlinePlayers().stream()
				.sorted(Comparator.comparing((PlayerInfo p) -> p.getProfile().name(), String.CASE_INSENSITIVE_ORDER))
				.toList();
		int maxRows = Math.max(1, Math.min(20, (g.guiHeight() - 50) / 13));
		int columns = Math.max(1, Math.min((players.size() + maxRows - 1) / maxRows, Math.max(1, (g.guiWidth() - 16) / 128)));
		int shown = Math.min(players.size(), columns * maxRows);
		int rows = Math.max(1, (shown + columns - 1) / columns);
		int width = Math.max(180, columns * 128 + 4);
		int left = (g.guiWidth() - width) / 2, top = 8;
		int height = 22 + rows * 13 + (shown < players.size() ? 12 : 2);

		g.fill(left, top, left + width, top + height, PANEL);
		g.fill(left, top + 18, left + width, top + 19, Theme.accent());
		g.text(mc.font, "STACK CLIENT", left + 6, top + 5, Theme.accent(), true);
		String count = "Graczy: " + players.size();
		g.text(mc.font, count, left + width - 6 - mc.font.width(count), top + 5, GREY, true);

		int start = left + (width - columns * 128) / 2;
		for (int i = 0; i < shown; i++) {
			PlayerInfo info = players.get(i);
			int x = start + (i / rows) * 128, y = top + 22 + (i % rows) * 13;
			String name = info.getProfile().name();
			boolean own = name.equals(mc.player.getGameProfile().name());
			g.fill(x + 1, y, x + 127, y + 12, own ? Theme.dark() : ROW);
			if (own) g.fill(x + 1, y, x + 3, y + 12, Theme.accent());
			g.text(mc.font, name, x + 6, y + 2, WHITE, true);
			int ms = info.getLatency();
			String ping = ms + "ms";
			g.text(mc.font, ping, x + 124 - mc.font.width(ping), y + 2, ms < 80 ? 0xFF3DDC68 : ms < 180 ? 0xFFE8C53A : Theme.accent(), true);
		}
		if (shown < players.size())
			g.centeredText(mc.font, "+ " + (players.size() - shown) + " więcej", left + width / 2, top + height - 10, GREY);
	}
}
