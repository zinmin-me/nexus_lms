import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, IsNull } from 'typeorm';
import { Course, CourseStatus } from './course.entity';
import { User, UserRole } from '../user/user.entity';
import { Section } from '../section/section.entity';
import { CategoryService } from '../category/category.service';
import { CreateCourseDto } from './dto/create-course.dto';
import { UpdateCourseDto } from './dto/update-course.dto';
import { sanitizeHtml } from '../../utils/sanitize';

@Injectable()
export class CourseService {
  constructor(
    @InjectRepository(Course)
    private readonly courses: Repository<Course>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(Section)
    private readonly sections: Repository<Section>,
    private readonly categoryService: CategoryService,
  ) { }

  async create(dto: CreateCourseDto, instructor: User): Promise<Course> {
    // Verify instructor role
    if (!instructor) {
      throw new ForbiddenException('User not found');
    }

    // Check role - ensure it's a valid enum value
    const userRole = instructor.role;
    if (
      userRole !== UserRole.INSTRUCTOR &&
      userRole !== UserRole.ADMIN &&
      userRole !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException(
        `Only instructors can create courses. Your current role is: ${userRole || 'not set'}`,
      );
    }

    // Validate category if provided
    if (dto.categoryId) {
      await this.categoryService.validateCategoryExists(dto.categoryId);
    }

    // Determine instructorId: admins and super admins can assign, others use their own ID
    let instructorId = instructor.id;
    if (dto.instructorId && (instructor.role === UserRole.ADMIN || instructor.role === UserRole.SUPER_ADMIN)) {
      // Validate that the assigned instructor exists and has the right role
      const assignedInstructor = await this.users.findOne({
        where: { id: dto.instructorId },
      });
      if (!assignedInstructor) {
        throw new NotFoundException(
          `Instructor with ID ${dto.instructorId} not found`,
        );
      }
      if (
        assignedInstructor.role !== UserRole.INSTRUCTOR &&
        assignedInstructor.role !== UserRole.ADMIN
      ) {
        throw new BadRequestException(
          'Assigned user must be an instructor or admin',
        );
      }
      instructorId = dto.instructorId;
    }

    // Generate unique slug from title
    const slug = await this.generateUniqueSlug(dto.title);

    const { instructorId: _, ...dtoWithoutInstructorId } = dto;
    
    // Log what we're receiving
    console.log('📥 ========== COURSE SERVICE - CREATE ==========');
    console.log('📦 DTO thumbnailUrl:', dto.thumbnailUrl);
    console.log('📦 DTO thumbnailUrl type:', typeof dto.thumbnailUrl);
    console.log('📦 DTO thumbnailUrl truthy:', !!dto.thumbnailUrl);
    
    // Only include thumbnailUrl if it's a valid non-empty string
    const courseData: any = {
      ...dtoWithoutInstructorId,
      description: sanitizeHtml(dto.description),
      slug,
      instructorId,
      status: dto.status ?? CourseStatus.DRAFT,
      aiGenerated: dto.aiGenerated ?? false,
      featured: dto.featured ?? false,
    };
    
    // Only set thumbnailUrl if it's a valid string
    if (dto.thumbnailUrl && typeof dto.thumbnailUrl === 'string' && dto.thumbnailUrl.trim().length > 0) {
      courseData.thumbnailUrl = dto.thumbnailUrl.trim();
      console.log('✅ Setting thumbnailUrl:', courseData.thumbnailUrl);
    } else {
      console.warn('⚠️ NOT setting thumbnailUrl - value is:', dto.thumbnailUrl);
      // Don't set it at all - let it be undefined/null in database
    }
    
    const course = this.courses.create(courseData);

    const savedCourse = await this.courses.save(course);
    console.log('💾 Course saved with thumbnailUrl:', (savedCourse as any).thumbnailUrl);
    console.log('📤 Returning course with thumbnailUrl:', (savedCourse as any).thumbnailUrl);
    
    // Ensure we have a single course object, not an array
    const courseId = Array.isArray(savedCourse) ? savedCourse[0]?.id : (savedCourse as any).id;
    if (!courseId) {
      throw new Error('Failed to save course - no ID returned');
    }
    
    return this.findOne(courseId);
  }

  async findAll(filters?: {
    status?: CourseStatus;
    instructorId?: string;
    categoryId?: string;
    publishedOnly?: boolean;
  }): Promise<Course[]> {
    const queryBuilder = this.courses.createQueryBuilder('course');

    queryBuilder.leftJoinAndSelect('course.instructor', 'instructor');
    queryBuilder.leftJoinAndSelect('course.category', 'category');

    if (filters?.status) {
      queryBuilder.where('course.status = :status', { status: filters.status });
    }

    if (filters?.publishedOnly) {
      queryBuilder.where('course.status = :status', {
        status: CourseStatus.PUBLISHED,
      });
    }

    if (filters?.instructorId) {
      queryBuilder.andWhere('course.instructorId = :instructorId', {
        instructorId: filters.instructorId,
      });
    }

    if (filters?.categoryId) {
      queryBuilder.andWhere('course.categoryId = :categoryId', {
        categoryId: filters.categoryId,
      });
    }

    queryBuilder.orderBy('course.createdAt', 'DESC');

    return queryBuilder.getMany();
  }

