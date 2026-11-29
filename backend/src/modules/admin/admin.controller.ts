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
import { AdminService, STAT_RANGES, type StatRange } from './admin.service';
import { UpdateRoleDto, SyncBatchDto } from './dto/admin.dto';

/** A date from a query string, or nothing when it is missing or not a date. */
const date = (value?: string) => {
  const d = value ? new Date(value) : null;
  return d && !Number.isNaN(d.getTime()) ? d : undefined;
};

@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @UseGuards(AuthGuard, AdminGuard)
  @Get('stats')
  async stats(@Query('days') days?: string) {
    const n = Number(days) as StatRange;
    return await this.admin.stats(STAT_RANGES.includes(n) ? n : 7);
  }

  /** Public — no auth required. Returns only the total user count. */
  @Get('users/count')
  async usersCount() {
    return await this.admin.getUserCount();
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Get('users')
  async users(@Query('page') page?: string, @Query('limit') limit?: string) {
    // limit=0 → return all (service caps at 5000 to bound the load).
    // A positive limit paginates; omitted defaults to all so the admin panel's
    // client-side table/search sees every user.
    const parsed = Number(limit);
    const effectiveLimit =
      Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 5000) : 0;
    return await this.admin.listUsers(page ? Number(page) : 1, effectiveLimit);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Patch('users')
  async updateRole(
    @Body() body: UpdateRoleDto,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.updateUserRole(current, body.userId, body.role);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Get('users/:userId/stats')
  async userStats(@Param('userId') userId: string) {
    return await this.admin.userStats(userId);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Post('users/:userId/sync')
  async syncUserRating(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.syncUserRating(current, userId);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Post('users/sync-batch')
  async syncBatchUserRatings(
    @Body() body: SyncBatchDto,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.syncBatchUserRatings(current, body.userIds);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Delete('users/:userId')
  async deleteUser(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.deleteUser(current, userId);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Patch('users/:userId/lock')
  async lockUser(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.setLocked(current, userId, true);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Post('users/:userId/sign-out')
  async signOutUser(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.signOut(current, userId);
  }

  @UseGuards(AuthGuard, AdminGuard)
  @Patch('users/:userId/unlock')
  async unlockUser(
    @Param('userId') userId: string,
    @CurrentUser() current: UserDocument,
  ) {
    return await this.admin.setLocked(current, userId, false);
  }

  @UseGuards(AuthGuard, AdminGuard)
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
