import { get, put, patch } from './client';

export enum InstructorStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  SUSPENDED = 'suspended',
}

export enum PayoutMethod {
  STRIPE = 'stripe',
  BANK_TRANSFER = 'bank_transfer',
}

export enum VerificationStatus {
  PENDING = 'pending',
  VERIFIED = 'verified',
  REJECTED = 'rejected',
}

export interface InstructorProfile {
  id: string;
  userId: string;
  user?: {
    id: string;
    email: string;
    fullName?: string;
  };
  displayName?: string;
  profilePhotoUrl?: string;
  headline?: string;
  shortBio?: string;
  aboutMe?: string;
  languages?: string[];
  timezone?: string;
  location?: string;
  phoneNumber?: string;
  yearsOfExperience?: number;
  skills?: string[];
  industryBackground?: string;
  education?: string;
  certifications?: string;
  teachingFocus?: string;
  status: InstructorStatus;
  approvedAt?: string;
  coursesCreatedCount: number;
  studentsTaughtCount: number;
  averageRating?: number;
  totalReviews: number;
  averageCompletionRate?: number;
  profileSlug?: string;
  linkedInUrl?: string;
  twitterUrl?: string;
  websiteUrl?: string;
  introVideoUrl?: string;
  featuredCourseIds?: string[];
  testimonials?: string;
  payoutMethod?: PayoutMethod;
  payoutAccountId?: string;
  revenueSharePercentage?: number;
  payoutCurrency?: string;
  totalEarnings: number;
  pendingEarnings: number;
  paidOutAmount: number;
  lastPayoutDate?: string;
  legalName?: string;
  identityDocumentReference?: string;
  taxInformation?: string;
  agreementSigned: boolean;
  agreementSignedAt?: string;
  verificationStatus: VerificationStatus;
  accountStatus?: string;
  lastLoginAt?: string;
  twoFactorEnabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateInstructorProfileDto {
  displayName?: string;
  profilePhotoUrl?: string;
  headline?: string;
  shortBio?: string;
  aboutMe?: string;
  languages?: string[];
  timezone?: string;
  location?: string;
  phoneNumber?: string;
  yearsOfExperience?: number;
  skills?: string[];
  industryBackground?: string;
  education?: string;
  certifications?: string;
  teachingFocus?: string;
  profileSlug?: string;
  linkedInUrl?: string;
  twitterUrl?: string;
  websiteUrl?: string;
  introVideoUrl?: string;
  featuredCourseIds?: string[];
  testimonials?: string;
  status?: InstructorStatus;
  verificationStatus?: VerificationStatus;
  legalName?: string;
  identityDocumentReference?: string;
  taxInformation?: string;
  agreementSigned?: boolean;
  agreementSignedAt?: string;
  payoutMethod?: PayoutMethod;
  payoutAccountId?: string;
  revenueSharePercentage?: number;
  payoutCurrency?: string;
}

export const instructorProfilesApi = {
  getPublicProfile: (slug: string): Promise<InstructorProfile | null> => {
    return get<InstructorProfile | null>(`/instructor-profiles/public/${slug}`);
  },

  getMyProfile: (): Promise<InstructorProfile> => {
    return get<InstructorProfile>('/instructor-profiles/me');
  },

  getProfileByUserId: (userId: string): Promise<InstructorProfile> => {
    return get<InstructorProfile>(`/instructor-profiles/user/${userId}`);
  },

  updateMyProfile: (dto: UpdateInstructorProfileDto): Promise<InstructorProfile> => {
    return put<InstructorProfile, UpdateInstructorProfileDto>('/instructor-profiles/me', dto);
  },

  updateProfile: (userId: string, dto: UpdateInstructorProfileDto): Promise<InstructorProfile> => {
    return put<InstructorProfile, UpdateInstructorProfileDto>(
      `/instructor-profiles/user/${userId}`,
      dto,
    );
  },

  getAllProfiles: (): Promise<InstructorProfile[]> => {
    return get<InstructorProfile[]>('/instructor-profiles');
  },

  approveInstructor: (instructorId: string): Promise<InstructorProfile> => {
    return patch<InstructorProfile, {}>(`/instructor-profiles/${instructorId}/approve`, {});
  },

  suspendInstructor: (instructorId: string): Promise<InstructorProfile> => {
    return patch<InstructorProfile, {}>(`/instructor-profiles/${instructorId}/suspend`, {});
  },

  verifyInstructor: (
    instructorId: string,
    verificationStatus: VerificationStatus,
  ): Promise<InstructorProfile> => {
    return patch<InstructorProfile, { verificationStatus: VerificationStatus }>(`/instructor-profiles/${instructorId}/verify`, {
      verificationStatus,
    });
  },
};
