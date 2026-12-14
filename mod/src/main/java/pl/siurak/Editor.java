package pl.siurak;

import java.util.function.Consumer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import org.lwjgl.glfw.GLFW;

/**
 * Edytor HUD (prawy Shift), jak w starym Featherze: przeciagnij element, zeby go przesunac,
 * uchwyt w prawym dolnym rogu zmienia rozmiar, a klawisze + i - skaluja element pod kursorem.
 * Mysz i klawisze czytamy wprost z GLFW, wiec dzialaja niezaleznie od wersji API ekranow.
 */
public final class Editor extends Screen {
	private static final int HANDLE = 7;
	private Hud.El grab;
	private boolean resizing, mouseWas, plusWas, minusWas;
	private double offX, offY;

	public Editor() {
		super(Component.literal("Edytor HUD"));
	}

	@Override
	protected void init() {
		int bw = 84, gap = 4, total = bw * 4 + gap * 3, x = (width - total) / 2, y = height - 26;
		Consumer<Screen> open = s -> minecraft.gui.setScreen(s);
		this.addRenderableWidget(Button.builder(Component.literal("Opcje clienta"), b -> open.accept(new Screens.Options(this))).bounds(x, y, bw, 20).build());
		this.addRenderableWidget(Button.builder(Component.literal("Waypointy"), b -> open.accept(new Screens.Waypoints(this))).bounds(x + (bw + gap), y, bw, 20).build());
		this.addRenderableWidget(Button.builder(Component.literal("Resetuj układ"), b -> { Siurak.config.layout.clear(); Siurak.config.save(); }).bounds(x + 2 * (bw + gap), y, bw, 20).build());
		this.addRenderableWidget(Button.builder(Component.literal("Gotowe"), b -> onClose()).bounds(x + 3 * (bw + gap), y, bw, 20).build());
	}

	private int[] box(Minecraft mc, Hud.El e) {
		Config.Pos p = Siurak.config.pos(e.name());
		int[] size = Hud.size(mc, e, true);
		return new int[] {(int) (p.x * width), (int) (p.y * height), Math.round(size[0] * p.scale), Math.round(size[1] * p.scale), size[0]};
	}

	private static boolean inside(double mx, double my, int x, int y, int w, int h) {
		return mx >= x && mx < x + w && my >= y && my < y + h;
	}

	private void rect(GuiGraphicsExtractor g, int x, int y, int w, int h, int color) {
		g.fill(x, y, x + w, y + 1, color);
		g.fill(x, y + h - 1, x + w, y + h, color);
		g.fill(x, y, x + 1, y + h, color);
		g.fill(x + w - 1, y, x + w, y + h, color);
	}

	@Override
	public void extractRenderState(GuiGraphicsExtractor g, int mouseX, int mouseY, float delta) {
		Minecraft mc = Minecraft.getInstance();
		g.fill(0, 0, width, height, 0x80050506);
		if (mc.player == null) return;
		long win = GLFW.glfwGetCurrentContext();
		boolean down = win != 0 && GLFW.glfwGetMouseButton(win, GLFW.GLFW_MOUSE_BUTTON_LEFT) == GLFW.GLFW_PRESS;
		boolean overBar = mouseY >= height - 32;
		Hud.El[] all = Hud.El.values();

		if (down && !mouseWas && !overBar) {
			for (int i = all.length - 1; i >= 0 && grab == null; i--) {
				Hud.El e = all[i];
				if (!Hud.enabled(e)) continue;
				int[] b = box(mc, e);
				if (b[3] <= 0) continue;
				if (inside(mouseX, mouseY, b[0] + b[2] - HANDLE - 2, b[1] + b[3] - HANDLE - 2, HANDLE + 6, HANDLE + 6)) {
					grab = e; resizing = true;
				} else if (inside(mouseX, mouseY, b[0], b[1], b[2], b[3])) {
					grab = e; resizing = false; offX = mouseX - b[0]; offY = mouseY - b[1];
				}
			}
		}
		if (grab != null && down) {
			Config.Pos p = Siurak.config.pos(grab.name());
			int[] b = box(mc, grab);
			if (resizing) {
				p.scale = (float) Math.max(0.5, Math.min(3.0, (mouseX - b[0]) / (double) Math.max(1, b[4])));
			} else {
				p.x = Math.max(0, Math.min(1 - b[2] / (double) width, (mouseX - offX) / width));
				p.y = Math.max(0, Math.min(1 - b[3] / (double) height, (mouseY - offY) / height));
			}
		}
		if (!down && mouseWas && grab != null) {
			Siurak.config.save();
			grab = null;
		}
		mouseWas = down;

		// +/- skaluja element pod kursorem (albo ten, ktory trzymasz).
		boolean plus = win != 0 && (GLFW.glfwGetKey(win, GLFW.GLFW_KEY_EQUAL) == GLFW.GLFW_PRESS || GLFW.glfwGetKey(win, GLFW.GLFW_KEY_KP_ADD) == GLFW.GLFW_PRESS);
		boolean minus = win != 0 && (GLFW.glfwGetKey(win, GLFW.GLFW_KEY_MINUS) == GLFW.GLFW_PRESS || GLFW.glfwGetKey(win, GLFW.GLFW_KEY_KP_SUBTRACT) == GLFW.GLFW_PRESS);
		Hud.El hover = grab;
		for (Hud.El e : all) {
			if (hover != null || !Hud.enabled(e)) continue;
			int[] b = box(mc, e);
			if (b[3] > 0 && inside(mouseX, mouseY, b[0], b[1], b[2], b[3])) hover = e;
		}
		if (hover != null && ((plus && !plusWas) || (minus && !minusWas))) {
			Config.Pos p = Siurak.config.pos(hover.name());
			p.scale = Math.max(0.5F, Math.min(3F, p.scale + (plus ? 0.1F : -0.1F)));
			Siurak.config.save();
		}
		plusWas = plus;
		minusWas = minus;

		for (Hud.El e : all) {
			if (!Hud.enabled(e)) continue;
			int[] b = box(mc, e);
			if (b[3] <= 0) continue;
			Hud.place(g, e, () -> Hud.paint(mc, g, e, true));
			boolean active = e == hover;
			rect(g, b[0] - 1, b[1] - 1, b[2] + 2, b[3] + 2, active ? Theme.hot() : Theme.dark());
			g.fill(b[0] + b[2] - HANDLE, b[1] + b[3] - HANDLE, b[0] + b[2], b[1] + b[3], active ? Theme.hot() : Theme.accent());
			if (active) g.text(mc.font, e.label + "  " + Math.round(Siurak.config.pos(e.name()).scale * 100) + "%", b[0], Math.max(2, b[1] - 11), 0xFFFFFFFF, true);
		}
		g.centeredText(mc.font, "RAM CLIENT · edytor HUD", width / 2, 8, 0xFFFFFFFF);
		g.centeredText(mc.font, "Przeciągnij element · róg: rozmiar · + / − skaluje pod kursorem · prawy Shift: zamknij", width / 2, 20, 0xFFA0A0A8);
		super.extractRenderState(g, mouseX, mouseY, delta);
	}

	@Override
	public void onClose() {
		Siurak.config.save();
		super.onClose();
	}
}
