import { Module } from '@nestjs/common';
import { AlgoxController } from './algox.controller';
import { AlgoxService } from './algox.service';
import { GeminiService } from './gemini.service';

@Module({
  controllers: [AlgoxController],
  providers: [AlgoxService, GeminiService],
  exports: [AlgoxService],
})
export class AlgoxModule {}
