package pl.siurak.mixin;

import com.llamalad7.mixinextras.injector.wrapmethod.WrapMethod;
import com.llamalad7.mixinextras.injector.wrapoperation.Operation;
import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.FirstPersonHandsAndItemsRenderer;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.state.level.FirstPersonHandsAndItemsRenderState;
import net.minecraft.client.renderer.state.level.PlayerRenderState;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import org.spongepowered.asm.mixin.Mixin;
import pl.siurak.Siurak;

/** View model i mini totem. */
@Mixin(FirstPersonHandsAndItemsRenderer.class)
public class HandMixin {
	@WrapMethod(method = "submitArmWithItem")
	private void siurak$viewModel(PlayerRenderState playerState, FirstPersonHandsAndItemsRenderState state, float partialTicks,
			float xRot, InteractionHand hand, float attack, ItemStack stack, float inverseArmHeight, PoseStack pose,
			SubmitNodeCollector collector, int light, Operation<Void> original) {
		var c = Siurak.config;
		float side = hand == InteractionHand.MAIN_HAND ? 1F : -1F;
		float scale = c.handScale / 100F;
		if (c.miniTotem && stack.is(Items.TOTEM_OF_UNDYING)) scale *= 0.5F;
		pose.pushPose();
		pose.translate(side * c.handX / 100F, c.handY / 100F, c.handZ / 100F);
		// Skalowanie wokol typowej pozycji reki, zeby nie uciekala na srodek ekranu.
		pose.translate(side * 0.56F, -0.52F, -0.72F);
		pose.scale(scale, scale, scale);
		pose.translate(side * -0.56F, 0.52F, 0.72F);
		original.call(playerState, state, partialTicks, xRot, hand, attack, stack, inverseArmHeight, pose, collector, light);
		pose.popPose();
	}
}
