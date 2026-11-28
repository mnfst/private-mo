import { Column, CreateDateColumn, Entity, Index, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { ChatMessage } from './chat-message.entity';

@Entity('chat')
export class Chat {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Anonymous browser id from the owner cookie. There is no auth. */
  @Index()
  @Column()
  ownerId!: string;

  @Column({ default: 'New chat' })
  title!: string;

  /** Leaf of the message branch currently displayed. */
  @Column({ type: 'uuid', nullable: true })
  currentMessageId!: string | null;

  @OneToMany(() => ChatMessage, (m) => m.chat)
  messages!: ChatMessage[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
