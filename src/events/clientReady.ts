import { managePendingLogs, manageOnDutyChats, trainingReminder, databaseCleanup, manageGameServerCache } from '../utils/worker.ts';
import bot from '../index.ts';
import { ActivityType, Client } from 'discord.js';

export const once = true;

export async function execute(client: Client<true>) {
	bot.logger.log('ACSD Assistant ready!');

	client.user.setPresence({ activities: [{ name: Bun.env.MODE === 'DEV' ? '⚠️ development mode, beware of bugs and crashes' : '<-- stupid clanker', type: ActivityType.Custom }] });

	if (Bun.env.ENABLE_BACKGROUND_WORKERS !== '1') return;

	async function mainLoop() {
		while (true) {
			try {
				await Promise.allSettled([
					databaseCleanup(),
					managePendingLogs(),
					trainingReminder()
				]);
			} catch (error) {
				await bot.reportError(`A background worker error has occured.\n${error}`);
			} finally {
				await Bun.sleep(2000);
			}
		}
	}

	async function vcLoop() {
		while (true) {
			try {
				await manageGameServerCache();
				await manageOnDutyChats();
			} catch (error) {
				await bot.reportError(`An error has occured while managing game chats.\n${error}`);
			} finally {
				await Bun.sleep(30_000);
			}
		}
	}

	mainLoop();
	vcLoop();
}
