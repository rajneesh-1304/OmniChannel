import {
  Global,
  Inject,
  MiddlewareConsumer,
  Module,
  NestModule,
  OnModuleDestroy,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EntityManager,
  MikroORM,
  Options,
  RequestContext,
} from '@mikro-orm/core';
import { createDatabaseConfig } from './config/mikro-orm.config';

@Global()
@Module({
  providers: [
    {
      provide: MikroORM,
      inject: [ConfigService],
      useFactory: async (configService: ConfigService): Promise<MikroORM> => {
        return MikroORM.init(
          createDatabaseConfig(configService) as unknown as Options,
        );
      },
    },
    {
      provide: EntityManager,
      inject: [MikroORM],
      useFactory: (orm: MikroORM): EntityManager => orm.em,
    },
  ],
  exports: [MikroORM, EntityManager],
})
export class DatabaseModule implements NestModule, OnModuleDestroy {
  constructor(@Inject(MikroORM) private readonly orm: MikroORM) {}

  configure(consumer: MiddlewareConsumer): void {
    consumer
      .apply((_req: unknown, _res: unknown, next: () => void) => {
        RequestContext.create(this.orm.em, next);
      })
      .forRoutes('*');
  }

  async onModuleDestroy(): Promise<void> {
    await this.orm?.close();
  }
}
