package pl.siurak;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;

final class Hud {
	private static final int WHITE = 0xFFFFFFFF, BG = 0xB0070708;
	private static long started;
	private static final EquipmentSlot[] ARMOR = {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};

	/** Elementy HUD, ktore mozna przesuwac i skalowac w edytorze. */
	enum El {
		FPS("FPS"), PING("Ping"), COORDS("Koordynaty"), WAYPOINTS("Waypointy"), ARMOR("Armor status"), KEYS("Klawisze");
		final String label;
		El(String label) { this.label = label; }
	}

	static boolean enabled(El e) {
		Config c = Siurak.config;
		return switch (e) {
			case FPS -> c.fps;
			case PING -> c.ping;
			case COORDS -> c.coords;
			case WAYPOINTS -> c.waypoints;
			case ARMOR -> c.armor;
			case KEYS -> c.keys;
		};
	}

	static void draw(Minecraft mc, GuiGraphicsExtractor g) {
		if (mc.player == null || mc.level == null || mc.gui.screen() instanceof Editor) return;
		if (started == 0) started = System.currentTimeMillis();
		if (System.currentTimeMillis() - started < 9000) {
			String hello = "RAM Client aktywny · prawy Shift = edytor HUD";
			g.centeredText(mc.font, hello, g.guiWidth() / 2, 6, 0xFFFFFFFF);
		}
		for (El e : El.values()) {
			if (!enabled(e)) continue;
			int[] size = size(mc, e, false);
			if (size[1] <= 0) continue;
			place(g, e, () -> paint(mc, g, e, false));
		}
	}

	/** Rysuje element w jego miejscu i skali (poczatek ukladu = lewy gorny rog elementu). */
	static void place(GuiGraphicsExtractor g, El e, Runnable paint) {
		Config.Pos p = Siurak.config.pos(e.name());
		g.pose().pushMatrix();
		g.pose().translate((float) (p.x * g.guiWidth()), (float) (p.y * g.guiHeight()));
		g.pose().scale(p.scale, p.scale);
		paint.run();
		g.pose().popMatrix();
	}

	private static List<String> waypointLines(Minecraft mc, boolean edit) {
		List<String> out = new ArrayList<>();
		String world = Siurak.world(mc), dim = Siurak.dimension(mc);
		for (Config.Waypoint w : Siurak.config.points) {
			if (!w.world().equals(world) || !w.dimension().equals(dim)) continue;
			double dx = w.x() + 0.5 - mc.player.getX(), dz = w.z() + 0.5 - mc.player.getZ();
			out.add(w.name() + "  " + (int) Math.hypot(dx, dz) + "m " + arrow(dx, dz, mc.player.getYRot()));
		}
		if (out.isEmpty() && edit) out.add("Dom  120m ↗");
		return out;
	}

	private static int ping(Minecraft mc) {
		try {
			if (mc.getConnection() == null) return 0;
			PlayerInfo info = mc.getConnection().getPlayerInfo(mc.player.getUUID());
			return info == null ? 0 : info.getLatency();
		} catch (RuntimeException e) {
			return 0;
		}
	}

	private static String text(Minecraft mc, El e) {
		return switch (e) {
			case FPS -> "FPS: " + mc.getFps();
			case PING -> "Ping: " + ping(mc) + " ms";
			case COORDS -> {
				var p = mc.player.blockPosition();
				yield "XYZ: " + p.getX() + " " + p.getY() + " " + p.getZ();
			}
			default -> "";
		};
	}

	private static List<ItemStack> armor(Minecraft mc, boolean edit) {
		List<ItemStack> out = new ArrayList<>();
		for (EquipmentSlot slot : ARMOR) {
			ItemStack stack = mc.player.getItemBySlot(slot);
			if (!stack.isEmpty()) out.add(stack);
		}
		if (out.isEmpty() && edit) {
			out.add(new ItemStack(Items.DIAMOND_HELMET));
			out.add(new ItemStack(Items.DIAMOND_CHESTPLATE));
			out.add(new ItemStack(Items.DIAMOND_LEGGINGS));
			out.add(new ItemStack(Items.DIAMOND_BOOTS));
		}
		return out;
	}

	/** Rozmiar elementu w skali 1: {szerokosc, wysokosc}. */
	static int[] size(Minecraft mc, El e, boolean edit) {
		switch (e) {
			case FPS, PING, COORDS:
				return new int[] {mc.font.width(text(mc, e)) + 10, 14};
			case WAYPOINTS: {
				List<String> lines = waypointLines(mc, edit);
				int w = 0;
				for (String s : lines) w = Math.max(w, mc.font.width(s) + 10);
				return new int[] {w, lines.isEmpty() ? 0 : lines.size() * 16 - 2};
			}
			case ARMOR: {
				int n = armor(mc, edit).size();
				return new int[] {52, n == 0 ? 0 : n * 22 - 2};
			}
			default:
				return new int[] {52, 52};
		}
	}

	static void paint(Minecraft mc, GuiGraphicsExtractor g, El e, boolean edit) {
		switch (e) {
			case FPS, PING, COORDS -> line(mc, g, text(mc, e), 0);
			case WAYPOINTS -> {
				int y = 0;
				for (String s : waypointLines(mc, edit)) y = line(mc, g, s, y);
			}
			case ARMOR -> {
				int y = 0;
				for (ItemStack stack : armor(mc, edit)) {
					g.fill(0, y, 52, y + 20, BG);
					g.fill(50, y, 52, y + 20, Theme.accent());
					g.fakeItem(stack, 3, y + 2);
					if (stack.isDamageableItem()) {
						int left = stack.getMaxDamage() - stack.getDamageValue();
						float part = left / (float) stack.getMaxDamage();
						g.text(mc.font, String.valueOf(left), 23, y + 5, WHITE, true);
						g.fill(23, y + 15, 23 + Math.round(26 * part), y + 17, part > 0.25F ? 0xFF3DDC68 : Theme.accent());
					}
					y += 22;
				}
			}
			case KEYS -> {
				key(mc, g, "W", 18, 0, 16, mc.options.keyUp.isDown());
				key(mc, g, "A", 0, 18, 16, mc.options.keyLeft.isDown());
				key(mc, g, "S", 18, 18, 16, mc.options.keyDown.isDown());
				key(mc, g, "D", 36, 18, 16, mc.options.keyRight.isDown());
				key(mc, g, "SPACJA", 0, 36, 52, mc.options.keyJump.isDown());
			}
		}
	}

	/** Strzalka wskazujaca cel wzgledem kierunku patrzenia. */
	private static String arrow(double dx, double dz, float yaw) {
		double target = Math.toDegrees(Math.atan2(-dx, dz));
		double rel = ((target - yaw) % 360 + 360) % 360;
		String[] arrows = {"↑", "↗", "→", "↘", "↓", "↙", "←", "↖"};
		return arrows[(int) Math.round(rel / 45) % 8];
	}

	private static int line(Minecraft mc, GuiGraphicsExtractor g, String text, int y) {
		g.fill(0, y, mc.font.width(text) + 10, y + 14, BG);
		g.fill(0, y, 2, y + 14, Theme.accent());
		g.text(mc.font, text, 6, y + 3, WHITE, true);
		return y + 16;
	}

	private static void key(Minecraft mc, GuiGraphicsExtractor g, String label, int x, int y, int w, boolean down) {
		g.fill(x, y, x + w, y + 16, down ? Theme.accent() : BG);
		g.fill(x, y + 15, x + w, y + 16, Theme.accent());
		g.centeredText(mc.font, label, x + w / 2, y + 4, WHITE);
	}
}
