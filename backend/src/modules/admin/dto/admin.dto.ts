import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsIn,
  IsMongoId,
  IsString,
  MaxLength,
} from 'class-validator';

/** A member deleting their own account: both are typed again on purpose. */
export class DeleteAccountDto {
  @IsString()
  @MaxLength(64)
  username!: string;

  @IsString()
  @MaxLength(128)
  password!: string;
}

export class UpdateRoleDto {
  @IsMongoId()
  userId!: string;

  @IsIn(['admin', 'user'])
  role!: 'admin' | 'user';
}

export class SyncBatchDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsMongoId({ each: true })
  userIds!: string[];
}

export class LockBatchDto extends SyncBatchDto {
  @IsBoolean()
  locked!: boolean;
}
