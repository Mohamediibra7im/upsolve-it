import { IsIn } from 'class-validator';
import { JUDGES, type Judge } from '../../upsolve/schemas/judge';

export class RefreshListDto {
  @IsIn(JUDGES)
  judge!: Judge;
}
