import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'banks' })
@Index(['isActive'])
@Index(['deletedAt'])
export class Bank {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  name!: string;

  @Column()
  accountNumber!: string;

  @Column()
  accountHolder!: string;

  @Column({ length: 50, nullable: true })
  network?: string; // For USDT: TRC20, ERC20, BEP20, etc.

  @Column({ length: 500, nullable: true })
  description?: string;

  @Column({ length: 500, nullable: true })
  logoUrl?: string;

  @Column({
    type: 'enum',
    enum: ['MMK', 'Baht', 'USDT'],
    default: 'USDT',
  })
  currency!: 'MMK' | 'Baht' | 'USDT';

  @Column({ default: true })
  isActive!: boolean;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;

  @DeleteDateColumn()
  deletedAt?: Date;
}
