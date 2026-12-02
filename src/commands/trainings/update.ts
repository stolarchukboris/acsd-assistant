import { ChatInputCommandInteraction, ComponentType, Message, SlashCommandSubcommandBuilder } from 'discord.js';
import bot from '../../index.ts';
import type { Personnel, Training } from '../../types/knex.ts';

export const data = new SlashCommandSubcommandBuilder()
	.setName('update')
	.setDescription('Update training time.')
	.addStringOption(o => o
		.setName('training_id')
		.setDescription('The ID of the training to be updated.')
		.setMinLength(36)
		.setMaxLength(36)
		.setRequired(true)
	)
	.addIntegerOption(o => o
		.setName('new_time')
		.setDescription('New UNIX timestamp of this training.')
		.setRequired(true)
	)
	.addStringOption(o => o
		.setName('reason')
		.setDescription('The reason for this update.')
		.setRequired(true)
	)
	.addBooleanOption(o => o
		.setName('with_ping')
		.setDescription('Whether to ping training anns role for this announcement.')
		.setRequired(true)
	);

export const highRank = true;
export const training = true;

export async function execute(interaction: ChatInputCommandInteraction<'cached'>, _cmdUser: Personnel, training: Training, annsMessage: Message, role: string) {
	if (interaction.user.id !== training.host_discord_id)
		return await bot.sendContainer(interaction, 'error', 'Only the training host can update their training.');

	const newTime = interaction.options.getInteger('new_time', true);

	if (newTime === dateToUnix(training.starting_at))
		return await bot.sendContainer(interaction, 'warning', 'The training time has not been modified.');

	if (newTime <= unixNow()) return await bot.sendContainer(interaction, 'error', 'Cannot update the time to the past.');

	await bot.knex<Training>('trainings')
		.update({
			starting_at: new Date(newTime * 1000),
			is_reminded: false
		})
		.where('training_id', training.training_id);

	const containerData = annsMessage.components[0]?.toJSON();

	if (!containerData) return await bot.sendContainer(interaction, 'error', 'No message container data found. Does the announcement message even exist?');

	if (containerData.type === ComponentType.Container)
		if (containerData.components[2]?.type === ComponentType.TextDisplay)
			containerData.components[2].content = `## A training has been scheduled on <t:${newTime}:F>.`;

	await annsMessage.edit({
		allowedMentions: { parse: ['roles'] },
		flags: 'IsComponentsV2',
		components: [containerData]
	});

	await bot.sendContainer(annsMessage, bot.createContainerPayload({
		allowedMentions: { parse: ['roles'] },
		color: 'Blurple',
		sections: [{
			title: 'Training rescheduled.',
			description: `${interaction.options.getBoolean('with_ping', true) ? `<@&${role}>` : ''}
${training.host_roblox_username}'s training has been rescheduled to <t:${newTime}:F>. Please update your availability accordingly.`,
			fields: [{ name: 'Reason:', value: interaction.options.getString('reason', true) }]
		}]
	}));

	await bot.sendContainer(interaction, 'success', {
		sections: [{
			description: 'Successfully updated the training time.',
			fields: [
				{ name: 'Old time:', value: `<t:${dateToUnix(training.starting_at)}:F>` },
				{ name: 'New time:', value: `<t:${newTime}:F>` },
				{ name: 'Training ID:', value: training.training_id }
			]
		}]
	});
}
