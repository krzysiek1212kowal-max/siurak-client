package pl.siurak;

import java.util.ArrayList;
import java.util.List;
import java.util.function.BooleanSupplier;
import java.util.function.Consumer;
import java.util.function.IntConsumer;
import java.util.function.IntSupplier;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.screens.PauseScreen;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.client.input.MouseButtonEvent;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

public final class Screens {
	private static final int WHITE = 0xFFFFFFFF, GREY = 0xFF8E8E99;
	private static final int PANEL = 0xF50C0C0F, SIDE = 0xFF111115, CARD = 0xFF17171C, LINE = 0xFF2A2A32;

	private interface Painter { void paint(GuiGraphicsExtractor g, boolean hover); }
	private interface Click { void at(double mouseX); }

	private record Area(int x, int y, int w, int h, Painter painter, Click click) {
		boolean contains(double mx, double my) {
			return mx >= x && mx < x + w && my >= y && my < y + h;
		}
	}

	/** Okno posrodku ekranu: naglowek, zawartosc i klikalne obszary. */
	private abstract static class Window extends Screen {
		private final List<Area> areas = new ArrayList<>();
		private final long opened = System.currentTimeMillis();
		int left, top, w, h;

		Window(String title) {
			super(Component.literal(title));
		}

		abstract void build();

		void background(GuiGraphicsExtractor g, int y) {}

		@Override
		protected void init() {
			w = Math.min(width - 8, 360);
			h = Math.min(height - 8, 256);
			left = (width - w) / 2;
			top = (height - h) / 2;
			refresh();
		}

		void refresh() {
			areas.clear();
			// Przycisk zamkniecia w naglowku.
			area(left + w - 22, top + 6, 16, 16, (g, hover) -> {
				g.fill(left + w - 22, top + 6, left + w - 6, top + 22, hover ? Theme.accent() : CARD);
				g.centeredText(font, "x", left + w - 14, top + 10, WHITE);
			}, mx -> onClose());
			build();
		}

		void area(int x, int y, int aw, int ah, Painter painter, Click click) {
			areas.add(new Area(x, y, aw, ah, painter, click));
		}

		/** Ramka karty z czerwonym akcentem po najechaniu. */
		void card(GuiGraphicsExtractor g, int x, int y, int cw, int ch, boolean hover, boolean accent) {
			g.fill(x, y, x + cw, y + ch, hover ? Theme.accent() : LINE);
			g.fill(x + 1, y + 1, x + cw - 1, y + ch - 1, hover ? Theme.tint() : CARD);
			if (accent) g.fill(x, y, x + 2, y + ch, Theme.accent());
		}

		void button(int x, int y, int bw, int bh, String label, Item icon, boolean primary, Runnable action) {
			area(x, y, bw, bh, (g, hover) -> {
				if (primary) {
					g.fill(x, y, x + bw, y + bh, hover ? Theme.hot() : Theme.accent());
					g.fill(x, y + bh - 2, x + bw, y + bh, Theme.dark());
				} else {
					card(g, x, y, bw, bh, hover, hover);
				}
				if (icon != null) g.fakeItem(new ItemStack(icon), x + 6, y + (bh - 16) / 2);
				g.centeredText(font, label, x + bw / 2, y + (bh - 8) / 2, WHITE);
			}, mx -> action.run());
		}

		@Override
		public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float delta) {
			// Okno wsuwa sie przez 160 ms.
			float t = Math.min(1F, (System.currentTimeMillis() - opened) / 160F);
			int slide = Math.round((1 - t) * (1 - t) * 14);
			g.fill(0, 0, width, height, 0xA0050506);
			int y = top + slide;
			g.fill(left + 4, y + 4, left + w + 4, y + h + 4, 0x70000000);
			g.fill(left - 1, y - 1, left + w + 1, y + h + 1, Theme.dark());
			g.fill(left, y, left + w, y + h, PANEL);
			// Naglowek ze skosnym pasem.
			for (int i = 0; i < 28; i++) g.fill(left, y + i, left + 104 - i / 2, y + i + 1, Theme.dark());
			g.fill(left, y + 28, left + w, y + 29, Theme.accent());
			g.text(font, "RAM CLIENT", left + 10, y + 10, WHITE, true);
			g.text(font, title.getString(), left + 112, y + 10, GREY, true);
			background(g, y);
			if (t >= 1F) {
				for (Area a : List.copyOf(areas)) a.painter.paint(g, a.contains(mouseX, mouseY));
			}
			super.extractRenderState(g, mouseX, mouseY, delta);
		}

