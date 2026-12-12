package pl.siurak;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;

final class Hud {
	private static final int WHITE = 0xFFFFFFFF, BG = 0xB0070708;
	private static final EquipmentSlot[] ARMOR = {EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET};

	static void draw(Minecraft mc, GuiGraphicsExtractor g) {
		if (mc.player == null || mc.level == null) return;
		Config c = Siurak.config;
		int y = 5;
		if (c.fps) y = line(mc, g, "FPS: " + mc.getFps(), y);
		if (c.coords) {
			var p = mc.player.blockPosition();
			y = line(mc, g, "XYZ: " + p.getX() + " " + p.getY() + " " + p.getZ(), y);
		}
		if (c.waypoints) {
			String world = Siurak.world(mc), dim = Siurak.dimension(mc);
			for (Config.Waypoint w : c.points) {
				if (!w.world().equals(world) || !w.dimension().equals(dim)) continue;
				double dx = w.x() + 0.5 - mc.player.getX(), dz = w.z() + 0.5 - mc.player.getZ();
				y = line(mc, g, w.name() + "  " + (int) Math.hypot(dx, dz) + "m " + arrow(dx, dz, mc.player.getYRot()), y);
			}
		}
		if (c.armor) {
			int ay = g.guiHeight() / 2 - 44;
			for (EquipmentSlot slot : ARMOR) {
				ItemStack stack = mc.player.getItemBySlot(slot);
				if (stack.isEmpty()) continue;
				int x = g.guiWidth() - 54;
				g.fill(x - 3, ay - 2, g.guiWidth() - 2, ay + 18, BG);
				g.fill(g.guiWidth() - 4, ay - 2, g.guiWidth() - 2, ay + 18, Theme.accent());
				g.fakeItem(stack, x, ay);
				if (stack.isDamageableItem()) {
					int left = stack.getMaxDamage() - stack.getDamageValue();
					float part = left / (float) stack.getMaxDamage();
					g.text(mc.font, String.valueOf(left), x + 20, ay + 3, WHITE, true);
					g.fill(x + 20, ay + 13, x + 20 + Math.round(26 * part), ay + 15, part > 0.25F ? 0xFF3DDC68 : Theme.accent());
				}
				ay += 22;
			}
		}
		if (c.keys) {
			int x = 4, ky = g.guiHeight() - 72;
			key(mc, g, "W", x + 18, ky, 16, mc.options.keyUp.isDown());
			key(mc, g, "A", x, ky + 18, 16, mc.options.keyLeft.isDown());
			key(mc, g, "S", x + 18, ky + 18, 16, mc.options.keyDown.isDown());
			key(mc, g, "D", x + 36, ky + 18, 16, mc.options.keyRight.isDown());
			key(mc, g, "SPACJA", x, ky + 36, 52, mc.options.keyJump.isDown());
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
		g.fill(2, y - 3, mc.font.width(text) + 12, y + 11, BG);
		g.fill(2, y - 3, 4, y + 11, Theme.accent());
		g.text(mc.font, text, 8, y, WHITE, true);
		return y + 16;
	}

	private static void key(Minecraft mc, GuiGraphicsExtractor g, String label, int x, int y, int w, boolean down) {
		g.fill(x, y, x + w, y + 16, down ? Theme.accent() : BG);
		g.fill(x, y + 15, x + w, y + 16, Theme.accent());
		g.centeredText(mc.font, label, x + w / 2, y + 4, WHITE);
	}
}
