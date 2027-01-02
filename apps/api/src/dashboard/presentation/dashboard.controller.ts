import {
  BadRequestException,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  Query
} from '@nestjs/common';
import {
  dashboardModuleSchema,
  dashboardQuerySchema
} from '@kinetik/contracts';
import { DashboardReadRepository } from '../infrastructure/dashboard-read.repository.js';

@Controller('dashboard')
export class DashboardController {
  constructor(
    @Inject(DashboardReadRepository)
    private readonly repository: DashboardReadRepository
  ) {}

  @Get(':module')
  @Header('Cache-Control', 'no-store')
  read(@Param('module') module: string, @Query() query: unknown) {
    const section = dashboardModuleSchema.safeParse(module);
    const filters = dashboardQuerySchema.safeParse(query);
    if (!section.success || !filters.success)
      throw new BadRequestException('Consulta de Inicio inválida.');
    return this.repository.read(section.data, filters.data);
  }
}
