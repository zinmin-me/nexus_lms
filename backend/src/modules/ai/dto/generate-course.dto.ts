import {
  IsString,
  IsNotEmpty,
  IsEnum,
  IsOptional,
  MaxLength,
} from 'class-validator';

export enum SkillLevel {
  BEGINNER = 'Beginner',
  INTERMEDIATE = 'Intermediate',
  ADVANCED = 'Advanced',
}

export enum ImprovementType {
  SIMPLER = 'simpler',
  ADVANCED = 'advanced',
  PRACTICAL = 'practical',
}

export class GenerateCourseDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  courseTopic!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  targetAudience!: string;

  @IsEnum(SkillLevel)
  @IsNotEmpty()
  skillLevel!: SkillLevel;

  @IsString()
  @IsNotEmpty()
  @MaxLength(50)
  language!: string;

  @IsString()
  @IsOptional()
  @MaxLength(2000)
  existingContent?: string; // For regenerate/improve

  @IsEnum(ImprovementType)
  @IsOptional()
  improvementType?: ImprovementType; // For improve requests
}
