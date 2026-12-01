import { Module } from '@nestjs/common';
import { TabsController } from './tabs.controller.js';
import { TabsService } from './tabs.service.js';

@Module({
  controllers: [TabsController],
  providers: [TabsService],
})
export class TabsModule {}
