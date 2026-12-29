import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import type { UserDocument } from '../auth/schemas/user.schema';
import type { FeedbackDto } from './feedback.dto';
import { Feedback, type FeedbackDocument } from './feedback.schema';

@Injectable()
export class FeedbackService {
  constructor(
    @InjectModel(Feedback.name)
    private readonly model: Model<FeedbackDocument>,
  ) {}

  async add(dto: FeedbackDto, user: UserDocument | null) {
    await this.model.create({
      kind: dto.kind,
      message: dto.message,
      page: dto.page ?? '',
      user: user?._id ?? null,
      // a member is answered at the account's own address
      email: user ? null : (dto.email ?? null),
    });
    return { message: 'Thank you. We read every message.' };
  }

  async list(done: boolean, limit: number, offset: number) {
    const [messages, open, closed] = await Promise.all([
      this.model
        .find({ done })
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .populate(
          'user',
          'username codeforcesHandle avatar glyphAvatar rating email',
        )
        .lean(),
      this.model.countDocuments({ done: false }),
      this.model.countDocuments({ done: true }),
    ]);
    return { messages, open, closed, limit, offset };
  }

  /** How many wait for an answer, and the oldest of them. */
  async waiting() {
    const [count, oldest] = await Promise.all([
      this.model.countDocuments({ done: false }),
      this.model
        .findOne({ done: false })
        .sort({ createdAt: 1 })
        .select('message createdAt')
        .lean(),
    ]);
    return { count, since: oldest?.createdAt ?? null };
  }

  async setDone(id: Types.ObjectId, done: boolean) {
    const { matchedCount } = await this.model.updateOne(
      { _id: id },
      { $set: { done } },
    );
    if (!matchedCount) throw new NotFoundException('Message not found');
    return { done };
  }

  async remove(id: Types.ObjectId) {
    const { deletedCount } = await this.model.deleteOne({ _id: id });
    if (!deletedCount) throw new NotFoundException('Message not found');
    return { message: 'Message deleted' };
  }
}
