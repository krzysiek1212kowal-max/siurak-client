package pl.siurak.mixin;

import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.llamalad7.mixinextras.injector.wrapoperation.WrapOperation;
import net.minecraft.client.MouseHandler;
import net.minecraft.client.player.LocalPlayer;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import pl.siurak.Siurak;

@Mixin(MouseHandler.class)
public class MouseMixin {
	// Freelook: mysz obraca kamere zamiast gracza. Punkt zaczepienia NIESPRAWDZONY dla 26.3.
	@WrapOperation(method = "turnPlayer", at = @At(value = "INVOKE", target = "Lnet/minecraft/client/player/LocalPlayer;turn(DD)V"))
	private void siurak$freelook(LocalPlayer player, double x, double y, Operation<Void> original) {
		if (!Siurak.freelook) {
			original.call(player, x, y);
			return;
		}
		Siurak.lookYaw += (float) x * 0.15F;
		Siurak.lookPitch = Math.max(-90F, Math.min(90F, Siurak.lookPitch + (float) y * 0.15F));
	}
}
