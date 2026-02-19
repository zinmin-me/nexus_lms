import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Course } from '../course/course.entity';
import { Enrollment } from '../enrollment/enrollment.entity';

export enum UserRole {
  SUPER_ADMIN = 'super_admin',
  ADMIN = 'admin',
  INSTRUCTOR = 'instructor',
  STUDENT = 'student',
}

@Entity({ name: 'users' })
@Index(['email'])
@Index(['role'])
@Index(['isActive'])
@Index(['deletedAt'])
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  email!: string;

  @Column()
  passwordHash!: string;

  @Column({ nullable: true })
  fullName?: string;

  @Column({ nullable: true })
  profileImageUrl?: string;

  @Column({ default: false })
  isEmailVerified!: boolean;

  @Column({
    type: 'varchar',
    length: 32,
    default: 'local',
  })
  authProvider!: 'local' | 'google';

  @Column({
    type: 'enum',
    enum: UserRole,
    default: UserRole.STUDENT,
  })
  role!: UserRole;

  @Column({ default: true })
  isActive!: boolean;

  @Column({ type: 'text', nullable: true })
  deactivationReason?: string | null;

  @Column({ type: 'text', nullable: true })
  activeToken?: string;

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  walletBalanceMMK!: number; // Wallet balance in Myanmar Kyat

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  walletBalanceBaht!: number; // Wallet balance in Thai Baht

  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  walletBalanceUSDT!: number; // Wallet balance in USDT (Tether)

  @Column({
    type: 'enum',
    enum: ['MMK', 'Baht', 'USDT'],
    default: 'MMK',
    nullable: true,
  })
  preferredCurrency?: 'MMK' | 'Baht' | 'USDT';

  // Legacy field - kept for backward compatibility, will be deprecated
  @Column({ type: 'decimal', precision: 10, scale: 2, default: 0 })
  walletBalance!: number;

  @OneToMany(() => Course, (course) => course.instructor)
  courses!: Course[];

  @OneToMany(() => Enrollment, (enrollment) => enrollment.student)
  enrollments!: Enrollment[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
