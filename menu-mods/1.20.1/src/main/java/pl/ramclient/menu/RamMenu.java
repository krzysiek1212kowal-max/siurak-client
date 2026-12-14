package pl.ramclient.menu;

import net.fabricmc.api.ClientModInitializer;
import net.fabricmc.fabric.api.client.event.lifecycle.v1.ClientTickEvents;
import net.fabricmc.fabric.api.client.rendering.v1.HudRenderCallback;
import net.minecraft.client.Minecraft;
import org.lwjgl.glfw.GLFW;

public class RamMenu implements ClientModInitializer {
	private static boolean was, warned;

	@Override
	public void onInitializeClient() {
		Config.load();
		HudRenderCallback.EVENT.register((ctx, delta) -> Hud.render(ctx));
		ClientTickEvents.END_CLIENT_TICK.register(RamMenu::tick);
		System.out.println("[RAM Client] menu zaladowane");
	}

	private static void tick(Minecraft mc) {
		try {
			long window = GLFW.glfwGetCurrentContext();
			boolean down = window != 0 && GLFW.glfwGetKey(window, GLFW.GLFW_KEY_RIGHT_SHIFT) == GLFW.GLFW_PRESS;
			if (down && !was) {
				if (mc.screen instanceof MenuScreen) mc.setScreen(null);
				else if (mc.screen == null && mc.player != null) mc.setScreen(new MenuScreen());
			}
			was = down;
		} catch (Throwable t) {
			if (!warned) { warned = true; System.err.println("[RAM Client] menu: " + t); }
		}
	}
}
