import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { InstructorEarningService } from './instructor-earning.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';

@Controller('instructor/earnings')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.INSTRUCTOR)
export class InstructorEarningController {
  constructor(
    private readonly instructorEarningService: InstructorEarningService,
  ) { }

  /**
   * GET /instructor/earnings/summary
   * Get earnings overview (total, pending, available, etc.)
   */
  @Get('summary')
  async getSummary(@Req() req: any) {
    const instructorId = req.user.userId;
    return this.instructorEarningService.getInstructorStats(instructorId);
  }

  /**
   * GET /instructor/earnings/courses
   * Get earnings breakdown by course
   */
  @Get('courses')
  async getCourses(@Req() req: any) {
    const instructorId = req.user.userId;
    return this.instructorEarningService.getEarningsByCourse(instructorId);
  }

  /**
   * GET /instructor/earnings/transactions
   * Get transaction history
   */
  @Get('transactions')
  async getTransactions(@Req() req: any) {
    const instructorId = req.user.userId;
    const earnings = await this.instructorEarningService.getInstructorEarnings(
      instructorId,
    );

    const detectCurrency = (e: any): 'MMK' | 'Baht' | 'USDT' => {
      const course = e.course;
      const enrollment = e.enrollment;

      const paidAmount = enrollment?.paidAmount
        ? Number(enrollment.paidAmount)
        : undefined;

      if (course && paidAmount !== undefined) {
        if (course.priceMMK && paidAmount === Number(course.priceMMK)) {
          return 'MMK';
        }
        if (course.priceBaht && paidAmount === Number(course.priceBaht)) {
          return 'Baht';
        }
        if (course.priceUSDT && paidAmount === Number(course.priceUSDT)) {
          return 'USDT';
        }
      }

      if (course) {
        const candidates: Array<'MMK' | 'Baht' | 'USDT'> = [];
        if (course.priceMMK) candidates.push('MMK');
        if (course.priceBaht) candidates.push('Baht');
        if (course.priceUSDT) candidates.push('USDT');
        if (candidates.length === 1) {
          return candidates[0];
        }
      }

      return 'USDT';
    };

    return earnings.map((e) => {
      const currency = detectCurrency(e);
      const baseTotals = { MMK: 0, Baht: 0, USDT: 0 };
      const earningAmount = Number(e.instructorEarning);
      const priceAmount = Number(e.coursePrice);

      return {
        id: e.id,
        courseId: e.courseId,
        courseTitle: e.course?.title,
        enrollmentId: e.enrollmentId,
        coursePrice: priceAmount,
        platformCommissionPercent: Number(e.platformCommissionPercent),
        platformCommissionAmount: Number(e.platformCommissionAmount),
        instructorEarning: earningAmount,
        instructorEarningByCurrency: { ...baseTotals, [currency]: earningAmount },
        coursePriceByCurrency: { ...baseTotals, [currency]: priceAmount },
        currency,
        status: e.status,
        paidAt: e.paidAt,
        availableAt: e.availableAt,
        adjustmentReason: e.adjustmentReason,
        createdAt: e.createdAt,
      };
    });
  }

  /**
   * GET /instructor/earnings/commission
   * Get instructor commission (override + default)
   */
  @Get('commission')
  async getCommission(@Req() req: any) {
    const instructorId = req.user.userId;
    return this.instructorEarningService.getCommission(instructorId);
  }
}
