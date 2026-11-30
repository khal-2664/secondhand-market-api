import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Post as PostEntity } from '../entities/post.entity';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { PostsService } from './posts.service';

@ApiTags('posts')
@Controller({ path: 'posts', version: '1' })
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Danh sách tin đăng, mới nhất trước' })
  @ApiResponse({ status: 200, description: 'Danh sách tin đăng' })
  findAll(): Promise<PostEntity[]> {
    return this.postsService.findAll();
  }

  @Public()
  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết một tin đăng' })
  @ApiResponse({ status: 200, description: 'Thông tin tin đăng' })
  @ApiResponse({ status: 400, description: 'id không phải UUID' })
  @ApiResponse({ status: 404, description: 'Không có tin (POST_NOT_FOUND)' })
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<PostEntity> {
    return this.postsService.findOne(id);
  }

  @Post()
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Đăng tin mới, người bán lấy từ token' })
  @ApiResponse({ status: 201, description: 'Tạo tin thành công' })
  @ApiResponse({
    status: 400,
    description:
      'Body sai (VALIDATION_ERROR), giá vượt trần (PRICE_TOO_HIGH) hoặc danh mục không có (CATEGORY_NOT_FOUND)',
  })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  create(
    @Body() dto: CreatePostDto,
    @CurrentUser('id') sellerId: string,
  ): Promise<PostEntity> {
    return this.postsService.create(dto, sellerId);
  }

  @Patch(':id')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Sửa tin của mình' })
  @ApiResponse({ status: 200, description: 'Tin sau khi sửa' })
  @ApiResponse({
    status: 400,
    description: 'id không phải UUID hoặc body sai',
  })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({
    status: 403,
    description:
      'Không phải chủ tin (NOT_POST_OWNER) hoặc tin đã bán (POST_SOLD)',
  })
  @ApiResponse({ status: 404, description: 'Không có tin (POST_NOT_FOUND)' })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePostDto,
    @CurrentUser('id') userId: string,
  ): Promise<PostEntity> {
    return this.postsService.update(id, dto, userId);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Xóa tin của mình' })
  @ApiResponse({ status: 204, description: 'Đã xóa' })
  @ApiResponse({ status: 400, description: 'id không phải UUID' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({
    status: 403,
    description: 'Không phải chủ tin (NOT_POST_OWNER)',
  })
  @ApiResponse({ status: 404, description: 'Không có tin (POST_NOT_FOUND)' })
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser('id') userId: string,
  ): Promise<void> {
    return this.postsService.remove(id, userId);
  }
}
