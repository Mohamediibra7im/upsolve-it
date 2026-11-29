import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { User, UserSchema } from '../auth/schemas/user.schema';
import { Training, TrainingSchema } from '../trainings/schemas/training.schema';
import {
  UpsolvedProblem,
  UpsolvedProblemSchema,
} from '../upsolve/schemas/upsolved-problem.schema';
import { PresenceModule } from '../presence/presence.module';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { TransactionsModule } from '../../common/database/transactions.module';

@Module({
  imports: [
    AuthModule,
    PresenceModule,
    AuditLogsModule,
    TransactionsModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Training.name, schema: TrainingSchema },
      { name: UpsolvedProblem.name, schema: UpsolvedProblemSchema },
    ]),
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
