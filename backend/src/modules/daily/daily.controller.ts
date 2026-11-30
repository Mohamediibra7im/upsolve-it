import { Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { IsOptional, Matches } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthGuard } from '../../common/guards/auth.guard';
import type { UserDocument } from '../auth/schemas/user.schema';
import { DailyService } from './daily.service';

export class DailyQueryDto {
  /** An earlier UTC day to look at, YYYY-MM-DD. Without one: today. */
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'day must be YYYY-MM-DD' })
  day?: string;
}

/** The problems of the day and the streak kept by solving one each day. */
@UseGuards(AuthGuard)
@Controller('daily')
export class DailyController {
  constructor(private readonly daily: DailyService) {}

  @Get()
  overview(@CurrentUser() user: UserDocument, @Query() query: DailyQueryDto) {
    return this.daily.overview(user._id.toString(), query.day);
  }

  /** Asks the judges whether the member solved a problem of the day. Rate limited. */
  @Post('check')
  check(@CurrentUser() user: UserDocument) {
    return this.daily.check({
      id: user._id.toString(),
      codeforces: user.codeforcesHandle || undefined,
      atcoder: user.links?.atcoder || undefined,
    });
  }
}
