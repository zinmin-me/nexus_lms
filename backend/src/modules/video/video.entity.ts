import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'videos' })
export class Video {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  key!: string; // R2 object key

  @Column()
  filename!: string;

  @Column()
  contentType!: string;

  @Column({ type: 'bigint', nullable: true })
  size?: number; // Size in bytes

  @Column({ type: 'uuid' })
  uploaderId!: string;

  @Column({ default: 'PENDING' })
  status!: 'PENDING' | 'READY' | 'ERROR';

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
