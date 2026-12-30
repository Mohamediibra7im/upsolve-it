import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model } from 'mongoose';
import { fetchAtcoderCatalog } from '../../common/utils/atcoder-api';
import type { UserDocument } from '../auth/schemas/user.schema';
import { AtcoderClaim } from './atcoder-claim.schema';

/** The problems a member says they solved on AtCoder. See `AtcoderClaim`. */
@Injectable()
export class AtcoderClaimsService {
  constructor(
    @InjectModel(AtcoderClaim.name)
    private readonly claims: Model<AtcoderClaim>,
  ) {}

  async list(user: UserDocument) {
    const claims = await this.claims
      .find({ user: user._id })
      .select('-_id contestId index')
      .lean();
    return { claims };
  }

  /** Only a task AtCoder has, which also bounds how many one member can keep. */
  async add(user: UserDocument, contestId: string, index: string) {
    if (!user.links?.atcoder?.trim())
      throw new BadRequestException(
        'Add your AtCoder username in Settings first.',
      );
    const { problems } = await fetchAtcoderCatalog();
    const known = [...problems.values()].some(
      (p) => p.contestId === contestId && p.index === index,
    );
    if (!known) throw new NotFoundException('AtCoder has no such problem.');
    const claim = { user: user._id, contestId, index };
    await this.claims.updateOne(claim, {}, { upsert: true });
    return await this.list(user);
  }

  async remove(user: UserDocument, contestId: string, index: string) {
    await this.claims.deleteOne({ user: user._id, contestId, index });
    return await this.list(user);
  }
}
