import { Module } from '@nestjs/common';
import { DashboardReadRepository } from './infrastructure/dashboard-read.repository.js';
import { DashboardController } from './presentation/dashboard.controller.js';

@Module({
  controllers: [DashboardController],
  providers: [DashboardReadRepository]
})
export class DashboardModule {}
