import { Module } from '@nestjs/common';
import { ConfigModule } from '../config/config.module';
import { Database } from './database.service';

@Module({ imports: [ConfigModule], providers: [Database], exports: [Database] })
export class DatabaseModule {}
