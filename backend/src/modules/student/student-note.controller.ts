import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Req,
} from '@nestjs/common';
import { IsOptional, IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UserRole } from '../user/user.entity';
import { StudentNoteService } from './student-note.service';
import { StudentNote } from './student-note.entity';

interface AuthenticatedRequest extends Request {
  user: { userId: string; email: string; role: UserRole };
}

class SaveNoteDto {
  @IsOptional()
  @IsString()
  content!: string;
}

@Controller('student/notes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class StudentNoteController {
  constructor(private readonly noteService: StudentNoteService) {}

  @Get('lesson/:lessonId')
  async getLessonNote(
    @Param('lessonId') lessonId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<StudentNote | null> {
    return this.noteService.getNote(lessonId, req.user.userId);
  }

  @Post('lesson/:lessonId')
  async saveLessonNote(
    @Param('lessonId') lessonId: string,
    @Body() body: SaveNoteDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<StudentNote> {
    return this.noteService.saveNote(lessonId, req.user.userId, body.content ?? '');
  }

  @Put('lesson/:lessonId')
  async updateLessonNote(
    @Param('lessonId') lessonId: string,
    @Body() body: SaveNoteDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<StudentNote> {
    return this.noteService.saveNote(lessonId, req.user.userId, body.content ?? '');
  }

  @Get('course/:courseId')
  async getCourseNotes(
    @Param('courseId') courseId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<StudentNote[]> {
    return this.noteService.getCourseNotes(courseId, req.user.userId);
  }

  @Delete(':noteId')
  async deleteNote(
    @Param('noteId') noteId: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ message: string }> {
    await this.noteService.deleteNote(noteId, req.user.userId);
    return { message: 'Note deleted successfully' };
  }
}
