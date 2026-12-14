package pl.ramclient.menu;

import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.network.chat.TextComponent;
import org.lwjgl.glfw.GLFW;
import com.mojang.blaze3d.vertex.PoseStack;

/**
 * Edytor HUD (prawy Shift), jak w starym Featherze: przeciagnij element, zeby go przesunac,
 * uchwyt w prawym dolnym rogu zmienia rozmiar, a klawisze + i - skaluja element pod kursorem.
 * Mysz i klawisze czytamy wprost z GLFW, wiec dziala to tak samo na wszystkich wersjach.
 */
public class MenuScreen extends Screen {
	private static final int HANDLE = 7;
	private Config.El grab;
	private boolean resizing, mouseWas, plusWas, minusWas;
	private double offX, offY;

	static Component c(String s) { return new TextComponent(s); }

	public MenuScreen() { super(c("RAM Client")); }

	private static String label(Config.El e) { return e.label + ": " + (e.on ? "WŁ." : "WYŁ."); }

	private static Button button(int x, int y, int w, String label, Button.OnPress press) { return new Button(x, y, w, 20, c(label), press); }

	@Override
	protected void init() {
		int bw = 82, gap = 4, total = bw * 4 + gap * 3, x = (this.width - total) / 2, y = this.height - 50;
		for (int i = 0; i < Config.ALL.length; i++) {
			Config.El e = Config.ALL[i];
			this.addRenderableWidget(button(x + i * (bw + gap), y, bw, label(e), b -> { e.on = !e.on; Config.save(); b.setMessage(c(label(e))); }));
		}
		this.addRenderableWidget(button(this.width / 2 - bw - gap / 2, y + 24, bw, "Resetuj układ", b -> { Config.resetLayout(); Config.save(); }));
		this.addRenderableWidget(button(this.width / 2 + gap / 2, y + 24, bw, "Gotowe", b -> this.onClose()));
	}

	private int[] box(Minecraft mc, Config.El e) {
		int[] size = Hud.size(mc, e, true);
		return new int[] { (int) (e.x * this.width), (int) (e.y * this.height), Math.round(size[0] * e.scale), Math.round(size[1] * e.scale), size[0] };
	}

	private static boolean inside(double mx, double my, int x, int y, int w, int h) { return mx >= x && mx < x + w && my >= y && my < y + h; }

	private void frame(PoseStack ctx, int x, int y, int w, int h, int color) {
		Hud.rect(ctx, x, y, x + w, y + 1, color);
		Hud.rect(ctx, x, y + h - 1, x + w, y + h, color);
		Hud.rect(ctx, x, y, x + 1, y + h, color);
		Hud.rect(ctx, x + w - 1, y, x + w, y + h, color);
	}

	@Override
	public void render(PoseStack ps, int mx, int my, float dt) {
		draw(ps, mx, my);
		super.render(ps, mx, my, dt);
	}

	private void draw(PoseStack ctx, int mouseX, int mouseY) {
		Minecraft mc = Minecraft.getInstance();
		Hud.rect(ctx, 0, 0, this.width, this.height, 0x80050506);
		if (mc.player == null) return;
		Hud.tickFps();
		long win = GLFW.glfwGetCurrentContext();
		boolean down = win != 0 && GLFW.glfwGetMouseButton(win, GLFW.GLFW_MOUSE_BUTTON_LEFT) == GLFW.GLFW_PRESS;
		boolean overBar = mouseY >= this.height - 56;

		if (down && !mouseWas && !overBar) {
			for (int i = Config.ALL.length - 1; i >= 0 && grab == null; i--) {
				Config.El e = Config.ALL[i];
				if (!e.on) continue;
				int[] b = box(mc, e);
				if (b[3] <= 0) continue;
				if (inside(mouseX, mouseY, b[0] + b[2] - HANDLE - 2, b[1] + b[3] - HANDLE - 2, HANDLE + 6, HANDLE + 6)) { grab = e; resizing = true; }
				else if (inside(mouseX, mouseY, b[0], b[1], b[2], b[3])) { grab = e; resizing = false; offX = mouseX - b[0]; offY = mouseY - b[1]; }
			}
		}
		if (grab != null && down) {
			int[] b = box(mc, grab);
			if (resizing) grab.scale = (float) Math.max(0.5, Math.min(3.0, (mouseX - b[0]) / (double) Math.max(1, b[4])));
			else {
				grab.x = Math.max(0, Math.min(1 - b[2] / (double) this.width, (mouseX - offX) / this.width));
				grab.y = Math.max(0, Math.min(1 - b[3] / (double) this.height, (mouseY - offY) / this.height));
			}
		}
		if (!down && mouseWas && grab != null) { Config.save(); grab = null; }
		mouseWas = down;

		boolean plus = win != 0 && (GLFW.glfwGetKey(win, GLFW.GLFW_KEY_EQUAL) == GLFW.GLFW_PRESS || GLFW.glfwGetKey(win, GLFW.GLFW_KEY_KP_ADD) == GLFW.GLFW_PRESS);
		boolean minus = win != 0 && (GLFW.glfwGetKey(win, GLFW.GLFW_KEY_MINUS) == GLFW.GLFW_PRESS || GLFW.glfwGetKey(win, GLFW.GLFW_KEY_KP_SUBTRACT) == GLFW.GLFW_PRESS);
		Config.El hover = grab;
		for (Config.El e : Config.ALL) {
			if (hover != null || !e.on) continue;
			int[] b = box(mc, e);
			if (b[3] > 0 && inside(mouseX, mouseY, b[0], b[1], b[2], b[3])) hover = e;
		}
		if (hover != null && ((plus && !plusWas) || (minus && !minusWas))) {
			hover.scale = Math.max(0.5F, Math.min(3F, hover.scale + (plus ? 0.1F : -0.1F)));
			Config.save();
		}
		plusWas = plus;
		minusWas = minus;

		for (Config.El e : Config.ALL) {
			if (!e.on) continue;
			int[] b = box(mc, e);
			if (b[3] <= 0) continue;
			Hud.place(ctx, mc, e, () -> Hud.paint(ctx, mc, e, true));
			boolean active = e == hover;
			frame(ctx, b[0] - 1, b[1] - 1, b[2] + 2, b[3] + 2, active ? 0xFFFF3B4F : 0xFFA80D1F);
			Hud.rect(ctx, b[0] + b[2] - HANDLE, b[1] + b[3] - HANDLE, b[0] + b[2], b[1] + b[3], active ? 0xFFFF3B4F : 0xFFE0182D);
			if (active) Hud.text(ctx, mc, e.label + "  " + Math.round(e.scale * 100) + "%", b[0], Math.max(2, b[1] - 11), 0xFFFFFFFF);
		}
		Hud.text(ctx, mc, "RAM CLIENT · edytor HUD", this.width / 2 - mc.font.width("RAM CLIENT · edytor HUD") / 2, 8, 0xFFFFFFFF);
		String hint = "Przeciągnij element · róg: rozmiar · + / - skaluje · prawy Shift: zamknij";
		Hud.text(ctx, mc, hint, this.width / 2 - mc.font.width(hint) / 2, 20, 0xFFA0A0A8);
	}
}
