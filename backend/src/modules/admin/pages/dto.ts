import {
  ArrayMaxSize,
  ArrayNotEmpty,
  IsArray,
  IsIn,
  IsMongoId,
} from 'class-validator';
import { JUDGES, type Judge } from '../../upsolve/schemas/judge';

export class RefreshListDto {
  @IsIn(JUDGES)
  judge!: Judge;
}

export class EndSessionsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(500)
  @IsMongoId({ each: true })
  sessionIds!: string[];
}
