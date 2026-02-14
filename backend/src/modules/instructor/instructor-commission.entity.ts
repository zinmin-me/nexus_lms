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

@Entity({ name: 'instructor_commissions' })
@Index(['instructorId'], { unique: true })
export class InstructorCommission {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'uuid' })
  instructorId!: string; // user.id with role=INSTRUCTOR

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'instructorId' })
  instructor!: User;

  @Column({ type: 'numeric', precision: 5, scale: 2 })
  commissionRate!: number; // e.g. 30.00 = 30%

  @Column({ type: 'uuid' })
  createdByAdminId!: string;

  @ManyToOne(() => User, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'createdByAdminId' })
  createdByAdmin!: User;

  @CreateDateColumn()
  createdAt!: Date;
}

