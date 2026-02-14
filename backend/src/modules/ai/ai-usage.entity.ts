import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../user/user.entity';

@Entity({ name: 'ai_usage_logs' })
@Index(['instructorId', 'createdAt'])
@Index(['instructorId', 'hourBucket'])
export class AiUsageLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  instructorId!: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'instructorId' })
  instructor!: User;

  @Column({ type: 'varchar', length: 50 })
  hourBucket!: string; // Format: YYYY-MM-DD-HH for rate limiting

  @Column({ type: 'varchar', length: 50 })
  endpoint!: string; // e.g., 'course-generate'

  @CreateDateColumn()
  createdAt!: Date;
}