		@Override
		public boolean mouseClicked(MouseButtonEvent event, boolean doubleClick) {
			for (Area a : List.copyOf(areas)) {
				if (a.contains(event.x(), event.y())) {
					a.click.at(event.x());
					return true;
				}
			}
			return super.mouseClicked(event, doubleClick);
		}
	}

	/** Wlasne menu ESC. Wyjscie ze swiata jest w zwyklym menu gry. */
	public static final class Pause extends Window {
		public Pause() {
			super("Gra wstrzymana");
		}

		@Override
		void build() {
			int x = left + 16, y = top + 42, full = w - 32, half = (full - 8) / 2;
			button(x, y, full, 34, "WRÓĆ DO GRY", Items.DIAMOND_SWORD, true, this::onClose);
			button(x, y + 42, half, 46, "Mody", Items.REDSTONE, false, () -> minecraft.gui.setScreen(new Options(this)));
			button(x + half + 8, y + 42, half, 46, "Waypointy", Items.COMPASS, false,
					() -> minecraft.gui.setScreen(new Waypoints(this)));
			button(x, y + 96, full, 28, "Menu gry / wyjście", Items.OAK_DOOR, false, () -> {
				Siurak.vanillaPause = true;
				minecraft.gui.setScreen(new PauseScreen(true));
			});
		}

		@Override
		public void onClose() {
			minecraft.gui.setScreen(null);
		}
	}

	public static final class Options extends Window {
		private static final String[] TABS = {"HUD", "Gra", "Widok ręki"};
		private static int tab;
		private final Screen parent;
		private int row;

		public Options(Screen parent) {
			super("Opcje clienta");
			this.parent = parent;
		}

		@Override
		void build() {
			Config c = Siurak.config;
			row = 0;
			for (int i = 0; i < TABS.length; i++) tabButton(i);
			button(left + 6, top + h - 48, 64, 18, "Waypointy", null, false, () -> minecraft.gui.setScreen(new Waypoints(this)));
			button(left + 6, top + h - 24, 64, 18, "Gotowe", null, true, this::onClose);

			if (tab == 0) {
				toggle("Armor status", "Zbroja i wytrzymałość", Items.DIAMOND_CHESTPLATE, () -> c.armor, v -> c.armor = v);
				toggle("Współrzędne", "Pozycja XYZ", Items.MAP, () -> c.coords, v -> c.coords = v);
				toggle("Licznik FPS", "Klatki na sekundę", Items.CLOCK, () -> c.fps, v -> c.fps = v);
				toggle("Ping", "Opóźnienie do serwera", Items.REPEATER, () -> c.ping, v -> c.ping = v);
				toggle("Klawisze", "WASD i spacja", Items.STONE_BUTTON, () -> c.keys, v -> c.keys = v);
				toggle("Waypointy", "Odległość i kierunek", Items.COMPASS, () -> c.waypoints, v -> c.waypoints = v);
				toggle("Custom Tab", "Lista graczy z pingiem", Items.PLAYER_HEAD, () -> c.customTab, v -> c.customTab = v);
			} else if (tab == 1) {
				toggle("Auto sprint", "Biegnij bez trzymania", Items.FEATHER, () -> c.toggleSprint, v -> c.toggleSprint = v);
				toggle("Mini totem", "Mniejszy totem w ręce", Items.TOTEM_OF_UNDYING, () -> c.miniTotem, v -> c.miniTotem = v);
				toggle("Menu ESC", "Własne menu pauzy", Items.PAINTING, () -> c.customEsc, v -> c.customEsc = v);
				slider("Zoom", () -> c.zoom, v -> c.zoom = v, 2, 10, 1);
				button(left + 84, top + 35 + row * 32, w - 92, 22, "Motyw: " + Theme.current().name(), null, false, () -> {
					Theme.next();
					refresh();
				});
			} else {
				slider("Rozmiar ręki %", () -> c.handScale, v -> c.handScale = v, 30, 150, 5);
				slider("Przesunięcie X", () -> c.handX, v -> c.handX = v, -50, 50, 5);
				slider("Przesunięcie Y", () -> c.handY, v -> c.handY = v, -50, 50, 5);
				slider("Przesunięcie Z", () -> c.handZ, v -> c.handZ = v, -50, 50, 5);
				button(left + 84, top + 35 + row * 32, w - 92, 22, "Przywróć domyślne", null, false, () -> {
					c.handScale = 100;
					c.handX = c.handY = c.handZ = 0;
					refresh();
				});
			}
		}

		@Override
		void background(GuiGraphicsExtractor g, int y) {
			g.fill(left, y + 29, left + 76, y + h, SIDE);
		}

		private void tabButton(int i) {
			int y = top + 35 + i * 24;
			area(left, y, 76, 22, (g, hover) -> {
				if (tab == i || hover) g.fill(left, y, left + 76, y + 22, tab == i ? Theme.dark() : Theme.tint());
				if (tab == i) g.fill(left, y, left + 3, y + 22, Theme.accent());
				g.text(font, TABS[i], left + 10, y + 7, tab == i ? WHITE : GREY, true);
			}, mx -> {
				tab = i;
				refresh();
			});
		}

		private void toggle(String name, String info, Item icon, BooleanSupplier get, Consumer<Boolean> set) {
			int x = left + 84, y = top + 35 + row++ * 30, cw = w - 92;
			area(x, y, cw, 28, (g, hover) -> {
				boolean on = get.getAsBoolean();
				card(g, x, y, cw, 28, hover, on);
				g.fakeItem(new ItemStack(icon), x + 7, y + 6);
				g.text(font, name, x + 30, y + 5, WHITE, true);
				g.text(font, info, x + 30, y + 16, GREY, false);
				int sx = x + cw - 32, knob = on ? sx + 14 : sx + 2;
				g.fill(sx, y + 8, sx + 26, y + 20, on ? Theme.accent() : LINE);
				g.fill(knob, y + 10, knob + 10, y + 18, WHITE);
			}, mx -> {
				set.accept(!get.getAsBoolean());
				refresh();
			});
		}

		/** Klikniecie w tor ustawia wartosc (z zaokragleniem do kroku). */
		private void slider(String name, IntSupplier get, IntConsumer set, int min, int max, int step) {
			int x = left + 84, y = top + 35 + row++ * 32, cw = w - 92, track = cw - 20;
			area(x, y, cw, 28, (g, hover) -> {
				card(g, x, y, cw, 28, hover, false);
				String value = String.valueOf(get.getAsInt());
				g.text(font, name, x + 10, y + 5, WHITE, true);
				g.text(font, value, x + cw - 10 - font.width(value), y + 5, Theme.accent(), true);
				int fill = Math.round(track * (get.getAsInt() - min) / (float) (max - min));
				g.fill(x + 10, y + 19, x + 10 + track, y + 22, LINE);
				g.fill(x + 10, y + 19, x + 10 + fill, y + 22, Theme.accent());
				g.fill(x + 8 + fill, y + 16, x + 12 + fill, y + 25, WHITE);
			}, mx -> {
				double part = Math.max(0, Math.min(1, (mx - x - 10) / track));
				set.accept(min + (int) Math.round(part * (max - min) / step) * step);
				refresh();
			});
		}

		@Override
		public void onClose() {
			Siurak.config.save();
			minecraft.gui.setScreen(parent);
		}
	}

	public static final class Waypoints extends Window {
		private final Screen parent;
		private int page;

		public Waypoints(Screen parent) {
			super("Waypointy");
			this.parent = parent;
		}

		@Override
		void build() {
			int x = left + 12, full = w - 24;
			if (minecraft.player != null) {
				button(x, top + 36, full, 24, "+ Dodaj w tym miejscu", Items.COMPASS, true, () -> {
					var p = minecraft.player.blockPosition();
					Siurak.config.points.add(new Config.Waypoint("Punkt " + (Siurak.config.points.size() + 1),
							Siurak.world(minecraft), Siurak.dimension(minecraft), p.getX(), p.getY(), p.getZ()));
					Siurak.config.save();
					refresh();
				});
				String world = Siurak.world(minecraft);
				List<Config.Waypoint> here = Siurak.config.points.stream().filter(p -> p.world().equals(world)).toList();
				int perPage = Math.max(1, (h - 94) / 26);
				int pages = Math.max(1, (here.size() + perPage - 1) / perPage);
				page = Math.min(page, pages - 1);
				for (int i = page * perPage; i < Math.min(here.size(), (page + 1) * perPage); i++) {
					Config.Waypoint p = here.get(i);
					int y = top + 66 + (i - page * perPage) * 26;
					area(x, y, full - 26, 22, (g, hover) -> {
						card(g, x, y, full - 26, 22, hover, true);
						g.text(font, p.name(), x + 8, y + 7, WHITE, true);
						String pos = p.x() + "  " + p.y() + "  " + p.z();
						g.text(font, pos, x + full - 34 - font.width(pos), y + 7, GREY, false);
					}, mx -> {});
					button(x + full - 22, y, 22, 22, "x", null, false, () -> {
						Siurak.config.points.remove(p);
						Siurak.config.save();
						refresh();
					});
				}
				if (pages > 1) {
					button(x + full - 90, top + h - 24, 90, 18, "Strona " + (page + 1) + "/" + pages, null, false, () -> {
						page = (page + 1) % pages;
						refresh();
					});
				}
			}
			button(x, top + h - 24, 90, 18, "Wróć", null, false, this::onClose);
		}

		@Override
		public void onClose() {
			minecraft.gui.setScreen(parent);
		}
	}
}
