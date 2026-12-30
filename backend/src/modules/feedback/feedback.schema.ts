import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, SchemaTypes, Types } from 'mongoose';

export const FEEDBACK_KINDS = ['bug', 'idea', 'question'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

/** One message sent from the site's own form. Plain text, never rendered as HTML. */
@Schema({ timestamps: { createdAt: true, updatedAt: false } })
export class Feedback {
  @Prop({ type: String, enum: FEEDBACK_KINDS, required: true })
  kind!: FeedbackKind;

  @Prop({ required: true })
  message!: string;

  /** The page it was sent from: a path on this site. */
  @Prop({ default: '' })
  page!: string;

  /** The member who sent it; null for a visitor. */
  @Prop({ type: SchemaTypes.ObjectId, ref: 'User', default: null })
  user!: Types.ObjectId | null;

  /** Where a visitor wants the answer, if they said. */
  @Prop({ type: String, default: null })
  email!: string | null;

  @Prop({ default: false })
  done!: boolean;

  /** Our answer, in Markdown. Only a member has one: it is read on the site. */
  @Prop({ type: String, default: null })
  reply!: string | null;

  @Prop({ type: Date, default: null })
  repliedAt!: Date | null;

  /** When the member opened the answer. */
  @Prop({ type: Date, default: null })
  seenAt!: Date | null;

  createdAt!: Date;
}

export type FeedbackDocument = HydratedDocument<Feedback>;
export const FeedbackSchema = SchemaFactory.createForClass(Feedback);
FeedbackSchema.index({ done: 1, createdAt: -1 });
FeedbackSchema.index({ user: 1, repliedAt: -1 });
