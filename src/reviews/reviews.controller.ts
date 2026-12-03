import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';
import { Review } from '../entities/review.entity';
import { CreateReviewDto } from './dto/create-review.dto';
import { ReviewsService } from './reviews.service';
import { ReviewListResult } from './reviews.types';

@ApiTags('reviews')
@UseInterceptors(TransformInterceptor)
@Controller({ path: 'reviews', version: '1' })
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Post()
  @ApiBearerAuth()
  @ApiOperation({
    summary: 'Người mua đánh giá người bán sau khi đơn hoàn tất',
  })
  @ApiResponse({ status: 201, description: 'Tạo đánh giá thành công' })
  @ApiResponse({
    status: 400,
    description: 'Body sai hoặc không có đơn (ORDER_NOT_FOUND)',
  })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({
    status: 403,
    description: 'Không phải người mua trong đơn (NOT_ORDER_BUYER)',
  })
  @ApiResponse({
    status: 409,
    description:
      'Đơn chưa hoàn tất (QT6_ORDER_NOT_COMPLETED) hoặc đã đánh giá (QT6_ALREADY_REVIEWED)',
  })
  create(
    @Body() dto: CreateReviewDto,
    @CurrentUser('id') reviewerId: string,
  ): Promise<Review> {
    return this.reviewsService.create(dto, reviewerId);
  }

  @Public()
  @Get('user/:id')
  @ApiOperation({ summary: 'Đánh giá một người nhận được, mới nhất trước' })
  @ApiResponse({ status: 200, description: 'Danh sách đánh giá theo trang' })
  @ApiResponse({ status: 400, description: 'id không phải UUID' })
  @ApiResponse({
    status: 404,
    description: 'Không có người dùng (USER_NOT_FOUND)',
  })
  findByUser(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: PaginationQueryDto,
  ): Promise<ReviewListResult> {
    return this.reviewsService.findByUser(id, query);
  }
}