  async findOne(id: string, includeRelations = true): Promise<Course> {
    const course = await this.courses.findOne({
      where: { id },
      relations: includeRelations ? ['instructor', 'category'] : [],
    });

    if (!course) {
      throw new NotFoundException(`Course with ID ${id} not found`);
    }

    return course;
  }

  async update(id: string, dto: UpdateCourseDto, user: User): Promise<Course> {
    const course = await this.findOne(id);

    // Verify ownership or admin role
    if (
      course.instructorId !== user.id &&
      user.role !== UserRole.ADMIN &&
      user.role !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('You can only update your own courses');
    }

    // Validate category if provided
    if (dto.categoryId) {
      await this.categoryService.validateCategoryExists(dto.categoryId);
    }

    // Handle instructorId update (only admins can reassign)
    if (
      dto.instructorId !== undefined &&
      (user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN)
    ) {
      // Always update if provided, even if it's the same (to ensure relation is reloaded)
      const assignedInstructor = await this.users.findOne({
        where: { id: dto.instructorId },
      });
      if (!assignedInstructor) {
        throw new NotFoundException(
          `Instructor with ID ${dto.instructorId} not found`,
        );
      }
      if (
        assignedInstructor.role !== UserRole.INSTRUCTOR &&
        assignedInstructor.role !== UserRole.ADMIN
      ) {
        throw new BadRequestException(
          'Assigned user must be an instructor or admin',
        );
      }
      // Update instructorId even if it's the same (to trigger relation reload)
      course.instructorId = dto.instructorId;
    }

    // Generate new slug if title changed
    if (dto.title && dto.title !== course.title) {
      const newSlug = this.generateSlug(dto.title);

      // Check for slug uniqueness
      const existingCourse = await this.courses.findOne({
        where: { slug: newSlug },
      });
      if (existingCourse && existingCourse.id !== id) {
        throw new ConflictException(
          `Course with slug "${newSlug}" already exists`,
        );
      }

      course.slug = newSlug;
    }

    // If instructorId was updated, we need to update ALL fields via update() instead of save()
    // because save() will overwrite instructorId with the old tracked value from the entity
    const { instructorId: _, ...dtoWithoutInstructorId } = dto;

    if (
      dto.instructorId !== undefined &&
      (user.role === UserRole.ADMIN || user.role === UserRole.SUPER_ADMIN)
    ) {
      // Build update object with all fields including instructorId
      // Remove undefined values to avoid updating fields that weren't provided
      const updateData: any = {};

      if (dto.title !== undefined) updateData.title = dto.title;
      if (dto.description !== undefined) updateData.description = sanitizeHtml(dto.description);
      if (dto.shortDescription !== undefined) updateData.shortDescription = dto.shortDescription;
      if (dto.aiGenerated !== undefined) updateData.aiGenerated = dto.aiGenerated;
      if (dto.featured !== undefined) updateData.featured = dto.featured;
      if (dto.status !== undefined) updateData.status = dto.status;
      if (dto.thumbnailUrl !== undefined) updateData.thumbnailUrl = dto.thumbnailUrl;
      // Handle price fields - include even if undefined to allow clearing
      if (dto.priceMMK !== undefined) updateData.priceMMK = dto.priceMMK ?? null;
      if (dto.priceBaht !== undefined) updateData.priceBaht = dto.priceBaht ?? null;
      if (dto.priceUSDT !== undefined) updateData.priceUSDT = dto.priceUSDT ?? null;
      if (dto.price !== undefined) updateData.price = dto.price ?? null; // Legacy field
      if (dto.categoryId !== undefined) updateData.categoryId = dto.categoryId;
      if (dto.durationMinutes !== undefined) updateData.durationMinutes = dto.durationMinutes;
      // Always include instructorId when it's being updated
      updateData.instructorId = dto.instructorId;

      await this.courses.update(
        { id: course.id },
        updateData,
      );
    } else {
      // Normal update without instructorId change - use save()
      // Handle price fields explicitly - allow null to clear prices
      if (dto.priceMMK !== undefined) course.priceMMK = dto.priceMMK ?? null;
      if (dto.priceBaht !== undefined) course.priceBaht = dto.priceBaht ?? null;
      if (dto.priceUSDT !== undefined) course.priceUSDT = dto.priceUSDT ?? null;
      if (dto.price !== undefined) course.price = dto.price ?? null; // Legacy field
      
      // Handle other fields
      if (dto.title !== undefined) course.title = dto.title;
      if (dto.description !== undefined) course.description = sanitizeHtml(dto.description);
      if (dto.shortDescription !== undefined) course.shortDescription = dto.shortDescription;
      if (dto.aiGenerated !== undefined) course.aiGenerated = dto.aiGenerated;
      if (dto.featured !== undefined) course.featured = dto.featured;
      if (dto.status !== undefined) course.status = dto.status;
      if (dto.thumbnailUrl !== undefined) course.thumbnailUrl = dto.thumbnailUrl;
      if (dto.categoryId !== undefined) course.categoryId = dto.categoryId;
      if (dto.durationMinutes !== undefined) course.durationMinutes = dto.durationMinutes;
      
      await this.courses.save(course);
    }

    // Always reload with fresh relations to get the updated data
    const reloadedCourse = await this.courses
      .createQueryBuilder('course')
      .leftJoinAndSelect('course.instructor', 'instructor')
      .leftJoinAndSelect('course.category', 'category')
      .where('course.id = :id', { id: course.id })
      .andWhere('course.deletedAt IS NULL')
      .getOne();

    if (!reloadedCourse) {
      throw new NotFoundException(`Course with ID ${course.id} not found`);
    }

    return reloadedCourse;
  }

