import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard } from '../../common/guards/auth.guard';
import { AdminGuard } from '../../common/guards/admin.guard';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { UserDocument } from '../auth/schemas/user.schema';
import { AdminService } from './admin.service';
import {
  LockBatchDto,
  LogKeepTimeDto,
  SyncBatchDto,
  UpdateRoleDto,
} from './dto/admin.dto';

/** A date from a query string, or nothing when it is missing or not a date. */
const date = (value?: string) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
};

@UseGuards(AuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Patch('users')
  async updateRole(
    @Body() body: UpdateRoleDto,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.updateUserRole(current, body.userId, body.role);
  }

  @Get('users/:userId/stats')
  async userStats(@Param('userId') userId: string) {
    return await this.admin.userStats(userId);
  }

  @Post('users/:userId/sync')
  async syncUserRating(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.syncUserRating(current, userId);
  }

  @Post('users/sync-batch')
  async syncBatchUserRatings(
    @Body() body: SyncBatchDto,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.syncBatchUserRatings(current, body.userIds);
  }

  @Post('users/lock-batch')
  async lockBatch(
    @Body() body: LockBatchDto,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.setLockedBatch(current, body.userIds, body.locked);
  }

  @Delete('users/:userId')
  async deleteUser(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.deleteUser(current, userId);
  }

  @Patch('users/:userId/lock')
  async lockUser(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.setLocked(current, userId, true);
  }

  @Post('users/:userId/sign-out')
  async signOutUser(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.signOut(current, userId);
  }

  @Patch('users/:userId/unlock')
  async unlockUser(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.setLocked(current, userId, false);
  }

  @Get('logs/keep')
  logKeepTime() {
    return this.admin.logKeepTime();
  }

  @Patch('logs/keep')
  setLogKeepTime(
    @Body() body: LogKeepTimeDto,
    @CurrentUser() current: UserDocument,
  ) {
    return this.admin.setLogKeepTime(current, body.days);
  }

  @Get('logs')
  async listLogs(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
    @Query('action') action?: string,
    @Query('entity') entity?: string,
    @Query('performedByHandle') performedByHandle?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    // a bad or huge number falls back to the default instead of a 500
    const int = (v: string | undefined, max: number) => {
      const n = Number.parseInt(v ?? '');
      return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : undefined;
    };
    return await this.admin.listLogs(
      int(limit, 200) || undefined,
      int(offset, Number.MAX_SAFE_INTEGER),
      {
        action,
        entity,
        performedByHandle,
        from: date(from),
        to: date(to),
      },
    );
  }
}
