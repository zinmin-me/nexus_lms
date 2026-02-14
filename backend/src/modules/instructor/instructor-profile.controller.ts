import {
  Controller,
  Get,
  Put,
  Patch,
  Param,
  Body,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { InstructorProfileService } from './instructor-profile.service';
import { InstructorProfile, VerificationStatus } from './instructor-profile.entity';
import { UpdateInstructorProfileDto } from './dto/update-instructor-profile.dto';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    role: UserRole;
    user: any;
  };
}

@Controller('instructor-profiles')
export class InstructorProfileController {
  constructor(private readonly profileService: InstructorProfileService) {}

  /**
   * Get public profile by slug (anyone can access)
   */
  @Get('public/:slug')
  async getPublicProfile(@Param('slug') slug: string): Promise<InstructorProfile | null> {
    return this.profileService.getPublicProfile(slug);
  }

  /**
   * Get my profile (instructor)
   */
  @Get('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  async getMyProfile(@Req() req: AuthenticatedRequest): Promise<InstructorProfile> {
    return this.profileService.getProfileByUserId(
      req.user.userId,
      req.user.userId,
      req.user.role,
    );
  }

  /**
   * Get profile by user ID (instructor or admin)
   */
  @Get('user/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR, UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getProfileByUserId(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<InstructorProfile> {
    return this.profileService.getProfileByUserId(userId, req.user.userId, req.user.role);
  }

  /**
   * Update my profile (instructor)
   */
  @Put('me')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.INSTRUCTOR)
  async updateMyProfile(
    @Body() dto: UpdateInstructorProfileDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<InstructorProfile> {
    const payload = this.mapDtoToProfilePayload(dto);
    return this.profileService.updateProfile(req.user.userId, payload, req.user.userId, req.user.role);
  }

  /**
   * Update profile by user ID (admin)
   */
  @Put('user/:userId')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateProfile(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateInstructorProfileDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<InstructorProfile> {
    const payload = this.mapDtoToProfilePayload(dto);
    return this.profileService.updateProfile(userId, payload, req.user.userId, req.user.role);
  }

  private mapDtoToProfilePayload(dto: UpdateInstructorProfileDto): Partial<InstructorProfile> {
    const { agreementSignedAt, ...rest } = dto;
    const payload: Partial<InstructorProfile> = { ...rest };
    if (agreementSignedAt !== undefined) {
      payload.agreementSignedAt = agreementSignedAt ? new Date(agreementSignedAt) : undefined;
    }
    return payload;
  }

  /**
   * Get all profiles (admin only)
   */
  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getAllProfiles(): Promise<InstructorProfile[]> {
    return this.profileService.getAllProfiles();
  }

  /**
   * Approve instructor (admin only)
   */
  @Patch(':instructorId/approve')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async approveInstructor(
    @Param('instructorId', ParseUUIDPipe) instructorId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<InstructorProfile> {
    return this.profileService.approveInstructor(instructorId, req.user.userId);
  }

  /**
   * Suspend instructor (admin only)
   */
  @Patch(':instructorId/suspend')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async suspendInstructor(
    @Param('instructorId', ParseUUIDPipe) instructorId: string,
  ): Promise<InstructorProfile> {
    return this.profileService.suspendInstructor(instructorId);
  }

  /**
   * Verify instructor (admin only)
   */
  @Patch(':instructorId/verify')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async verifyInstructor(
    @Param('instructorId', ParseUUIDPipe) instructorId: string,
    @Body() body: { verificationStatus: VerificationStatus },
  ): Promise<InstructorProfile> {
    return this.profileService.verifyInstructor(instructorId, body.verificationStatus);
  }
}
