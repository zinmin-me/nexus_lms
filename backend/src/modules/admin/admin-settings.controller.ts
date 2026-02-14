import {
  Body,
  Controller,
  Get,
  Param,
  Put,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { SettingsService } from './settings.service';

@Controller('admin/settings')
export class AdminSettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get('public/:category')
  async getCategoryPublic(@Param('category') category: string) {
    // Public endpoint for platform and payment settings (no auth required)
    if (category === 'payment' || category === 'platform') {
      return this.settings.getCategory(category);
    }
    throw new Error('Category not available publicly');
  }

  @Get()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getAll() {
    return this.settings.getAll();
  }

  @Get(':category')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async getCategory(@Param('category') category: string) {
    return this.settings.getCategory(category);
  }

  @Put(':key')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async updateOne(
    @Param('key') key: string,
    @Body() body: { value: any },
    @Req() req: any,
  ) {
    const { oldValue, newValue } = await this.settings.update(
      key,
      body.value,
      req.user.userId,
      req.user.role as UserRole,
    );
    return { key, oldValue, newValue };
  }

  @Post('bulk-update')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN, UserRole.SUPER_ADMIN)
  async bulkUpdate(
    @Body() body: { changes: Array<{ key: string; value: any }> },
    @Req() req: any,
  ) {
    return this.settings.bulkUpdate(
      body.changes,
      req.user.userId,
      req.user.role as UserRole,
    );
  }
}

