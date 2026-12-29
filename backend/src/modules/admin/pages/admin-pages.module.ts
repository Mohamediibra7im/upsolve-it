import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import {
  Announcement,
  AnnouncementSchema,
} from '../../announcements/schemas/announcement.schema';
import { AuditLogsModule } from '../../audit-logs/audit-logs.module';
import {
  AuditLog,
  AuditLogSchema,
} from '../../audit-logs/schemas/audit-log.schema';
import { AuthModule } from '../../auth/auth.module';
import {
  RefreshToken,
  RefreshTokenSchema,
} from '../../auth/schemas/refresh-token.schema';
import { User, UserSchema } from '../../auth/schemas/user.schema';
import {
  DailyProblem,
  DailyProblemSchema,
  DailySolve,
  DailySolveSchema,
} from '../../daily/daily.schema';
import { FeedbackModule } from '../../feedback/feedback.module';
import { HealthModule } from '../../health/health.module';
import { PresenceModule } from '../../presence/presence.module';
import {
  ProblemStatement,
  ProblemStatementSchema,
} from '../../problems/problem-statement.schema';
import { ProblemsModule } from '../../problems/problems.module';
import { RemindersModule } from '../../reminders/reminders.module';
import { Room, RoomSchema } from '../../rooms/schemas/room.schema';
import {
  Training,
  TrainingSchema,
} from '../../trainings/schemas/training.schema';
import {
  UpsolvedProblem,
  UpsolvedProblemSchema,
} from '../../upsolve/schemas/upsolved-problem.schema';
import { AdminModule } from '../admin.module';
import { AdminPagesController } from './admin-pages.controller';
import { AdminPeopleService } from './people.service';
import { AdminSystemService } from './system.service';
import { AdminTrainingService } from './training.service';

/**
 * The reading side of the admin area. Apart from AdminModule, which other
 * modules import: this one looks into nearly all of them, and nothing
 * imports it.
 */
@Module({
  imports: [
    AdminModule,
    AuthModule,
    AuditLogsModule,
    FeedbackModule,
    HealthModule,
    PresenceModule,
    ProblemsModule,
    RemindersModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Training.name, schema: TrainingSchema },
      { name: UpsolvedProblem.name, schema: UpsolvedProblemSchema },
      { name: RefreshToken.name, schema: RefreshTokenSchema },
      { name: AuditLog.name, schema: AuditLogSchema },
      { name: Announcement.name, schema: AnnouncementSchema },
      { name: DailyProblem.name, schema: DailyProblemSchema },
      { name: DailySolve.name, schema: DailySolveSchema },
      { name: ProblemStatement.name, schema: ProblemStatementSchema },
      { name: Room.name, schema: RoomSchema },
    ]),
  ],
  controllers: [AdminPagesController],
  providers: [AdminPeopleService, AdminTrainingService, AdminSystemService],
})
export class AdminPagesModule {}
