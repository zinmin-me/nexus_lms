import { Controller, Get, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { StudentDashboardService, StudentDashboardData } from './student-dashboard.service';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: UserRole };
}

@Controller('student/dashboard')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class StudentDashboardController {
  constructor(private readonly dashboardService: StudentDashboardService) {}

  @Get()
  async getDashboard(
    @Req() req: AuthenticatedRequest,
  ): Promise<StudentDashboardData> {
    const studentId = req.user.userId;
    return this.dashboardService.getDashboardData(studentId);
  }
}
