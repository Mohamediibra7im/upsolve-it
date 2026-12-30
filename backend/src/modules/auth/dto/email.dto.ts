import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';

export class EmailDto {
  @IsEmail({}, { message: 'Enter a full email address, like you@example.com.' })
  @MaxLength(254)
  email!: string;
}

export class ChangeEmailDto extends EmailDto {
  @IsString()
  @MaxLength(128)
  password!: string;
}

export class EmailCodeDto {
  @Matches(/^\d{6}$/, { message: 'The code is the 6 digits from the email.' })
  code!: string;
}

export class ConnectCodeforcesDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_.-]{3,24}$/, {
    message: 'That does not look like a Codeforces handle.',
  })
  handle!: string;

  /** Asked of members: a proven Codeforces handle can reset the password. */
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;
}

export class ConnectAtcoderDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_]{3,16}$/, {
    message: 'An AtCoder handle is 3 to 16 letters, digits or underscores.',
  })
  handle!: string;
}

export class JudgeDto {
  @IsIn(['codeforces', 'atcoder'])
  judge!: 'codeforces' | 'atcoder';
}

export class RemoveHandleDto extends JudgeDto {
  @IsOptional()
  @IsString()
  @MaxLength(128)
  password?: string;
}
