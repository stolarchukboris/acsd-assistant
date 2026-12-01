import { type Interaction, TextChannel } from 'discord.js';
import bot from '../index.ts';
import type { Personnel, Training } from '../types/knex.ts';
import type { botCommand } from '../types/discord.ts';

export async function execute(interaction: Interaction<'cached'>) {
	if (!(interaction.isChatInputCommand() || interaction.isAutocomplete())) return;

	let command: botCommand<any> | undefined = bot.commands.get(interaction.commandName);

	if (!command) return bot.logger.error(`No command matching ${interaction.commandName} was found.`);

	const subcommandOption = interaction.options.getSubcommand(false);

	if (subcommandOption) {
		command = bot.subcommands.get(`${interaction.commandName}:${subcommandOption}`);

		if (!command) return bot.logger.error(`No subcommand matching ${subcommandOption} was found.`);
	}

	if (interaction.isChatInputCommand()) {
		const args = [];
		const commandUser = await bot.knex<Personnel>('personnel')
			.select('*')
			.where('discord_id', interaction.user.id)
			.first();

		if ((command.dev && interaction.user.id !== Bun.env.OWNER_ID)
			|| (command.highRank && !(commandUser && bot.highRanks.includes(commandUser.acsd_rank))))
				return await bot.sendContainer(interaction, 'accessDenied', 'You are not authorized to run this command.');

		if (command.auth && !commandUser) return await bot.sendContainer(interaction, 'accessDenied', 'You are not registered in the ACSD database.');

		args.push(commandUser);

		if (command.training) {
			await interaction.deferReply();

			const trainingAnnsChannelId = await bot.getSetting<'string'>('training_anns_ch_id', 'string', interaction);
			if (typeof trainingAnnsChannelId !== 'string') return;

			const channel = bot.channels.cache.get(trainingAnnsChannelId) as TextChannel;

			if (!channel) return await bot.sendContainer(interaction, 'error',
				'Training announcements channel setting is not configured correctly. Please contact the ACSD administration about this.')

			if (command.data.name !== 'schedule') {
				const id = interaction.options.getString('training_id', true);
				const training = await bot.knex<Training>('trainings')
					.select('*')
					.where('training_id', id)
					.first();

				if (!training)
					return await bot.sendContainer(interaction, 'notFound', `No scheduled training with ID \`${id}\` has been found in the databsae.`)

				const message = await channel.messages.fetch(training.message_id);

				args.push(training, message);
			} else args.push(channel);

			const trainingPingRoleId = await bot.getSetting<'string'>('training_ping_role_id', 'string', interaction);
			if (typeof trainingPingRoleId !== 'string') return;

			args.push(trainingPingRoleId);
		}

		try {
			await command.execute(interaction, ...args);
		} catch (error) {
			await bot.reportError(`An error has occured while executing a command interaction.\n${error}`);

			await bot.sendContainer(interaction, 'error', 'An error has occured while executing this command.')
		}
	} else if (interaction.isAutocomplete()) {
		try {
			await command.autocomplete!(interaction);
		} catch (error) {
			await bot.reportError(`An error has occured while executing an autocomplete interaction.\n${error}`);
		}
	}
}
