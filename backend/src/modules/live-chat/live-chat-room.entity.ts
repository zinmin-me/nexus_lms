import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../user/user.entity';
import { Course } from '../course/course.entity';
import type { LiveChatMessage } from './live-chat-message.entity';

export enum LiveChatRoomType {
  ADMIN_INSTRUCTOR = 'admin_instructor',
  ADMIN_STUDENT = 'admin_student',
  STUDENT_INSTRUCTOR = 'student_instructor',
}

@Entity({ name: 'live_chat_rooms' })
@Index(['participantOneId', 'participantTwoId', 'type', 'courseId'], {
  unique: true,
})
@Index(['participantOneId'])
@Index(['participantTwoId'])
export class LiveChatRoom {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({
    type: 'enum',
    enum: LiveChatRoomType,
  })
  type!: LiveChatRoomType;

  @Column({ type: 'uuid', name: 'participant_one_id' })
  participantOneId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'participant_one_id' })
  participantOne!: User;

  @Column({ type: 'uuid', name: 'participant_two_id' })
  participantTwoId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'participant_two_id' })
  participantTwo!: User;

  @Column({ type: 'uuid', name: 'course_id', nullable: true })
  courseId?: string | null;

  @ManyToOne(() => Course, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'course_id' })
  course?: Course;

  @Column({ type: 'timestamp', nullable: true, name: 'last_message_at' })
  lastMessageAt?: Date | null;

  @CreateDateColumn()
  createdAt!: Date;

  @OneToMany('LiveChatMessage', 'room')
  messages!: LiveChatMessage[];
}
