import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { AppConfig } from '../config/app.config';
import { initializeDemo } from './demo';

@Injectable()
export class Database
  extends DataSource
  implements OnModuleInit, OnModuleDestroy
{
  constructor(private readonly config: AppConfig) {
    super({ type: 'postgres', url: config.databaseUrl, synchronize: false });
  }

  async onModuleInit() {
    await this.initialize();
    if (this.config.demo) await this.transaction(initializeDemo);
  }

  async onModuleDestroy() {
    if (this.isInitialized) await this.destroy();
  }
}
