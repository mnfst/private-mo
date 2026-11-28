import { join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { ServeStaticModule } from '@nestjs/serve-static';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatsModule } from './chats/chats.module';
import { HealthModule } from './health/health.module';
import { ManifestModule } from './manifest/manifest.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        url: config.getOrThrow<string>('DATABASE_URL'),
        autoLoadEntities: true,
        // Hackathon shortcut: schema follows the entities. Replace with migrations after the demo.
        synchronize: true,
      }),
    }),
    ServeStaticModule.forRoot({
      rootPath: process.env.WEB_DIST ?? join(__dirname, '..', '..', 'web', 'dist'),
      exclude: ['/api/{*path}'],
    }),
    ManifestModule,
    ChatsModule,
    HealthModule,
  ],
})
export class AppModule {}
