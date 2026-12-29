import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { MULTI_LINE, trim } from '../announcements/dto/announcement.dto';
import { FEEDBACK_KINDS, type FeedbackKind } from './feedback.schema';

export const MESSAGE_MAX = 2000;

/** Typed by anyone and read by an admin, so it is held to plain text. */
export class FeedbackDto {
  @IsIn(FEEDBACK_KINDS)
  kind!: FeedbackKind;

  @Transform(trim)
  @IsString()
  @IsNotEmpty({ message: 'Write a message first.' })
  @MaxLength(MESSAGE_MAX, {
    message: `A message can be at most ${MESSAGE_MAX} characters.`,
  })
  @Matches(MULTI_LINE, { message: 'The message must be plain text.' })
  message!: string;

  /** A path on this site, without its query string. */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(/^\/(?!\/)[\w\-./~%:@]*$/)
  page?: string;

  @Transform((p) => trim(p) || undefined)
  @IsOptional()
  @IsEmail({}, { message: 'That email address does not look right.' })
  @MaxLength(254)
  email?: string;
}

export class FeedbackDoneDto {
  @IsBoolean()
  done!: boolean;
}
