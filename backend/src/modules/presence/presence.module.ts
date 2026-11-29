import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { User, UserSchema } from '../auth/schemas/user.schema';
import {
  Friendship,
  FriendshipSchema,
} from '../friends/schemas/friendship.schema';
import { PresenceService } from './presence.service';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: User.name, schema: UserSchema },
      { name: Friendship.name, schema: FriendshipSchema },
    ]),
  ],
  providers: [PresenceService],
  exports: [PresenceService],
})
export class PresenceModule {}
