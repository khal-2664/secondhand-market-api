import {
  Body,
  Controller,
  Get,
  Headers,
  Post,
  Query,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { TransformInterceptor } from '../common/interceptors/transform.interceptor';
import { Order } from '../entities/order.entity';
import { CreateOrderDto } from './dto/create-order.dto';
import { QueryOrdersDto } from './dto/query-orders.dto';
import { OrdersService } from './orders.service';
import { OrderListResult } from './orders.types';

@ApiTags('orders')
@ApiBearerAuth()
@UseInterceptors(TransformInterceptor)
@Controller({ path: 'orders', version: '1' })
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @ApiOperation({ summary: 'Đặt mua một tin đăng' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
  })
  @ApiResponse({ status: 201, description: 'Tạo đơn thành công' })
  @ApiResponse({
    status: 400,
    description:
      'Body sai, tự mua tin của mình (QT1_SELF_PURCHASE) hoặc không có tin (POST_NOT_FOUND)',
  })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  @ApiResponse({
    status: 409,
    description:
      'Tin không còn đang bán (QT2_NOT_AVAILABLE) hoặc đã có đơn đang hoạt động (QT3_ORDER_EXISTS)',
  })
  create(
    @Body() dto: CreateOrderDto,
    @CurrentUser('id') buyerId: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<Order> {
    return this.ordersService.create(dto, buyerId, idempotencyKey);
  }

  @Get()
  @ApiOperation({ summary: 'Danh sách đơn của tài khoản đang đăng nhập' })
  @ApiResponse({ status: 200, description: 'Danh sách đơn theo trang' })
  @ApiResponse({ status: 401, description: 'Chưa đăng nhập' })
  findAll(
    @CurrentUser('id') buyerId: string,
    @Query() query: QueryOrdersDto,
  ): Promise<OrderListResult> {
    return this.ordersService.findAll(buyerId, query);
  }
}
