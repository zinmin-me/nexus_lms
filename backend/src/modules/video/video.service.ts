import { ForbiddenException, Injectable, InternalServerErrorException, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { Enrollment, EnrollmentStatus } from '../enrollment/enrollment.entity';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Video } from './video.entity';
import { User } from '../user/user.entity';
import { v4 as uuidv4 } from 'uuid';

const STREAM_TOKEN_EXPIRES_IN = '1h';

@Injectable()
export class VideoService {
  private readonly logger = new Logger(VideoService.name);
  private readonly s3Client: S3Client;
  private readonly bucketName: string;

  constructor(
    @InjectRepository(Video)
    private readonly videoRepository: Repository<Video>,
    @InjectRepository(Enrollment)
    private readonly enrollmentRepository: Repository<Enrollment>,
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    const accountId = this.configService.get<string>('R2_ACCOUNT_ID');
    const customEndpoint = this.configService.get<string>('R2_ENDPOINT');
    const accessKeyId = this.configService.get<string>('R2_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('R2_SECRET_ACCESS_KEY');
    this.bucketName = this.configService.get<string>('R2_BUCKET_NAME') || '';

    const endpoint =
      customEndpoint?.trim() ||
      (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : '');

    if (!endpoint || !accessKeyId || !secretAccessKey || !this.bucketName) {
      this.logger.error('R2 credentials or bucket name not found in environment variables. Video upload will not work.');
      this.logger.error(`R2_ACCOUNT_ID / R2_ENDPOINT: ${endpoint ? 'Set' : 'Missing'}`);
      this.logger.error(`R2_ACCESS_KEY_ID: ${accessKeyId ? 'Set' : 'Missing'}`);
      this.logger.error(`R2_SECRET_ACCESS_KEY: ${secretAccessKey ? 'Set' : 'Missing'}`);
      this.logger.error(`R2_BUCKET_NAME: ${this.bucketName ? 'Set' : 'Missing'}`);
    } else {
      this.logger.log(`R2 Configuration loaded. Endpoint: ${endpoint.replace(/^https?:\/\//, '').slice(0, 30)}... Bucket: ${this.bucketName}`);
    }

    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: endpoint || 'https://placeholder.r2.cloudflarestorage.com',
      credentials: {
        accessKeyId: accessKeyId || '',
        secretAccessKey: secretAccessKey || '',
      },
      forcePathStyle: false, // Try false for R2, usually it works better with custom endpoints
    });
  }

  async getUploadUrl(user: User, filename: string, contentType: string, size?: number): Promise<{ uploadUrl: string; videoId: string; key: string }> {
    const key = `${uuidv4()}-${filename}`; // Ensure unique key

    try {
      const command = new PutObjectCommand({
        Bucket: this.bucketName,
        Key: key,
        ContentType: contentType,
        // ContentLength: size, // Optional, but good for validation if known
      });

      const uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn: 3600 }); // 1 hour

      // Create video record
      const video = this.videoRepository.create({
        key,
        filename,
        contentType,
        size,
        uploaderId: user.id,
        status: 'PENDING',
      });

      await this.videoRepository.save(video);

      return { uploadUrl, videoId: video.id, key };
    } catch (error) {
      this.logger.error(`Failed to generate upload URL: ${error}`);
      throw new InternalServerErrorException('Failed to generate upload URL');
    }
  }

  /**
   * Upload file to R2 from the server (avoids CORS; use instead of presigned URL from browser).
   */
  async uploadVideo(
    user: User,
    file: { buffer: Buffer; originalname: string; mimetype: string; size: number },
  ): Promise<{ videoId: string; key: string }> {
    const key = `${uuidv4()}-${file.originalname}`;
    try {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucketName,
          Key: key,
          Body: file.buffer,
          ContentType: file.mimetype,
          ContentLength: file.size,
        }),
      );
      const video = this.videoRepository.create({
        key,
        filename: file.originalname,
        contentType: file.mimetype,
        size: file.size,
        uploaderId: user.id,
        status: 'READY',
      });
      await this.videoRepository.save(video);
      return { videoId: video.id, key };
    } catch (error) {
      this.logger.error(`Failed to upload video to R2: ${error}`);
      throw new InternalServerErrorException('Failed to upload video to R2');
    }
  }

  async confirmUpload(videoId: string): Promise<Video> {
      const video = await this.videoRepository.findOne({ where: { id: videoId } });
      if (!video) {
          throw new NotFoundException('Video not found');
      }
      video.status = 'READY';
      return this.videoRepository.save(video);
  }

  async getDownloadUrl(videoId: string): Promise<string> {
    const video = await this.videoRepository.findOne({ where: { id: videoId } });
    if (!video) {
      throw new NotFoundException('Video not found');
    }

    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: video.key,
      });

      const url = await getSignedUrl(this.s3Client, command, { expiresIn: 3600 }); // 1 hour
      return url;
    } catch (error) {
       this.logger.error(`Failed to generate download URL: ${error}`);
       throw new InternalServerErrorException('Failed to generate download URL');
    }
  }

  /**
   * Returns a URL that streams the video through our backend (avoids R2 CORS in the browser).
   * Caller must be authenticated; this URL is short-lived and token-based.
   */
  async getStreamUrl(videoId: string): Promise<string> {
    const video = await this.videoRepository.findOne({ where: { id: videoId } });
    if (!video) {
      throw new NotFoundException('Video not found');
    }
    const baseUrl = (this.configService.get<string>('app.apiPublicUrl') ?? '').replace(/\/$/, '');
    if (!baseUrl) {
      this.logger.warn('API_PUBLIC_URL not set; falling back to direct R2 signed URL');
      return this.getDownloadUrl(videoId);
    }
    const token = this.jwtService.sign(
      { videoId, purpose: 'stream' },
      { expiresIn: STREAM_TOKEN_EXPIRES_IN },
    );
    return `${baseUrl}/videos/${videoId}/stream?token=${token}`;
  }

  /**
   * Verify stream token and return R2 GetObject result for streaming (supports Range for seeking).
   */
  async getStream(
    videoId: string,
    token: string,
    range?: string,
  ): Promise<{ Body: NodeJS.ReadableStream; ContentType?: string; ContentLength?: number; ContentRange?: string }> {
    try {
      const payload = this.jwtService.verify<{ videoId: string; purpose: string }>(token);
      if (payload.purpose !== 'stream' || payload.videoId !== videoId) {
        throw new UnauthorizedException('Invalid stream token');
      }
    } catch {
      throw new UnauthorizedException('Invalid or expired stream token');
    }
    const video = await this.videoRepository.findOne({ where: { id: videoId } });
    if (!video) {
      throw new NotFoundException('Video not found');
    }
    const command = new GetObjectCommand({
      Bucket: this.bucketName,
      Key: video.key,
      ...(range && { Range: range }),
    });
    const response = await this.s3Client.send(command);
    if (!response.Body) {
      throw new InternalServerErrorException('Failed to stream video');
    }
    return {
      Body: response.Body as NodeJS.ReadableStream,
      ContentType: response.ContentType ?? 'video/mp4',
      ContentLength: response.ContentLength,
      ContentRange: response.ContentRange,
    };
  }

  async findOne(id: string): Promise<Video> {
      const video = await this.videoRepository.findOne({ where: { id } });
      if (!video) {
        throw new NotFoundException('Video not found');
      }
      return video;
  }

  /**
   * Generate a short-lived (5 min) signed R2 URL for a student to stream a video.
   * Validates that the student is enrolled in the given course.
   */
  async getWatchUrl(videoId: string, courseId: string, studentId: string): Promise<string> {
    // 1. Verify enrollment
    const enrollment = await this.enrollmentRepository.findOne({
      where: {
        courseId,
        studentId,
        status: In([EnrollmentStatus.ACTIVE, EnrollmentStatus.COMPLETED]) as any,
        deletedAt: IsNull(),
      },
    });

    if (!enrollment) {
      throw new ForbiddenException('You are not enrolled in this course');
    }

    // 2. Find the video
    const video = await this.videoRepository.findOne({ where: { id: videoId } });
    if (!video) {
      throw new NotFoundException('Video not found');
    }

    // 3. Generate signed URL (5 minutes)
    try {
      const command = new GetObjectCommand({
        Bucket: this.bucketName,
        Key: video.key,
      });
      const url = await getSignedUrl(this.s3Client, command, { expiresIn: 300 });
      return url;
    } catch (error) {
      this.logger.error(`Failed to generate watch URL: ${error}`);
      throw new InternalServerErrorException('Failed to generate video URL');
    }
  }
}
