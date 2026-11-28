import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ChatsController } from './chats.controller';
import { ChatsService } from './chats.service';
import { CompletionsController } from './completions.controller';
import { ChatMessage } from './entities/chat-message.entity';
import { Chat } from './entities/chat.entity';

@Module({
  imports: [TypeOrmModule.forFeature([Chat, ChatMessage])],
  controllers: [ChatsController, CompletionsController],
  providers: [ChatsService],
})
export class ChatsModule {}
