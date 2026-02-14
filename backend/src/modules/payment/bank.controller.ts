import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsUUID,
  MinLength,
  ValidateIf,
  IsNotEmpty,
} from 'class-validator';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { BankService } from './bank.service';
import { Bank } from './bank.entity';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

class CreateBankDto {
  // Name is required for MMK and Baht, not for USDT
  @ValidateIf((o) => o.currency !== 'USDT')
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  name?: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  accountNumber!: string;

  // AccountHolder is required for MMK and Baht, not for USDT
  @ValidateIf((o) => o.currency !== 'USDT')
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  accountHolder?: string;

  // Network is required for USDT, not for MMK and Baht
  @ValidateIf((o) => o.currency === 'USDT')
  @IsString()
  @IsNotEmpty()
  @MinLength(1)
  network?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  logoUrl?: string;

  @IsString()
  @IsOptional()
  currency?: 'MMK' | 'Baht' | 'USDT';
}

class UpdateBankDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  accountNumber?: string;

  @IsString()
  @IsOptional()
  accountHolder?: string;

  @IsString()
  @IsOptional()
  network?: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsBoolean()
  @IsOptional()
  isActive?: boolean;

  @IsString()
  @IsOptional()
  logoUrl?: string;

  @IsString()
  @IsOptional()
  currency?: 'MMK' | 'Baht' | 'USDT';
}

@Controller('banks')
export class BankController {
  constructor(private readonly bankService: BankService) {}

  @Get('active')
  async findActive(): Promise<Bank[]> {
    return this.bankService.findAll(true);
  }

  @Post('upload-logo')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: diskStorage({
        destination: './uploads/bank-logos',
        filename: (_req: unknown, file: Express.Multer.File, cb) => {
          const uniqueSuffix = `${Date.now()}-${Math.round(
            Math.random() * 1e9,
          )}`;
          const ext = extname(file.originalname);
          cb(null, `${uniqueSuffix}${ext}`);
        },
      }),
      limits: { fileSize: 2 * 1024 * 1024 }, // 2MB
      fileFilter: (req, file, cb) => {
        if (file.mimetype.match(/\/(jpg|jpeg|png|gif|webp|svg)$/)) {
          cb(null, true);
        } else {
          cb(new Error('Only image files are allowed'), false);
        }
      },
    }),
  )
  uploadLogo(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new Error('No file uploaded');
    }
    return {
      filename: file.filename,
      url: `/uploads/bank-logos/${file.filename}`,
    };
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async findAll(@Query('activeOnly') activeOnly?: string): Promise<Bank[]> {
    return this.bankService.findAll(activeOnly === 'true');
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async findOne(@Param('id') id: string): Promise<Bank> {
    return this.bankService.findOne(id);
  }

  @Post()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async create(@Body() body: CreateBankDto): Promise<Bank> {
    return this.bankService.create(body);
  }

  @Patch(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async update(
    @Param('id') id: string,
    @Body() body: UpdateBankDto,
  ): Promise<Bank> {
    return this.bankService.update(id, body);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  async delete(@Param('id') id: string): Promise<void> {
    await this.bankService.delete(id);
  }
}
