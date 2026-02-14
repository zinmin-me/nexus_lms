import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
  NotFoundException,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import {
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  ValidateIf,
} from 'class-validator';
import { FileInterceptor } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { UserService } from './user.service';
import { User, UserRole } from './user.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthService } from '../auth/auth.service';

class UpdateUserRoleDto {
  @IsEnum(UserRole)
  role!: UserRole;
}

class CreateUserDto {
  @IsNotEmpty()
  email!: string;

  @IsNotEmpty()
  password!: string;

  @IsOptional()
  fullName?: string;

  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @ValidateIf((o: CreateUserDto) => o.isActive === false)
  @IsNotEmpty()
  reason?: string;
}

export class UserResponseDto {
  id!: string;
  email!: string;
  fullName?: string;
  profileImageUrl?: string;
  role!: UserRole;
  createdAt!: Date;
  isActive!: boolean;
  deactivationReason?: string | null;
  preferredCurrency?: 'MMK' | 'Baht' | 'USDT';

  static fromEntity(user: User): UserResponseDto {
    const dto = new UserResponseDto();
    dto.id = user.id;
    dto.email = user.email;
    dto.fullName = user.fullName;
    dto.profileImageUrl = user.profileImageUrl;
    dto.role = user.role;
    dto.createdAt = user.createdAt;
    dto.isActive = user.isActive;
    dto.deactivationReason = user.deactivationReason ?? null;
    dto.preferredCurrency = user.preferredCurrency || 'MMK';
    return dto;
  }
}

class UpdateUserStatusDto {
  @IsBoolean()
  isActive!: boolean;

  @IsOptional()
  @ValidateIf((o: UpdateUserStatusDto) => o.isActive === false)
  @IsNotEmpty()
  reason?: string;
}

class UpdateUserDto {
  @IsOptional()
  @IsNotEmpty()
  email?: string;

  @IsOptional()
  fullName?: string;

  @IsOptional()
  @IsNotEmpty()
  password?: string;

  @IsOptional()
  @IsEnum(['MMK', 'Baht', 'USDT'])
  preferredCurrency?: 'MMK' | 'Baht' | 'USDT';
}

@Controller('users')
export class UserController {
  constructor(
    private readonly users: UserService,
    private readonly auth: AuthService,
  ) {}

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@Req() req: any): Promise<UserResponseDto> {
    const userId = req.user.userId;
    const user = await this.users.findById(userId);
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return UserResponseDto.fromEntity(user);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async create(@Body() body: CreateUserDto): Promise<UserResponseDto> {
    const user = await this.users.createByAdmin(
      body.email,
      body.password,
      body.fullName,
      body.role,
      body.isActive,
      body.reason,
    );
    return UserResponseDto.fromEntity(user);
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async findAll(): Promise<UserResponseDto[]> {
    const all = await this.users.findAll();
    return all.map((u) => UserResponseDto.fromEntity(u));
  }

  @Patch(':id/role')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async updateRole(
    @Param('id') id: string,
    @Body() body: UpdateUserRoleDto,
  ): Promise<UserResponseDto> {
    const updated = await this.users.updateRole(id, body.role);
    return UserResponseDto.fromEntity(updated);
  }

  @Patch(':id/status')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async updateStatus(
    @Param('id') id: string,
    @Body() body: UpdateUserStatusDto,
  ): Promise<UserResponseDto> {
    const updated = await this.users.updateStatus(
      id,
      body.isActive,
      body.reason,
    );
    if (body.isActive === false) {
      await this.auth.revokeAllUserTokens(id);
    }
    return UserResponseDto.fromEntity(updated);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  async update(
    @Param('id') id: string,
    @Body() body: UpdateUserDto,
  ): Promise<UserResponseDto> {
    const updated = await this.users.update(
      id,
      body.email,
      body.fullName,
      body.password,
      body.preferredCurrency,
    );
    return UserResponseDto.fromEntity(updated);
  }

  @Patch('me/preferred-currency')
  @UseGuards(JwtAuthGuard)
  async updateMyPreferredCurrency(
    @Body() body: { preferredCurrency: 'MMK' | 'Baht' | 'USDT' },
    @Req() req: any,
  ): Promise<UserResponseDto> {
    const userId = req.user.userId;
    const updated = await this.users.updatePreferredCurrency(userId, body.preferredCurrency);
    return UserResponseDto.fromEntity(updated);
  }

  @Post('upload-profile-image')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/profile-images',
        filename: (_req: unknown, file: Express.Multer.File, cb) => {
          const uniqueSuffix = `${Date.now()}-${Math.round(
            Math.random() * 1e9,
          )}`;
          const ext = extname(file.originalname);
          cb(null, `${uniqueSuffix}${ext}`);
        },
      }),
      limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
      fileFilter: (req, file, cb) => {
        if (file.mimetype.match(/\/(jpg|jpeg|png|gif|webp)$/)) {
          cb(null, true);
        } else {
          cb(new Error('Only image files are allowed'), false);
        }
      },
    }),
  )
  async uploadProfileImage(@UploadedFile() file: Express.Multer.File, @Req() req: any) {
    if (!file) {
      throw new Error('No file uploaded');
    }
    const userId = req.user.userId;
    const imageUrl = `/uploads/profile-images/${file.filename}`;
    
    // Update user's profile image
    const user = await this.users.updateProfileImage(userId, imageUrl);
    return {
      url: imageUrl,
      filename: file.filename,
      user: UserResponseDto.fromEntity(user),
    };
  }

  @Patch('me/profile-image')
  @UseGuards(JwtAuthGuard)
  async updateMyProfileImage(
    @Body() body: { profileImageUrl: string },
    @Req() req: any,
  ): Promise<UserResponseDto> {
    const userId = req.user.userId;
    const updated = await this.users.updateProfileImage(userId, body.profileImageUrl);
    return UserResponseDto.fromEntity(updated);
  }
}
