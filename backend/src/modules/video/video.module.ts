import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { Video } from './video.entity';
import { VideoController } from './video.controller';
import { CourseVideoController } from './course-video.controller';
import { VideoService } from './video.service';
import { Enrollment } from '../enrollment/enrollment.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([Video, Enrollment]),
    ConfigModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('app.jwtSecret', 'changeme'),
        signOptions: { expiresIn: '1h' },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [VideoController, CourseVideoController],
  providers: [VideoService],
  exports: [VideoService],
})
export class VideoModule {}
