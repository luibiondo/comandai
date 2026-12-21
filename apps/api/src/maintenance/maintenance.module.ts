import { Module } from '@nestjs/common';
import { RefreshTokenCleanup } from './refresh-token-cleanup.js';

@Module({
  providers: [RefreshTokenCleanup],
  exports: [RefreshTokenCleanup],
})
export class MaintenanceModule {}
