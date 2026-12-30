import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { SchemaTypes, Types } from 'mongoose';

/** Two days: many times longer than a result has been seen to take. */
const CLAIM_TTL_SECONDS = 48 * 60 * 60;

/**
 * An AtCoder problem a member says they solved, while the real result is on
 * its way: AtCoder Problems can take hours to collect it. Only a mark in the
 * Problems list. Nothing that counts (streaks, sessions, the queue,
 * statistics) may read this, because nobody has checked it.
 */
@Schema({ timestamps: false })
export class AtcoderClaim {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  user!: Types.ObjectId;

  @Prop({ required: true })
  contestId!: string;

  @Prop({ required: true })
  index!: string;

  @Prop({ type: Date, default: Date.now })
  createdAt!: Date;
}

export const AtcoderClaimSchema = SchemaFactory.createForClass(AtcoderClaim);
AtcoderClaimSchema.index({ user: 1, contestId: 1, index: 1 }, { unique: true });
// Mongo removes it: by then the real result is here, or there is none.
AtcoderClaimSchema.index(
  { createdAt: 1 },
  { expireAfterSeconds: CLAIM_TTL_SECONDS },
);
