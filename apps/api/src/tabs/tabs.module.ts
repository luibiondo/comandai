import { Module } from '@nestjs/common';
import { EventsModule } from '../events/events.module.js';
import { TabClosingService } from './tab-closing.service.js';
import { TabItemsService } from './tab-items.service.js';
import { TabsController } from './tabs.controller.js';
import { TabsService } from './tabs.service.js';

@Module({
  imports: [EventsModule],
  controllers: [TabsController],
  providers: [TabsService, TabItemsService, TabClosingService],
})
export class TabsModule {}
