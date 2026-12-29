import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { AdminGuard } from '../../../common/guards/admin.guard';
import { AuthGuard } from '../../../common/guards/auth.guard';
import type { UserDocument } from '../../auth/schemas/user.schema';
import { RemindersService } from '../../reminders/reminders.service';
import { ProblemRefDto } from '../../upsolve/dto/upsolve-problem.dto';
import { EndSessionsDto, RefreshListDto } from './dto';
import { AdminPeopleService } from './people.service';
import { AdminSystemService, PERIODS, type Period } from './system.service';
import {
  AdminTrainingService,
  SESSION_VIEWS,
  type SessionView,
} from './training.service';

/** One of the values a page offers, or the first when the address says something else. */
const pick = <T>(allowed: readonly T[], value: unknown): T =>
  allowed.includes(value as T) ? (value as T) : allowed[0];
const pageOf = (page?: string) =>
  Math.min(Math.max(Number.parseInt(page ?? '') || 1, 1), 10_000);

/** What the pages of the admin area read, and the few things they can do. */
@UseGuards(AuthGuard, AdminGuard)
@Controller('admin')
export class AdminPagesController {
  constructor(
    private readonly people: AdminPeopleService,
    private readonly training: AdminTrainingService,
    private readonly system: AdminSystemService,
    private readonly reminders: RemindersService,
  ) {}

  @Get('today')
  today(@Query('days') days?: string) {
    return this.system.today(pick<Period>(PERIODS, Number(days)));
  }

  @Get('users')
  users() {
    return this.people.list();
  }

  @Get('users/:userId')
  user(@Param('userId') userId: string) {
    return this.people.user(userId);
  }

  @Post('users/:userId/resend-email')
  resendEmail(
    @Param('userId') userId: string,
    @CurrentUser() admin: UserDocument,
  ) {
    return this.people.resendEmail(admin, userId);
  }

  @Get('stuck')
  stuck(@Query('kind') kind?: string, @Query('page') page?: string) {
    return this.people.stuck(
      pick(['email', 'session'] as const, kind),
      pageOf(page),
    );
  }

  @Get('security')
  security() {
    return this.people.security();
  }

  @Get('sessions')
  sessions(@Query('view') view?: string, @Query('page') page?: string) {
    return this.training.sessions(
      pick<SessionView>(SESSION_VIEWS, view),
      pageOf(page),
    );
  }

  // two routes on purpose: a request without ids must never mean "all"
  @Post('sessions/end-chosen')
  endChosen(@Body() body: EndSessionsDto, @CurrentUser() admin: UserDocument) {
    return this.training.endChosen(admin, body.sessionIds);
  }

  @Post('sessions/end-open')
  endAllOpen(@CurrentUser() admin: UserDocument) {
    return this.training.endAllOpen(admin);
  }

  @Post('sessions/:id/end')
  endSession(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @CurrentUser() admin: UserDocument,
  ) {
    return this.training.endSession(admin, id);
  }

  @Get('rooms')
  rooms() {
    return this.training.roomList();
  }

  @Get('daily')
  daily(@Query('day') day?: string) {
    return this.training.daily(
      /^\d{4}-\d{2}-\d{2}$/.test(day ?? '') ? day : undefined,
    );
  }

  @Get('problems')
  insights(@Query('days') days?: string) {
    return this.training.insights(pick([30, 7, 90], Number(days)));
  }

  @Post('problems/clear-statement')
  clearStatement(
    @Body() body: ProblemRefDto,
    @CurrentUser() admin: UserDocument,
  ) {
    return this.training.clearStatement(admin, body);
  }

  @Get('health')
  health() {
    return this.system.health();
  }

  @Post('health/refresh')
  refreshList(@Body() body: RefreshListDto) {
    return this.system.refreshList(body.judge);
  }

  @Get('reminders')
  reminderRuns() {
    return this.reminders.overview();
  }

  @Post('reminders/run')
  runReminders() {
    return this.reminders.startNow();
  }
}
