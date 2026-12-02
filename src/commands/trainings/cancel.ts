import { ChatInputCommandInteraction, Message, SlashCommandSubcommandBuilder } from 'discord.js';
import bot from '../../index.ts';
import type { Personnel, Training } from '../../types/knex.ts';

export const data = new SlashCommandSubcommandBuilder()
	.setName('cancel')
	.setDescription('Cancel a training.')
	.addStringOption(o => o
		.setName('training_id')
		.setDescription('The ID of a training to be cancelled.')
		.setMinLength(36)
		.setMaxLength(36)
		.setRequired(true)
	)
	.addStringOption(o => o
		.setName('reason')
		.setDescription('The reason for this training to be cancelled.')
		.setMaxLength(1024)
		.setRequired(true)
	)
	.addBooleanOption(o => o
		.setName('with_ping')
		.setDescription('Whether to ping the training anns role for this annoucement.')
		.setRequired(true)
	);

export const highRank = true;
export const training = true;

export async function execute(interaction: ChatInputCommandInteraction<'cached'>, _cmdUser: Personnel, training: Training, annsMessage: Message, role: string) {
	const reason = interaction.options.getString('reason', true);

	await bot.knex<Training>('trainings')
		.del()
		.where('training_id', training.training_id);

	if (annsMessage) await bot.sendContainer(annsMessage, bot.createContainerPayload({
		color: 'Red',
		allowedMentions: { parse: ['roles'] },
		sections: [{
			title: `${training.host_roblox_username}'s scheduled training has been cancelled.`,
			description: `${interaction.options.getBoolean('with_ping', true) ? `<@&${role}>\n` : ''}The training session is cancelled. Sorry for the inconvenience!`,
			thumbnailUrl: bot.logos.cross,
			fields: [{ name: 'Reason:', value: reason }]
		}]
	}));

	await bot.sendContainer(interaction, 'success', 'Successfully cancelled the training.');
}
