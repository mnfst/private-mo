import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Query } from '@nestjs/common';
import { OwnerId } from '../common/owner';
import { ChatsService } from './chats.service';
import { RenameChatDto } from './dto/completion.dto';

@Controller('chats')
export class ChatsController {
  constructor(private readonly chats: ChatsService) {}

  @Get()
  list(@OwnerId() ownerId: string, @Query('page', new ParseIntPipe({ optional: true })) page?: number) {
    return this.chats.list(ownerId, page);
  }

  @Get(':id')
  get(@OwnerId() ownerId: string, @Param('id') id: string) {
    return this.chats.get(ownerId, id);
  }

  @Patch(':id')
  rename(@OwnerId() ownerId: string, @Param('id') id: string, @Body() dto: RenameChatDto) {
    return this.chats.rename(ownerId, id, dto.title);
  }

  @Delete(':id')
  remove(@OwnerId() ownerId: string, @Param('id') id: string) {
    return this.chats.remove(ownerId, id);
  }
}
