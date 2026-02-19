import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import type { Request, Response } from 'express';
import { VideoService } from './video.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { User } from '../user/user.entity';

interface AuthenticatedRequest extends Request {
  user: {
    userId: string;
    email: string;
    user: User;
  };
}

@Controller('videos')
export class VideoController {
  constructor(private readonly videoService: VideoService) {}

  /** Stream video through backend (token in query; no auth header). Supports Range for seeking. */
  @Get(':id/stream')
  async stream(
    @Param('id') id: string,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    const token = typeof req.query?.token === 'string' ? req.query.token : undefined;
    if (!token) {
      return res.status(401).json({ message: 'Missing token' });
    }
    const range = typeof req.headers.range === 'string' ? req.headers.range : undefined;
    const { Body, ContentType, ContentLength, ContentRange } = await this.videoService.getStream(id, token, range);

    // CORS for cross-origin video (e.g. frontend :3000, API :3001)
    const origin = req.headers.origin;
    if (origin) res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length');

    res.setHeader('Content-Type', ContentType ?? 'video/mp4');
    if (ContentLength != null) res.setHeader('Content-Length', ContentLength);
    res.setHeader('Accept-Ranges', 'bytes');
    if (ContentRange) {
      res.status(206);
      res.setHeader('Content-Range', ContentRange);
    } else {
      res.status(200);
    }

    const stream = Body as NodeJS.ReadableStream;
    stream.on('error', () => {
      if (!res.writableEnded) res.destroy();
    });
    stream.pipe(res);
  }

  @UseGuards(JwtAuthGuard)
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 500 * 1024 * 1024 }, // 500MB
    }),
  )
  async upload(
    @Req() req: AuthenticatedRequest,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) throw new BadRequestException('No file provided');
    return this.videoService.uploadVideo(req.user.user, {
      buffer: file.buffer,
      originalname: file.originalname,
      mimetype: file.mimetype,
      size: file.size,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Post('upload-url')
  async getUploadUrl(
    @Req() req: AuthenticatedRequest,
    @Body() body: { filename: string; contentType: string; size?: number },
  ) {
    return this.videoService.getUploadUrl(req.user.user, body.filename, body.contentType, body.size);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/confirm')
  async confirmUpload(@Param('id') id: string) {
      return this.videoService.confirmUpload(id);
  }

  @UseGuards(JwtAuthGuard)
  @Get(':id/access-url')
  async getAccessUrl(@Param('id') id: string) {
    const url = await this.videoService.getStreamUrl(id);
    return { url };
  }
}
