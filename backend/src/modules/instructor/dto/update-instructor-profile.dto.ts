import {
  IsOptional,
  IsString,
  IsNumber,
  IsArray,
  IsEnum,
  IsBoolean,
  IsDateString,
  MaxLength,
  Min,
  Max,
} from 'class-validator';
import { InstructorStatus, PayoutMethod, VerificationStatus } from '../instructor-profile.entity';

export class UpdateInstructorProfileDto {
  // Basic Identity
  @IsOptional()
  @IsString()
  @MaxLength(100)
  displayName?: string;

  @IsOptional()
  @IsString()
  profilePhotoUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  headline?: string;

  @IsOptional()
  @IsString()
  shortBio?: string; // Rich text

  @IsOptional()
  @IsString()
  aboutMe?: string; // Rich text

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  languages?: string[];

  @IsOptional()
  @IsString()
  timezone?: string;

  @IsOptional()
  @IsString()
  location?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  phoneNumber?: string;

  // Professional Background
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  yearsOfExperience?: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  skills?: string[];

  @IsOptional()
  @IsString()
  industryBackground?: string;

  @IsOptional()
  @IsString()
  education?: string;

  @IsOptional()
  @IsString()
  certifications?: string;

  @IsOptional()
  @IsString()
  teachingFocus?: string;

  // Public Profile
  @IsOptional()
  @IsString()
  profileSlug?: string;

  @IsOptional()
  @IsString()
  linkedInUrl?: string;

  @IsOptional()
  @IsString()
  twitterUrl?: string;

  @IsOptional()
  @IsString()
  websiteUrl?: string;

  @IsOptional()
  @IsString()
  introVideoUrl?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  featuredCourseIds?: string[];

  @IsOptional()
  @IsString()
  testimonials?: string;

  // Admin-only fields
  @IsOptional()
  @IsEnum(InstructorStatus)
  status?: InstructorStatus;

  @IsOptional()
  @IsEnum(VerificationStatus)
  verificationStatus?: VerificationStatus;

  @IsOptional()
  @IsString()
  legalName?: string;

  @IsOptional()
  @IsString()
  identityDocumentReference?: string;

  @IsOptional()
  @IsString()
  taxInformation?: string;

  @IsOptional()
  @IsBoolean()
  agreementSigned?: boolean;

  @IsOptional()
  @IsDateString()
  agreementSignedAt?: string;

  @IsOptional()
  @IsEnum(PayoutMethod)
  payoutMethod?: PayoutMethod;

  @IsOptional()
  @IsString()
  payoutAccountId?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  revenueSharePercentage?: number;

  @IsOptional()
  @IsString()
  payoutCurrency?: string;
}
