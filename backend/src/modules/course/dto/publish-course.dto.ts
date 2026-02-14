import { IsEnum, IsOptional } from 'class-validator';
import { CourseStatus } from '../course.entity';

export class PublishCourseDto {
  @IsEnum(CourseStatus)
  @IsOptional()
  status?: CourseStatus;
}
