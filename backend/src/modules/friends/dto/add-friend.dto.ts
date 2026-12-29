import { IsNotEmpty, IsString, ValidateIf } from 'class-validator';

export class AddFriendDto {
  /** An Upsolve username, or a verified Codeforces handle. */
  @ValidateIf((body: AddFriendDto) => body.codeforcesHandle === undefined)
  @IsString()
  @IsNotEmpty()
  name?: string;

  /** What the field was called while only a Codeforces handle worked. */
  @ValidateIf((body: AddFriendDto) => body.name === undefined)
  @IsString()
  @IsNotEmpty()
  codeforcesHandle?: string;
}
