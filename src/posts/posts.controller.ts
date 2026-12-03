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
  Query,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';
import { Post as PostEntity } from '../entities/post.entity';
import { PostPolicy } from '../enums/post-policy.enum';
import { CheckPostPolicy } from './decorators/check-post-policy.decorator';
import { CurrentPost } from './decorators/current-post.decorator';
import { CreatePostDto } from './dto/create-post.dto';
import { QueryPostsDto } from './dto/query-posts.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { PostsService } from './posts.service';
import { PostListResult } from './posts.types';

@ApiTags('posts')
@UseInterceptors(TransformInterceptor)
@Controller({ path: 'posts', version: '1' })
export class PostsController {
  constructor(private readonly postsService: PostsService) {}

  @Public()
  @Get()
  @ApiOperation({
    summary: 'Tìm kiếm tin đăng có phân trang, lọc và sắp xếp',
  })
  @ApiResponse({ status: 200, description: 'Danh sách tin theo trang' })
  @ApiResponse({ status: 400, description: 'Query không hợp lệ' })
  findAll(@Query() query: QueryPostsDto): Promise<PostListResult> {
    return this.postsService.findAll(query);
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
  @CheckPostPolicy(PostPolicy.Owner)
  @ApiBearerAuth()
  @ApiParam({ name: 'id', format: 'uuid' })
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
    @CurrentPost() post: PostEntity,
    @Body() dto: UpdatePostDto,
  ): Promise<PostEntity> {
    return this.postsService.update(post, dto);
  }

  @Delete(':id')
  @CheckPostPolicy(PostPolicy.OwnerOrAdmin)
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOperation({ summary: 'Xóa tin, cho chủ tin hoặc quản trị viên' })
  @ApiResponse({ status: 204, description: 'Đã xóa' })
  @ApiResponse({ status: 400, description: 'id không phải UUID' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({
    status: 403,
    description: 'Không phải chủ tin hay quản trị viên (NOT_POST_OWNER)',
  })
  @ApiResponse({ status: 404, description: 'Không có tin (POST_NOT_FOUND)' })
  remove(@CurrentPost() post: PostEntity): Promise<void> {
    return this.postsService.remove(post);
  }
}
