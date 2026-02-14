import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { AdminInstructorService } from './admin-instructor.service';
import { IsNotEmpty, IsNumber, Max, Min } from 'class-validator';

class SuspendInstructorDto {
  @IsNotEmpty()
  reason!: string;
}

class UpdateCommissionDto {
  @IsNumber()
  @Min(0)
  @Max(100)
  commissionRate!: number;
}

@Controller('admin/instructors')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminInstructorController {
  constructor(private readonly service: AdminInstructorService) {}

  @Get()
  async list() {
    return this.service.list();
  }

  @Get(':id')
  async getDetails(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.getDetails(id);
  }

  @Post(':id/suspend')
  async suspend(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: SuspendInstructorDto,
    @Req() req: any,
  ) {
    return this.service.suspend(id, body.reason, req.user.userId);
  }

  @Post(':id/activate')
  async activate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: any,
  ) {
    return this.service.activate(id, req.user.userId);
  }

  @Post(':id/commission')
  async updateCommission(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: UpdateCommissionDto,
    @Req() req: any,
  ) {
    return this.service.updateCommission(id, body.commissionRate, req.user.userId);
  }
}

