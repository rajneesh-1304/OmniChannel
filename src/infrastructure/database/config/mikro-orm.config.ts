import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { Migrator } from '@mikro-orm/migrations';
import { defineConfig, PostgreSqlDriver } from '@mikro-orm/postgresql';
import { ConnectedAccountEntity } from '../entities/connected-account.entity';
import { NotificationEntity } from '../entities/notification.entity';
import { OrganizationEntity } from '../entities/organization.entity';
import { UserEntity } from '../entities/users.entity';

export const createDatabaseConfig = (configService: ConfigService) => {
  const isSslEnabled = configService.get<string>('DB_SSL') === 'true';

  return defineConfig({
    driver: PostgreSqlDriver,
    dbName: configService.get<string>('DB_NAME', 'postgres'),
    host: configService.get<string>('DB_HOST', 'localhost'),
    port: Number(configService.get<string | number>('DB_PORT', 5432)),
    user: configService.get<string>('DB_USER', 'postgres'),
    password: configService.get<string>('DB_PASSWORD', ''),
    ...(isSslEnabled
      ? {
          driverOptions: {
            ssl: {
              rejectUnauthorized:
                configService.get<string>('DB_SSL_REJECT_UNAUTHORIZED') ===
                'true',
            },
          },
        }
      : {}),

    entities: [
      ConnectedAccountEntity,
      UserEntity,
      OrganizationEntity,
      NotificationEntity,
    ],

    debug: configService.get<string>('NODE_ENV') !== 'production',
    preferTs: false,
    extensions: [Migrator],

    migrations: {
      tableName: 'micro_orm_migrations',
      path: 'dist/infrastructure/database/migrations',
      pathTs: 'src/infrastructure/database/migrations',
      transactional: true,
      dropTables: false,
      snapshot: false,
      fileName: (timestamp, name) =>
        name ? `Migration${timestamp}_${name}` : `Migration${timestamp}`,
    },

    seeder: {
      defaultSeeder: 'DatabaseSeeder',
      path: 'dist/infrastructure/database/seeders',
      pathTs: 'src/infrastructure/database/seeders',
      fileName: (className) => className,
    },
  });
};

const databaseConfig = createDatabaseConfig(new ConfigService());

export default databaseConfig;
