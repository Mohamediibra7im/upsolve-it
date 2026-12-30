import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { Types } from 'mongoose';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AdminGuard } from '../../common/guards/admin.guard';
import { AuthGuard } from '../../common/guards/auth.guard';
import { OptionalAuthGuard } from '../../common/guards/optional-auth.guard';
import type { UserDocument } from '../auth/schemas/user.schema';
import { FeedbackDoneDto, FeedbackDto, FeedbackReplyDto } from './feedback.dto';
import { FeedbackService } from './feedback.service';

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  /** No account needed. Rate limited by RateLimiterGuard. */
  @UseGuards(OptionalAuthGuard)
  @Post()
  add(@Body() body: FeedbackDto, @CurrentUser() user: UserDocument | null) {
    return this.feedback.add(body, user);
  }

  /** What we answered this member, newest first. */
  @UseGuards(AuthGuard)
  @Get('replies')
  replies(@CurrentUser() user: UserDocument) {
    return this.feedback.replies(user._id);
  }

  @UseGuards(AuthGuard)
  @Post('replies/:id/read')
  read(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @CurrentUser() user: UserDocument,
  ) {
    return this.feedback.read(id, user._id);
  }
}

@UseGuards(AuthGuard, AdminGuard)
@Controller('admin/feedback')
export class AdminFeedbackController {
  constructor(private readonly feedback: FeedbackService) {}

  @Get()
  list(
    @Query('done') done?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.feedback.list(
      done === '1',
      Math.min(Math.max(Number.parseInt(limit ?? '') || 20, 1), 100),
      Math.max(Number.parseInt(offset ?? '') || 0, 0),
    );
  }

  @Patch(':id')
  setDone(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() body: FeedbackDoneDto,
  ) {
    return this.feedback.setDone(id, body.done);
  }

  @Put(':id/reply')
  reply(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() body: FeedbackReplyDto,
    @CurrentUser() admin: UserDocument,
  ) {
    return this.feedback.reply(id, body.reply, admin);
  }

  @Delete(':id')
  remove(@Param('id', ParseObjectIdPipe) id: Types.ObjectId) {
    return this.feedback.remove(id);
  }
}
