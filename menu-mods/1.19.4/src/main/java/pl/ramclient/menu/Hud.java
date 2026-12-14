package pl.ramclient.menu;

import java.util.ArrayList;
import java.util.List;
import net.minecraft.client.Minecraft;
import net.minecraft.client.multiplayer.PlayerInfo;
import net.minecraft.world.entity.EquipmentSlot;
import net.minecraft.world.item.ItemStack;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.gui.GuiComponent;

final class Hud {
	static boolean broken;
	private static long started;
	private static long since = System.nanoTime();
	private static int frames, fps;
	private static final EquipmentSlot[] SLOTS = { EquipmentSlot.HEAD, EquipmentSlot.CHEST, EquipmentSlot.LEGS, EquipmentSlot.FEET };
	private static final String[] NAMES = { "Hełm", "Napierśnik", "Spodnie", "Buty" };
	private static final int BG = 0x90000000, RED = 0xFFE0182D;

	/** Wywolywane co klatke przez HUD (poza edytorem). */
	static void render(PoseStack ctx) {
		if (broken) return;
		try {
			Minecraft mc = Minecraft.getInstance();
			if (mc.player == null || mc.options.hideGui || mc.screen instanceof MenuScreen) return;
			tickFps();
			if (started == 0) started = System.currentTimeMillis();
			if (System.currentTimeMillis() - started < 9000) {
				String hello = "RAM Client aktywny · prawy Shift = edytor HUD";
				text(ctx, mc, hello, mc.getWindow().getGuiScaledWidth() / 2 - mc.font.width(hello) / 2, 6, 0xFFFFFFFF);
			}
			for (Config.El e : Config.ALL) {
				if (!e.on) continue;
				if (size(mc, e, false)[1] <= 0) continue;
				place(ctx, mc, e, () -> paint(ctx, mc, e, false));
			}
		} catch (Throwable t) { broken = true; System.err.println("[RAM Client] HUD wylaczony: " + t); }
	}

	static void tickFps() {
		frames++;
		long now = System.nanoTime();
		if (now - since >= 1_000_000_000L) { fps = frames; frames = 0; since = now; }
	}

	static int ping(Minecraft mc) {
		try {
			if (mc.getConnection() == null) return 0;
			PlayerInfo info = mc.getConnection().getPlayerInfo(mc.player.getUUID());
			return info == null ? 0 : info.getLatency();
		} catch (Throwable t) { return 0; }
	}

	private static String text(Minecraft mc, Config.El e) {
		switch (e.id) {
			case "fps": return "FPS: " + fps;
			case "ping": return "Ping: " + ping(mc) + " ms";
			default: return "XYZ: " + (int) Math.floor(mc.player.getX()) + " " + (int) Math.floor(mc.player.getY()) + " " + (int) Math.floor(mc.player.getZ());
		}
	}

	/** Linie pancerza: tekst i kolor. W edytorze, gdy nic nie nosisz, pokazujemy przyklad. */
	private static List<Object[]> armor(Minecraft mc, boolean edit) {
		List<Object[]> out = new ArrayList<>();
		for (int i = 0; i < SLOTS.length; i++) {
			ItemStack st = mc.player.getItemBySlot(SLOTS[i]);
			if (st.isEmpty()) continue;
			String t = NAMES[i];
			int color = 0xFFFFFFFF;
			if (st.isDamageableItem()) {
				int max = st.getMaxDamage(), left = max - st.getDamageValue();
				t += " " + left + "/" + max;
				double pct = max <= 0 ? 1 : (double) left / max;
				color = pct > 0.5 ? 0xFF55FF55 : pct > 0.2 ? 0xFFFFFF55 : 0xFFFF5555;
			}
			out.add(new Object[] { t, color });
		}
		if (out.isEmpty() && edit) for (String n : NAMES) out.add(new Object[] { n + " 363/363", 0xFF55FF55 });
		return out;
	}

	/** Rozmiar elementu w skali 1: {szerokosc, wysokosc}. */
	static int[] size(Minecraft mc, Config.El e, boolean edit) {
		if (!e.id.equals("armor")) return new int[] { mc.font.width(text(mc, e)) + 10, 14 };
		List<Object[]> rows = armor(mc, edit);
		int w = 0;
		for (Object[] r : rows) w = Math.max(w, mc.font.width((String) r[0]) + 10);
		return new int[] { w, rows.isEmpty() ? 0 : rows.size() * 16 - 2 };
	}

	/** Rysuje element w poczatku ukladu (0,0) = lewy gorny rog. */
	static void paint(PoseStack ctx, Minecraft mc, Config.El e, boolean edit) {
		if (e.id.equals("armor")) {
			int y = 0;
			for (Object[] r : armor(mc, edit)) { line(ctx, mc, (String) r[0], y, (Integer) r[1]); y += 16; }
		} else line(ctx, mc, text(mc, e), 0, 0xFFFFFFFF);
	}

	private static void line(PoseStack ctx, Minecraft mc, String s, int y, int color) {
		rect(ctx, 0, y, mc.font.width(s) + 10, y + 14, BG);
		rect(ctx, 0, y, 2, y + 14, RED);
		text(ctx, mc, s, 6, y + 3, color);
	}

	/** Przesuniecie i skala elementu wg ustawien. */
	static void place(PoseStack ctx, Minecraft mc, Config.El e, Runnable body) {
		float px = (float) (e.x * mc.getWindow().getGuiScaledWidth()), py = (float) (e.y * mc.getWindow().getGuiScaledHeight());
		ctx.pushPose();
		ctx.translate(px, py, 0F);
		ctx.scale(e.scale, e.scale, 1F);
		body.run();
		ctx.popPose();
	}

	static void rect(PoseStack ctx, int x1, int y1, int x2, int y2, int color) { GuiComponent.fill(ctx, x1, y1, x2, y2, color); }

	static void text(PoseStack ctx, Minecraft mc, String s, int x, int y, int color) { mc.font.drawShadow(ctx, s, x, y, color); }
}
