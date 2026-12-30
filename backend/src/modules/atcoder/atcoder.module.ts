import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { AtcoderClaim, AtcoderClaimSchema } from './atcoder-claim.schema';
import { AtcoderClaimsService } from './atcoder-claims.service';
import { AtcoderController } from './atcoder.controller';
import { AtcoderService } from './atcoder.service';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: AtcoderClaim.name, schema: AtcoderClaimSchema },
    ]),
  ],
  controllers: [AtcoderController],
  providers: [AtcoderService, AtcoderClaimsService],
  exports: [AtcoderService],
})
export class AtcoderModule {}
