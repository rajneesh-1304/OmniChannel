import { Options } from '@mikro-orm/core';
import { MikroORM } from '@mikro-orm/postgresql';
import databaseConfig from './config/mikro-orm.config';

async function run(): Promise<void> {
  const [, , command, ...args] = process.argv;

  if (!command) {
    console.error(
      'Usage: migrate.ts <create|up|down|pending|schema:update> [options]',
    );
    process.exit(1);
  }

  const orm = await MikroORM.init(databaseConfig as unknown as Options);

  try {
    const migrator = orm.migrator;

    switch (command) {
      case 'create': {
        const blank = args.includes('--blank');
        const initial = args.includes('--initial');
        const name = args.find((arg) => !arg.startsWith('--'));
        const result = await migrator.create(undefined, blank, initial, name);
        console.log('Migration created:', result.fileName);
        break;
      }

      case 'up': {
        const executed = await migrator.up();
        console.log(
          executed.length > 0
            ? `Executed ${executed.length} migration(s): ${executed.map((m) => m.name).join(', ')}`
            : 'No pending migrations to execute.',
        );
        break;
      }

      case 'down': {
        const toIndex = args.indexOf('--to');
        const to = toIndex !== -1 ? args[toIndex + 1] : undefined;
        const reverted = await migrator.down(
          to !== undefined ? { to: to === '0' ? 0 : to } : undefined,
        );
        console.log(
          reverted.length > 0
            ? `Reverted ${reverted.length} migration(s): ${reverted.map((m) => m.name).join(', ')}`
            : 'No migrations reverted.',
        );
        break;
      }

      case 'pending': {
        const pending = await migrator.getPending();
        console.log(
          pending.length > 0
            ? `Pending migrations: ${pending.map((m) => m.name).join(', ')}`
            : 'No pending migrations.',
        );
        break;
      }

      case 'schema:update': {
        await orm.schema.update();
        console.log('Database schema updated.');
        break;
      }

      default:
        console.error(`Unknown command: ${command}`);
        process.exitCode = 1;
    }
  } finally {
    await orm.close(true);
  }
}

run().catch((err) => {
  console.error('Migration command failed:', err);
  process.exit(1);
});
