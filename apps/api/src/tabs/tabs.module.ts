import { Module } from '@nestjs/common';
import { TabClosingService } from './tab-closing.service.js';
import { TabItemsService } from './tab-items.service.js';
import { TabsController } from './tabs.controller.js';
import { TabsService } from './tabs.service.js';

@Module({
  controllers: [TabsController],
  providers: [TabsService, TabItemsService, TabClosingService],
})
export class TabsModule {}
