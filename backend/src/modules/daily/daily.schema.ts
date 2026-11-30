import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';
import { JUDGES, type ContestId, type Judge } from '../upsolve/schemas/judge';

/**
 * One judge's problem of a UTC day, the same for everyone. Stored the first
 * time the day is asked for and never changed: the catalogue it was drawn
 * from is rebuilt in memory on every machine, so it cannot be drawn twice.
 */
@Schema({ timestamps: false })
export class DailyProblem {
  /** UTC day key, YYYY-MM-DD. */
  @Prop({ required: true })
  day!: string;

  @Prop({ type: String, enum: JUDGES, required: true })
  judge!: Judge;

  @Prop({ type: SchemaTypes.Mixed, required: true })
  contestId!: ContestId;

  @Prop({ required: true })
  index!: string;

  @Prop({ required: true })
  name!: string;

  /** On the Codeforces scale; an estimate for AtCoder. */
  @Prop({ required: true })
  rating!: number;

  @Prop({ type: [String], default: [] })
  tags!: string[];

  @Prop({ required: true })
  url!: string;
}
export type DailyProblemDocument = HydratedDocument<DailyProblem>;
export const DailyProblemSchema = SchemaFactory.createForClass(DailyProblem);
// the first writer of a day wins; a second machine's pick is refused
DailyProblemSchema.index({ day: 1, judge: 1 }, { unique: true });

/** A day on which a member solved one of that day's problems, on that day. */
@Schema({ timestamps: false })
export class DailySolve {
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', required: true })
  user!: Types.ObjectId;

  @Prop({ required: true })
  day!: string;

  @Prop({ type: String, enum: JUDGES, required: true })
  judge!: Judge;

  /** When the judge accepted it, in milliseconds. */
  @Prop({ required: true })
  solvedAt!: number;
}
export type DailySolveDocument = HydratedDocument<DailySolve>;
export const DailySolveSchema = SchemaFactory.createForClass(DailySolve);
DailySolveSchema.index({ user: 1, day: 1 }, { unique: true });