  async delete(id: string, user: User): Promise<void> {
    const course = await this.findOne(id);

    // Verify ownership or admin role
    if (
      course.instructorId !== user.id &&
      user.role !== UserRole.ADMIN &&
      user.role !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('You can only delete your own courses');
    }

    // Soft delete
    await this.courses.softRemove(course);
  }

  async publish(id: string, user: User): Promise<Course> {
    const course = await this.findOne(id);

    // Verify ownership or admin/super admin role
    if (
      course.instructorId !== user.id &&
      user.role !== UserRole.ADMIN &&
      user.role !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('You can only publish your own courses');
    }

    if (course.status === CourseStatus.PUBLISHED) {
      throw new BadRequestException('Course is already published');
    }

    // Instructors cannot publish directly - they must request approval
    if (user.role === UserRole.INSTRUCTOR && course.instructorId === user.id) {
      throw new BadRequestException(
        'Instructors cannot publish courses directly. Please submit a publish request for admin approval.',
      );
    }

    // Validate: Course must have at least 1 section to be published
    const sectionCount = await this.sections.count({
      where: {
        courseId: course.id,
        deletedAt: IsNull(),
      },
    });
    if (sectionCount === 0) {
      throw new BadRequestException(
        'Cannot publish course: A course must have at least 1 section to be published',
      );
    }

    course.status = CourseStatus.PUBLISHED;
    const savedCourse = await this.courses.save(course);
    return this.findOne(savedCourse.id);
  }

  async unpublish(id: string, user: User): Promise<Course> {
    const course = await this.findOne(id);

    // Verify ownership or admin/super_admin role
    if (
      course.instructorId !== user.id &&
      user.role !== UserRole.ADMIN &&
      user.role !== UserRole.SUPER_ADMIN
    ) {
      throw new ForbiddenException('You can only unpublish your own courses');
    }

    if (course.status === CourseStatus.DRAFT) {
      throw new BadRequestException('Course is already in draft status');
    }

    course.status = CourseStatus.DRAFT;
    const savedCourse = await this.courses.save(course);
    return this.findOne(savedCourse.id);
  }

  async findByInstructor(instructorId: string): Promise<Course[]> {
    return this.findAll({ instructorId });
  }

  async findByCategory(categoryId: string): Promise<Course[]> {
    return this.findAll({ categoryId });
  }

  async findPublished(): Promise<Course[]> {
    return this.findAll({ publishedOnly: true });
  }

  async findFeatured(): Promise<Course[]> {
    const queryBuilder = this.courses.createQueryBuilder('course');

    queryBuilder.leftJoinAndSelect('course.instructor', 'instructor');
    queryBuilder.leftJoinAndSelect('course.category', 'category');

    queryBuilder
      .where('course.status = :status', { status: CourseStatus.PUBLISHED })
      .andWhere('course.featured = :featured', { featured: true })
      .andWhere('course.deletedAt IS NULL')
      .orderBy('course.createdAt', 'DESC');

    return queryBuilder.getMany();
  }

  private generateSlug(title: string): string {
    return title
      .toLowerCase()
      .trim()
      .replace(/[^\w\s-]/g, '') // Remove special characters
      .replace(/[\s_-]+/g, '-') // Replace spaces and underscores with hyphens
      .replace(/^-+|-+$/g, '') // Remove leading/trailing hyphens
      .slice(0, 100); // Limit length
  }

  private async generateUniqueSlug(title: string): Promise<string> {
    let baseSlug = this.generateSlug(title);
    let slug = baseSlug;
    let counter = 1;

    // Check if slug exists (excluding soft-deleted courses) and append number if needed
    while (true) {
      const existingCourse = await this.courses.findOne({
        where: { slug, deletedAt: IsNull() },
      });
      if (!existingCourse) {
        return slug;
      }
      // Append counter to make it unique
      const suffix = `-${counter}`;
      const maxLength = 100 - suffix.length;
      slug = baseSlug.slice(0, maxLength) + suffix;
      counter++;
    }
  }
}
