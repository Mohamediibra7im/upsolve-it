import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { ProblemsModule } from '../problems/problems.module';
import { DailyController } from './daily.controller';
import {
  DailyProblem,
  DailyProblemSchema,
  DailySolve,
  DailySolveSchema,
} from './daily.schema';
import { DailyService } from './daily.service';

@Module({
  imports: [
    AuthModule,
    ProblemsModule,
    MongooseModule.forFeature([
      { name: DailyProblem.name, schema: DailyProblemSchema },
      { name: DailySolve.name, schema: DailySolveSchema },
    ]),
  ],
  controllers: [DailyController],
  providers: [DailyService],
  exports: [DailyService],
})
export class DailyModule {}
