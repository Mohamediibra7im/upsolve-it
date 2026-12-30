import {
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../../common/guards/auth.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserDocument } from '../auth/schemas/user.schema';
import { AtcoderClaimsService } from './atcoder-claims.service';
import { AtcoderService } from './atcoder.service';

/**
 * AtCoder data for training sets. The browser asks here, not AtCoder Problems
 * directly, so one cached copy serves everyone and its request limit is kept.
 */
@Controller('atcoder')
export class AtcoderController {
  constructor(
    private readonly atcoder: AtcoderService,
    private readonly claims: AtcoderClaimsService,
  ) {}

  /** Every rated AtCoder task a set can draw from. */
  @UseGuards(AuthGuard)
  @Get('problems')
  // two thirds of a megabyte that changes twice a day
  @Header('Cache-Control', 'private, max-age=21600')
  async problems() {
    return { problems: await this.atcoder.trainingProblems() };
  }

  /**
   * The caller's own AtCoder submissions; none without an AtCoder username.
   * A running session passes its start as `since`, in seconds.
   */
  @UseGuards(AuthGuard)
  @Get('submissions')
  async submissions(
    @CurrentUser() user: UserDocument,
    @Query('since', new ParseIntPipe({ optional: true })) since?: number,
  ) {
    const handle = user.links?.atcoder?.trim() || null;
    return {
      handle,
      submissions: handle
        ? await this.atcoder.submissionsOf(handle, undefined, since)
        : [],
    };
  }

  /** Problems the caller says they solved, until AtCoder's own result is here. */
  @UseGuards(AuthGuard)
  @Get('claims')
  async claimed(@CurrentUser() user: UserDocument) {
    return await this.claims.list(user);
  }

  @UseGuards(AuthGuard)
  @Put('claims/:contestId/:index')
  async claim(
    @CurrentUser() user: UserDocument,
    @Param('contestId') contestId: string,
    @Param('index') index: string,
  ) {
    return await this.claims.add(user, contestId, index);
  }

  @UseGuards(AuthGuard)
  @Delete('claims/:contestId/:index')
  async unclaim(
    @CurrentUser() user: UserDocument,
    @Param('contestId') contestId: string,
    @Param('index') index: string,
  ) {
    return await this.claims.remove(user, contestId, index);
  }
}
